import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthInput, type AuthInputRef } from "@/components/auth/AuthInput";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import {
    type AuthFieldErrors,
    extractSignInErrors,
    getSessionTaskRoute,
    mapReturnedErrorToFields,
    normalizeEmail,
    normalizeVerificationCode,
    RESEND_COOLDOWN_SECONDS,
    validateConfirmPassword,
    validateEmail,
    validateSignInPassword,
    validateSignUpPassword,
    validateVerificationCode,
} from "@/lib/auth";
import { useSignIn } from "@clerk/expo";
import * as Haptics from "expo-haptics";
import { type Href, Link, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

type SignInStep =
    | "credentials"
    | "mfa_email"
    | "mfa_totp"
    | "first_factor_email"
    | "reset_email"
    | "reset_verify"
    | "reset_password";

export default function SignInScreen() {
    const router = useRouter();
    const { signIn, errors: clerkErrors, fetchStatus } = useSignIn();

    const passwordInputRef = useRef<AuthInputRef>(null);
    const confirmPasswordInputRef = useRef<AuthInputRef>(null);

    const [step, setStep] = useState<SignInStep>("credentials");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [code, setCode] = useState("");
    const [newPassword, setNewPassword] = useState("");
    const [confirmNewPassword, setConfirmNewPassword] = useState("");

    const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
    const [banner, setBanner] = useState<{
        variant: "error" | "success" | "info";
        message: string;
    } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);
    const [isClientTrust, setIsClientTrust] = useState(false);

    const isBusy = isSubmitting || fetchStatus === "fetching";

    useEffect(() => {
        if (resendCooldown <= 0) return;
        const timer = setInterval(() => {
            setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
        }, 1000);
        return () => clearInterval(timer);
    }, [resendCooldown]);

    const clearFieldError = (field: keyof AuthFieldErrors) => {
        setFieldErrors((prev) => {
            if (!prev[field] && !prev.form) return prev;
            const next = { ...prev };
            delete next[field];
            delete next.form;
            return next;
        });
        if (banner?.variant === "error") {
            setBanner(null);
        }
    };

    const triggerFeedback = (type: "success" | "error") => {
        if (type === "success") {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
    };

    const getResetEmailSafeIdentifier = (): string | undefined => {
        const factor = signIn?.supportedFirstFactors?.find(
            (item) => item.strategy === "reset_password_email_code"
        );
        return factor && "safeIdentifier" in factor && typeof factor.safeIdentifier === "string"
            ? factor.safeIdentifier
            : undefined;
    };

    const finalizeSession = async () => {
        if (!signIn) return;
        const { error: finalizeError } = await signIn.finalize({
            navigate: ({ session }) => {
                if (session?.currentTask) {
                    router.replace(getSessionTaskRoute(session.currentTask.key) as Href);
                    return;
                }
                router.replace("/(tabs)");
            },
        });

        if (finalizeError) {
            const mapped = mapReturnedErrorToFields(
                finalizeError,
                "Your session could not be activated. Please try again."
            );
            setFieldErrors(mapped);
            triggerFeedback("error");
            return;
        }

        triggerFeedback("success");
    };

    const handleResetToCredentials = async () => {
        setFieldErrors({});
        setBanner(null);
        setCode("");
        setNewPassword("");
        setConfirmNewPassword("");
        setIsClientTrust(false);
        setResendCooldown(0);
        if (signIn) {
            await signIn.reset().catch(() => {});
        }
        setStep("credentials");
    };

    const handleSignInSubmit = async () => {
        if (!signIn || isBusy) return;

        const emailError = validateEmail(email);
        const passwordError = validateSignInPassword(password);

        if (emailError || passwordError) {
            setFieldErrors({
                email: emailError ?? undefined,
                password: passwordError ?? undefined,
            });
            triggerFeedback("error");
            return;
        }

        setFieldErrors({});
        setBanner(null);
        setIsSubmitting(true);

        try {
            const normalizedEmail = normalizeEmail(email);
            const { error } = await signIn.password({
                emailAddress: normalizedEmail,
                password,
            });

            if (error) {
                const mapped = mapReturnedErrorToFields(
                    error,
                    "Unable to sign in. Check your email and password and try again."
                );
                setFieldErrors(mapped);
                triggerFeedback("error");
                return;
            }

            if (signIn.status === "complete") {
                await finalizeSession();
                return;
            }

            if (signIn.status === "needs_client_trust" || signIn.status === "needs_second_factor") {
                const isTrustCheck = signIn.status === "needs_client_trust";
                setIsClientTrust(isTrustCheck);

                const supportsEmailCode =
                    isTrustCheck ||
                    signIn.supportedSecondFactors?.some((factor) => factor.strategy === "email_code");
                const supportsTotp = signIn.supportedSecondFactors?.some(
                    (factor) => factor.strategy === "totp"
                );

                if (supportsEmailCode) {
                    const { error: sendError } = await signIn.mfa.sendEmailCode();
                    if (sendError) {
                        setFieldErrors(
                            mapReturnedErrorToFields(
                                sendError,
                                "We couldn't send a verification code to your email. Please try again."
                            )
                        );
                        triggerFeedback("error");
                        return;
                    }
                    setCode("");
                    setResendCooldown(RESEND_COOLDOWN_SECONDS);
                    setBanner({
                        variant: "info",
                        message: isTrustCheck
                            ? "New device detected. Enter the 6-digit code we emailed you to finish signing in."
                            : "Enter the 6-digit security code we sent to your email.",
                    });
                    setStep("mfa_email");
                    return;
                }

                if (supportsTotp) {
                    setCode("");
                    setStep("mfa_totp");
                    return;
                }

                setFieldErrors({
                    form: "Additional verification is required for this account. Please try again or contact support.",
                });
                triggerFeedback("error");
                return;
            }

            if (signIn.status === "needs_first_factor") {
                const supportsEmailCode = signIn.supportedFirstFactors?.some(
                    (factor) => factor.strategy === "email_code"
                );
                if (supportsEmailCode) {
                    const { error: sendError } = await signIn.emailCode.sendCode();
                    if (sendError) {
                        setFieldErrors(
                            mapReturnedErrorToFields(
                                sendError,
                                "We couldn't send a sign-in code. Please try again."
                            )
                        );
                        triggerFeedback("error");
                        return;
                    }
                    setCode("");
                    setResendCooldown(RESEND_COOLDOWN_SECONDS);
                    setBanner({
                        variant: "info",
                        message: "We emailed you a one-time 6-digit sign-in code.",
                    });
                    setStep("first_factor_email");
                    return;
                }
            }

            const signalErrors = extractSignInErrors(
                clerkErrors,
                null,
                "Additional verification is needed to complete sign-in."
            );
            setFieldErrors(signalErrors);
            triggerFeedback("error");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Something went wrong while signing in. Check your connection and try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifySignInCode = async (overrideCode?: string) => {
        if (!signIn || isBusy) return;

        const digits = normalizeVerificationCode(overrideCode ?? code);
        const codeError = validateVerificationCode(digits);
        if (codeError) {
            setFieldErrors({ code: codeError });
            triggerFeedback("error");
            return;
        }

        setFieldErrors({});
        setBanner(null);
        setIsSubmitting(true);

        try {
            const isComplete = () => signIn.status === "complete";
            if (isComplete()) {
                await finalizeSession();
                return;
            }

            let verifyError: unknown = null;

            if (step === "mfa_email") {
                const result = await signIn.mfa.verifyEmailCode({ code: digits });
                verifyError = result.error;
            } else if (step === "mfa_totp") {
                const result = await signIn.mfa.verifyTOTP({ code: digits });
                verifyError = result.error;
            } else if (step === "first_factor_email") {
                const result = await signIn.emailCode.verifyCode({ code: digits });
                verifyError = result.error;
            }

            if (verifyError) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        verifyError,
                        "That code didn't work. Double-check it and try again.",
                        "code"
                    )
                );
                triggerFeedback("error");
                return;
            }

            if (isComplete()) {
                await finalizeSession();
                return;
            }

            setFieldErrors({
                code: "Verification isn't complete yet. Please try again or request a new code.",
            });
            triggerFeedback("error");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Unable to verify that code right now. Please try again.",
                    "code"
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendCode = async () => {
        if (!signIn || isResending || resendCooldown > 0) return;

        setFieldErrors({});
        setIsResending(true);

        try {
            let sendError: unknown = null;

            if (step === "mfa_email") {
                const result = await signIn.mfa.sendEmailCode();
                sendError = result.error;
            } else if (step === "first_factor_email") {
                const result = await signIn.emailCode.sendCode();
                sendError = result.error;
            } else if (step === "reset_verify") {
                const result = await signIn.resetPasswordEmailCode.sendCode();
                sendError = result.error;
            }

            if (sendError) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        sendError,
                        "Could not resend the code right now. Please wait a moment and try again."
                    )
                );
                triggerFeedback("error");
                return;
            }

            setResendCooldown(RESEND_COOLDOWN_SECONDS);
            const resetSafeId = step === "reset_verify" ? getResetEmailSafeIdentifier() : undefined;
            const resendMessage =
                step === "reset_verify"
                    ? resetSafeId
                        ? `We sent a fresh 6-digit code to ${resetSafeId}.`
                        : "We sent a fresh 6-digit reset code to your account email."
                    : `We sent a fresh 6-digit code to ${normalizeEmail(email)}.`;
            setBanner({
                variant: "success",
                message: resendMessage,
            });
            triggerFeedback("success");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Could not resend the code right now. Check your connection and try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsResending(false);
        }
    };

    const handleOpenForgotPassword = async () => {
        setFieldErrors({});
        setBanner(null);
        setCode("");
        setNewPassword("");
        setConfirmNewPassword("");
        if (signIn) {
            await signIn.reset().catch(() => {});
        }
        setStep("reset_email");
    };

    const handleSendResetCode = async () => {
        if (!signIn || isBusy) return;

        const emailError = validateEmail(email);
        if (emailError) {
            setFieldErrors({ email: emailError });
            triggerFeedback("error");
            return;
        }

        setFieldErrors({});
        setBanner(null);
        setIsSubmitting(true);

        try {
            const normalizedEmail = normalizeEmail(email);
            const { error: createError } = await signIn.create({
                identifier: normalizedEmail,
            });

            if (createError) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        createError,
                        "We couldn't find an account for that email address.",
                        "email"
                    )
                );
                triggerFeedback("error");
                return;
            }

            const { error: sendError } = await signIn.resetPasswordEmailCode.sendCode();
            if (sendError) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        sendError,
                        "We couldn't send a reset code right now. Please try again."
                    )
                );
                triggerFeedback("error");
                return;
            }

            setCode("");
            setResendCooldown(RESEND_COOLDOWN_SECONDS);
            const resetSafeId = getResetEmailSafeIdentifier();
            setBanner({
                variant: "info",
                message: resetSafeId
                    ? `Enter the 6-digit reset code sent to ${resetSafeId}.`
                    : "Enter the 6-digit reset code sent to your account email.",
            });
            setStep("reset_verify");
            triggerFeedback("success");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Unable to start password recovery right now. Please try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyResetCode = async (overrideCode?: string) => {
        if (!signIn || isBusy) return;

        const digits = normalizeVerificationCode(overrideCode ?? code);
        const codeError = validateVerificationCode(digits);
        if (codeError) {
            setFieldErrors({ code: codeError });
            triggerFeedback("error");
            return;
        }

        setFieldErrors({});
        setBanner(null);
        setIsSubmitting(true);

        try {
            const { error } = await signIn.resetPasswordEmailCode.verifyCode({
                code: digits,
            });

            if (error) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        error,
                        "That reset code isn't valid. Check your email and try again.",
                        "code"
                    )
                );
                triggerFeedback("error");
                return;
            }

            if (signIn.status === "needs_new_password") {
                setStep("reset_password");
                triggerFeedback("success");
                return;
            }

            if (signIn.status === "complete") {
                await finalizeSession();
                return;
            }

            setFieldErrors({
                code: "We couldn't verify that reset code. Request a new code to continue.",
            });
            triggerFeedback("error");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Unable to verify your reset code right now. Please try again.",
                    "code"
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSubmitNewPassword = async () => {
        if (!signIn || isBusy) return;

        const passwordError = validateSignUpPassword(newPassword);
        const confirmError = validateConfirmPassword(newPassword, confirmNewPassword);

        if (passwordError || confirmError) {
            setFieldErrors({
                password: passwordError ?? undefined,
                confirmPassword: confirmError ?? undefined,
            });
            triggerFeedback("error");
            return;
        }

        setFieldErrors({});
        setBanner(null);
        setIsSubmitting(true);

        try {
            const { error } = await signIn.resetPasswordEmailCode.submitPassword({
                password: newPassword,
                signOutOfOtherSessions: true,
            });

            if (error) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        error,
                        "We couldn't update your password. Choose a stronger password and try again.",
                        "password"
                    )
                );
                triggerFeedback("error");
                return;
            }

            if (signIn.status === "complete") {
                await finalizeSession();
                return;
            }

            setBanner({
                variant: "success",
                message: "Your password has been updated. Sign in with your new password.",
            });
            setPassword("");
            setStep("credentials");
            triggerFeedback("success");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Unable to reset your password right now. Please try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (step === "mfa_email" || step === "first_factor_email" || step === "mfa_totp") {
        const isTotp = step === "mfa_totp";
        const headingTitle = isTotp
            ? "Authenticator code"
            : isClientTrust
                ? "Verify this device"
                : "Check your email";
        const headingSubtitle = isTotp
            ? "Enter the 6-digit code from your authenticator app to finish signing in"
            : "Enter the 6-digit verification code we sent to confirm it's really you";

        return (
            <AuthShell
                title={headingTitle}
                subtitle={headingSubtitle}
                emailPill={normalizeEmail(email)}
            >
                <View className="auth-form">
                    {fieldErrors.form ? (
                        <AuthBanner variant="error" message={fieldErrors.form} />
                    ) : banner ? (
                        <AuthBanner variant={banner.variant} message={banner.message} />
                    ) : null}

                    <CodeInput
                        label={isTotp ? "Authenticator code" : "Verification code"}
                        value={code}
                        onChangeText={(nextCode) => {
                            setCode(nextCode);
                            clearFieldError("code");
                        }}
                        error={fieldErrors.code}
                        helperText={
                            isTotp
                                ? "Codes refresh every 30 seconds"
                                : "Check your inbox or spam folder for a 6-digit code"
                        }
                        editable={!isBusy}
                        onComplete={(completedCode) => {
                            void handleVerifySignInCode(completedCode);
                        }}
                    />

                    <AuthButton
                        label="Verify & sign in"
                        loadingLabel="Verifying..."
                        onPress={() => void handleVerifySignInCode()}
                        loading={isBusy}
                        disabled={code.length < 6}
                    />

                    {!isTotp ? (
                        <AuthButton
                            variant="secondary"
                            label={
                                resendCooldown > 0
                                    ? `Resend code in ${resendCooldown}s`
                                    : "Resend verification code"
                            }
                            loadingLabel="Sending new code..."
                            onPress={() => void handleResendCode()}
                            loading={isResending}
                            disabled={isBusy || resendCooldown > 0}
                        />
                    ) : null}

                    <AuthButton
                        variant="ghost"
                        label="Use a different account"
                        onPress={() => void handleResetToCredentials()}
                        disabled={isBusy}
                    />
                </View>
            </AuthShell>
        );
    }

    if (step === "reset_email") {
        return (
            <AuthShell
                title="Reset password"
                subtitle="Enter your account email and we'll send a 6-digit recovery code"
            >
                <View className="auth-form">
                    {fieldErrors.form ? (
                        <AuthBanner variant="error" message={fieldErrors.form} />
                    ) : banner ? (
                        <AuthBanner variant={banner.variant} message={banner.message} />
                    ) : null}

                    <AuthInput
                        label="Email"
                        value={email}
                        onChangeText={(value) => {
                            setEmail(value);
                            clearFieldError("email");
                        }}
                        placeholder="Enter your email"
                        autoCapitalize="none"
                        autoCorrect={false}
                        keyboardType="email-address"
                        autoComplete="email"
                        textContentType="emailAddress"
                        returnKeyType="done"
                        onSubmitEditing={() => void handleSendResetCode()}
                        error={fieldErrors.email}
                        editable={!isBusy}
                    />

                    <AuthButton
                        label="Send reset code"
                        loadingLabel="Sending code..."
                        onPress={() => void handleSendResetCode()}
                        loading={isBusy}
                    />

                    <AuthButton
                        variant="ghost"
                        label="Back to sign in"
                        onPress={() => void handleResetToCredentials()}
                        disabled={isBusy}
                    />
                </View>
            </AuthShell>
        );
    }

    if (step === "reset_verify") {
        const resetSafeId = getResetEmailSafeIdentifier();
        return (
            <AuthShell
                title="Enter reset code"
                subtitle="Confirm your email with the 6-digit recovery code we sent"
                emailPill={resetSafeId}
            >
                <View className="auth-form">
                    {fieldErrors.form ? (
                        <AuthBanner variant="error" message={fieldErrors.form} />
                    ) : banner ? (
                        <AuthBanner variant={banner.variant} message={banner.message} />
                    ) : null}

                    <CodeInput
                        label="Recovery code"
                        value={code}
                        onChangeText={(nextCode) => {
                            setCode(nextCode);
                            clearFieldError("code");
                        }}
                        error={fieldErrors.code}
                        helperText="Enter the 6-digit code from your email"
                        editable={!isBusy}
                        onComplete={(completedCode) => {
                            void handleVerifyResetCode(completedCode);
                        }}
                    />

                    <AuthButton
                        label="Verify code"
                        loadingLabel="Verifying..."
                        onPress={() => void handleVerifyResetCode()}
                        loading={isBusy}
                        disabled={code.length < 6}
                    />

                    <AuthButton
                        variant="secondary"
                        label={
                            resendCooldown > 0
                                ? `Resend code in ${resendCooldown}s`
                                : "Resend reset code"
                        }
                        loadingLabel="Sending new code..."
                        onPress={() => void handleResendCode()}
                        loading={isResending}
                        disabled={isBusy || resendCooldown > 0}
                    />

                    <AuthButton
                        variant="ghost"
                        label="Back to sign in"
                        onPress={() => void handleResetToCredentials()}
                        disabled={isBusy}
                    />
                </View>
            </AuthShell>
        );
    }

    if (step === "reset_password") {
        const resetSafeId = getResetEmailSafeIdentifier();
        return (
            <AuthShell
                title="Set new password"
                subtitle="Choose a strong new password to protect your Recurly account"
                emailPill={resetSafeId}
            >
                <View className="auth-form">
                    {fieldErrors.form ? (
                        <AuthBanner variant="error" message={fieldErrors.form} />
                    ) : null}

                    <View className="gap-2">
                        <AuthInput
                            label="New password"
                            value={newPassword}
                            onChangeText={(value) => {
                                setNewPassword(value);
                                clearFieldError("password");
                            }}
                            placeholder="Create a new password"
                            isPassword
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="next"
                            onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                            error={fieldErrors.password}
                            editable={!isBusy}
                        />
                        <PasswordStrengthMeter password={newPassword} />
                    </View>

                    <AuthInput
                        ref={confirmPasswordInputRef}
                        label="Confirm new password"
                        value={confirmNewPassword}
                        onChangeText={(value) => {
                            setConfirmNewPassword(value);
                            clearFieldError("confirmPassword");
                        }}
                        placeholder="Re-enter your new password"
                        isPassword
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        textContentType="newPassword"
                        returnKeyType="done"
                        onSubmitEditing={() => void handleSubmitNewPassword()}
                        error={fieldErrors.confirmPassword}
                        editable={!isBusy}
                    />

                    <AuthButton
                        label="Update password"
                        loadingLabel="Updating password..."
                        onPress={() => void handleSubmitNewPassword()}
                        loading={isBusy}
                    />

                    <AuthButton
                        variant="ghost"
                        label="Back to sign in"
                        onPress={() => void handleResetToCredentials()}
                        disabled={isBusy}
                    />
                </View>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title="Welcome back"
            subtitle="Sign in to continue managing your subscriptions"
        >
            <View className="auth-form">
                {fieldErrors.form ? (
                    <AuthBanner variant="error" message={fieldErrors.form} />
                ) : banner ? (
                    <AuthBanner variant={banner.variant} message={banner.message} />
                ) : null}

                <AuthInput
                    label="Email"
                    value={email}
                    onChangeText={(value) => {
                        setEmail(value);
                        clearFieldError("email");
                    }}
                    placeholder="Enter your email"
                    autoCapitalize="none"
                    autoCorrect={false}
                    keyboardType="email-address"
                    autoComplete="email"
                    textContentType="emailAddress"
                    returnKeyType="next"
                    onSubmitEditing={() => passwordInputRef.current?.focus()}
                    error={fieldErrors.email}
                    editable={!isBusy}
                />

                <AuthInput
                    ref={passwordInputRef}
                    label="Password"
                    labelActionText="Forgot password?"
                    onLabelActionPress={() => void handleOpenForgotPassword()}
                    value={password}
                    onChangeText={(value) => {
                        setPassword(value);
                        clearFieldError("password");
                    }}
                    placeholder="Enter your password"
                    isPassword
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    textContentType="password"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleSignInSubmit()}
                    error={fieldErrors.password}
                    editable={!isBusy}
                />

                <AuthButton
                    label="Sign in"
                    loadingLabel="Signing in..."
                    onPress={() => void handleSignInSubmit()}
                    loading={isBusy}
                />
            </View>

            <View className="auth-link-row">
                <Text className="auth-link-copy">New to Recurly?</Text>
                <Link href="/(auth)/sign-up" replace asChild>
                    <Text className="auth-link" accessibilityRole="link">
                        Create an account
                    </Text>
                </Link>
            </View>
        </AuthShell>
    );
}
