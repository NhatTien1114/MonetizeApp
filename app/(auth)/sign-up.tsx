import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthInput, type AuthInputRef } from "@/components/auth/AuthInput";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import {
    type AuthFieldErrors,
    extractSignUpErrors,
    getSessionTaskRoute,
    mapReturnedErrorToFields,
    normalizeEmail,
    normalizeVerificationCode,
    RESEND_COOLDOWN_SECONDS,
    validateConfirmPassword,
    validateEmail,
    validateSignUpPassword,
    validateVerificationCode,
} from "@/lib/auth";
import { useSignUp } from "@clerk/expo";
import * as Haptics from "expo-haptics";
import { type Href, Link, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { Text, View } from "react-native";

type SignUpStep = "details" | "verify_email";

export default function SignUpScreen() {
    const router = useRouter();
    const { signUp, errors: clerkErrors, fetchStatus } = useSignUp();

    const passwordInputRef = useRef<AuthInputRef>(null);
    const confirmPasswordInputRef = useRef<AuthInputRef>(null);

    const [step, setStep] = useState<SignUpStep>("details");
    const [email, setEmail] = useState("");
    const [password, setPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [code, setCode] = useState("");

    const [fieldErrors, setFieldErrors] = useState<AuthFieldErrors>({});
    const [banner, setBanner] = useState<{
        variant: "error" | "success" | "info";
        message: string;
    } | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isResending, setIsResending] = useState(false);
    const [resendCooldown, setResendCooldown] = useState(0);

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

    const finalizeSession = async () => {
        if (!signUp) return;
        const { error: finalizeError } = await signUp.finalize({
            navigate: ({ session }) => {
                if (session?.currentTask) {
                    router.replace(getSessionTaskRoute(session.currentTask.key) as Href);
                    return;
                }
                router.replace("/(tabs)");
            },
        });

        if (finalizeError) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    finalizeError,
                    "Your account was created, but we couldn't start your session. Try signing in."
                )
            );
            triggerFeedback("error");
            return;
        }

        triggerFeedback("success");
    };

    const handleCreateAccount = async () => {
        if (!signUp || isBusy) return;

        const emailError = validateEmail(email);
        const passwordError = validateSignUpPassword(password);
        const confirmError = validateConfirmPassword(password, confirmPassword);

        if (emailError || passwordError || confirmError) {
            setFieldErrors({
                email: emailError ?? undefined,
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
            const normalizedEmail = normalizeEmail(email);
            const { error } = await signUp.password({
                emailAddress: normalizedEmail,
                password,
            });

            if (error) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        error,
                        "Unable to create your account right now. Please check your details and try again."
                    )
                );
                triggerFeedback("error");
                return;
            }

            if (signUp.status === "complete") {
                await finalizeSession();
                return;
            }

            if (
                signUp.unverifiedFields.includes("email_address") ||
                signUp.status === "missing_requirements"
            ) {
                const { error: sendError } = await signUp.verifications.sendEmailCode();
                if (sendError) {
                    setFieldErrors(
                        mapReturnedErrorToFields(
                            sendError,
                            "We created your registration, but couldn't send the verification email. Please try again."
                        )
                    );
                    triggerFeedback("error");
                    return;
                }

                setCode("");
                setResendCooldown(RESEND_COOLDOWN_SECONDS);
                setBanner({
                    variant: "info",
                    message: "We sent a 6-digit verification code to your inbox.",
                });
                setStep("verify_email");
                triggerFeedback("success");
                return;
            }

            const signalErrors = extractSignUpErrors(
                clerkErrors,
                null,
                "Additional information is needed to complete sign-up."
            );
            setFieldErrors(signalErrors);
            triggerFeedback("error");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Something went wrong while creating your account. Check your connection and try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyEmail = async (overrideCode?: string) => {
        if (!signUp || isBusy) return;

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
            const isComplete = () => signUp.status === "complete";
            if (isComplete()) {
                await finalizeSession();
                return;
            }

            const { error } = await signUp.verifications.verifyEmailCode({
                code: digits,
            });

            if (error) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        error,
                        "That verification code didn't match. Check your email and try again.",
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

            if (signUp.missingFields.length > 0) {
                setFieldErrors({
                    form: "Your email is verified, but additional account details are required to finish setup.",
                });
                triggerFeedback("error");
                return;
            }

            setFieldErrors({
                code: "We couldn't complete verification yet. Request a fresh code and try again.",
            });
            triggerFeedback("error");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Unable to verify your code right now. Please try again.",
                    "code"
                )
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResendCode = async () => {
        if (!signUp || isResending || resendCooldown > 0) return;

        setFieldErrors({});
        setIsResending(true);

        try {
            const { error } = await signUp.verifications.sendEmailCode();
            if (error) {
                setFieldErrors(
                    mapReturnedErrorToFields(
                        error,
                        "Could not resend the verification code right now. Please try again shortly."
                    )
                );
                triggerFeedback("error");
                return;
            }

            setResendCooldown(RESEND_COOLDOWN_SECONDS);
            setBanner({
                variant: "success",
                message: `A new 6-digit code was sent to ${normalizeEmail(email)}.`,
            });
            triggerFeedback("success");
        } catch (err) {
            setFieldErrors(
                mapReturnedErrorToFields(
                    err,
                    "Could not resend the verification code. Check your connection and try again."
                )
            );
            triggerFeedback("error");
        } finally {
            setIsResending(false);
        }
    };

    const handleChangeEmail = async () => {
        setFieldErrors({});
        setBanner(null);
        setCode("");
        setResendCooldown(0);
        if (signUp) {
            await signUp.reset().catch(() => {});
        }
        setStep("details");
    };

    if (step === "verify_email") {
        return (
            <AuthShell
                title="Verify your email"
                subtitle="Enter the 6-digit code we sent to activate your Recurly account"
                emailPill={normalizeEmail(email)}
            >
                <View className="auth-form">
                    {fieldErrors.form ? (
                        <AuthBanner variant="error" message={fieldErrors.form} />
                    ) : banner ? (
                        <AuthBanner variant={banner.variant} message={banner.message} />
                    ) : null}

                    <CodeInput
                        label="Verification code"
                        value={code}
                        onChangeText={(nextCode) => {
                            setCode(nextCode);
                            clearFieldError("code");
                        }}
                        error={fieldErrors.code}
                        helperText="Check your inbox or spam folder — codes expire after 10 minutes"
                        editable={!isBusy}
                        onComplete={(completedCode) => {
                            void handleVerifyEmail(completedCode);
                        }}
                    />

                    <AuthButton
                        label="Verify & continue"
                        loadingLabel="Verifying email..."
                        onPress={() => void handleVerifyEmail()}
                        loading={isBusy}
                        disabled={code.length < 6}
                    />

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

                    <AuthButton
                        variant="ghost"
                        label="Use a different email"
                        onPress={() => void handleChangeEmail()}
                        disabled={isBusy}
                    />
                </View>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title="Create your account"
            subtitle="Track every renewal and keep your recurring spending under control"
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

                <View className="gap-2">
                    <AuthInput
                        ref={passwordInputRef}
                        label="Password"
                        value={password}
                        onChangeText={(value) => {
                            setPassword(value);
                            clearFieldError("password");
                        }}
                        placeholder="Create a password"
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
                    <PasswordStrengthMeter password={password} />
                </View>

                <AuthInput
                    ref={confirmPasswordInputRef}
                    label="Confirm password"
                    value={confirmPassword}
                    onChangeText={(value) => {
                        setConfirmPassword(value);
                        clearFieldError("confirmPassword");
                    }}
                    placeholder="Re-enter your password"
                    isPassword
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="new-password"
                    textContentType="newPassword"
                    returnKeyType="done"
                    onSubmitEditing={() => void handleCreateAccount()}
                    error={fieldErrors.confirmPassword}
                    editable={!isBusy}
                />

                <AuthButton
                    label="Create account"
                    loadingLabel="Creating account..."
                    onPress={() => void handleCreateAccount()}
                    loading={isBusy}
                />
            </View>

            <View className="auth-link-row">
                <Text className="auth-link-copy">Already have an account?</Text>
                <Link href="/(auth)/sign-in" replace asChild>
                    <Text className="auth-link" accessibilityRole="link">
                        Sign in
                    </Text>
                </Link>
            </View>
        </AuthShell>
    );
}
