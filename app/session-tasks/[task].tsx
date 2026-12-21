import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthInput, type AuthInputRef } from "@/components/auth/AuthInput";
import { AuthShell } from "@/components/auth/AuthShell";
import { CodeInput } from "@/components/auth/CodeInput";
import { PasswordStrengthMeter } from "@/components/auth/PasswordStrengthMeter";
import { colors } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import {
    extractErrorMessage,
    getSessionTaskRoute,
    mapReturnedErrorToFields,
    normalizeVerificationCode,
    validateConfirmPassword,
    validateSignUpPassword,
    validateVerificationCode,
} from "@/lib/auth";
import { useClerk, useOrganizationList, useSession, useUser } from "@clerk/expo";
import * as Haptics from "expo-haptics";
import { type Href, useLocalSearchParams, useRouter } from "expo-router";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Pressable, Text, View } from "react-native";

export default function SessionTaskScreen() {
    const router = useRouter();
    const { t } = useLanguage();
    const { task } = useLocalSearchParams<{ task?: string }>();
    const { session } = useSession();
    const { user } = useUser();
    const { signOut, setActive } = useClerk();

    const activeTaskKey = session?.currentTask?.key ?? task;
    const isChooseOrg = activeTaskKey === "choose-organization";

    const {
        isLoaded: isOrgListLoaded,
        userMemberships,
        createOrganization,
    } = useOrganizationList(isChooseOrg ? { userMemberships: true } : undefined);

    const confirmPasswordInputRef = useRef<AuthInputRef>(null);

    const [newPassword, setNewPassword] = useState("");
    const [confirmPassword, setConfirmPassword] = useState("");
    const [totpSecret, setTotpSecret] = useState<string | null>(null);
    const [totpCode, setTotpCode] = useState("");
    const [workspaceName, setWorkspaceName] = useState("");

    const [passwordError, setPasswordError] = useState<string | undefined>();
    const [confirmError, setConfirmError] = useState<string | undefined>();
    const [codeError, setCodeError] = useState<string | undefined>();
    const [workspaceError, setWorkspaceError] = useState<string | undefined>();
    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);
    const [isInitializingTotp, setIsInitializingTotp] = useState(false);

    const userEmail = user?.primaryEmailAddress?.emailAddress;

    useEffect(() => {
        if (activeTaskKey !== "setup-mfa" || !user || totpSecret || isInitializingTotp) {
            return;
        }
        let cancelled = false;
        setIsInitializingTotp(true);
        setFormError(null);

        user.createTOTP()
            .then((totp) => {
                if (!cancelled) {
                    setTotpSecret(totp.secret ?? null);
                }
            })
            .catch((err) => {
                if (!cancelled) {
                    setFormError(
                        extractErrorMessage(
                            err,
                            "Unable to initialize authenticator setup right now. Please try again."
                        )
                    );
                }
            })
            .finally(() => {
                if (!cancelled) {
                    setIsInitializingTotp(false);
                }
            });

        return () => {
            cancelled = true;
        };
    }, [activeTaskKey, user, totpSecret, isInitializingTotp]);

    const triggerFeedback = (type: "success" | "error") => {
        if (type === "success") {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } else {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        }
    };

    const advanceAfterTaskCompletion = async () => {
        if (!session) {
            router.replace("/(tabs)");
            return;
        }

        const updatedSession = await session.reload();
        if (updatedSession.currentTask) {
            router.replace(getSessionTaskRoute(updatedSession.currentTask.key) as Href);
            return;
        }

        await setActive({
            session: updatedSession.id,
            navigate: ({ session: activeSession }) => {
                if (activeSession?.currentTask) {
                    router.replace(getSessionTaskRoute(activeSession.currentTask.key) as Href);
                    return;
                }
                router.replace("/(tabs)");
            },
        });
    };

    const handleSignOut = async () => {
        if (isSubmitting) return;
        setFormError(null);
        setIsSubmitting(true);
        try {
            await signOut();
            router.replace("/(auth)/sign-in");
        } catch (err) {
            setFormError(
                extractErrorMessage(err, "Unable to sign out right now. Please try again.")
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleResetPasswordTask = async () => {
        if (!user || isSubmitting) return;

        const nextPasswordError = validateSignUpPassword(newPassword);
        const nextConfirmError = validateConfirmPassword(newPassword, confirmPassword);
        if (nextPasswordError || nextConfirmError) {
            setPasswordError(nextPasswordError ?? undefined);
            setConfirmError(nextConfirmError ?? undefined);
            triggerFeedback("error");
            return;
        }

        setPasswordError(undefined);
        setConfirmError(undefined);
        setFormError(null);
        setIsSubmitting(true);

        try {
            await user.updatePassword({
                newPassword,
                signOutOfOtherSessions: true,
            });
            triggerFeedback("success");
            await advanceAfterTaskCompletion();
        } catch (err) {
            const mapped = mapReturnedErrorToFields(
                err,
                "We couldn't update your password. Choose a stronger password and try again.",
                "password"
            );
            setPasswordError(mapped.password);
            setFormError(mapped.form ?? null);
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleVerifyTotpTask = async (overrideCode?: string) => {
        if (!user || isSubmitting) return;

        const digits = normalizeVerificationCode(overrideCode ?? totpCode);
        const nextCodeError = validateVerificationCode(digits);
        if (nextCodeError) {
            setCodeError(nextCodeError);
            triggerFeedback("error");
            return;
        }

        setCodeError(undefined);
        setFormError(null);
        setIsSubmitting(true);

        try {
            await user.verifyTOTP({ code: digits });
            triggerFeedback("success");
            await advanceAfterTaskCompletion();
        } catch (err) {
            const mapped = mapReturnedErrorToFields(
                err,
                "That authenticator code didn't match. Check your app and try again.",
                "code"
            );
            setCodeError(mapped.code);
            setFormError(mapped.form ?? null);
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleSelectOrganization = async (organizationId: string) => {
        if (isSubmitting) return;
        setFormError(null);
        setIsSubmitting(true);

        try {
            await setActive({
                organization: organizationId,
                navigate: ({ session: activeSession }) => {
                    if (activeSession?.currentTask) {
                        router.replace(getSessionTaskRoute(activeSession.currentTask.key) as Href);
                        return;
                    }
                    router.replace("/(tabs)");
                },
            });
            triggerFeedback("success");
        } catch (err) {
            setFormError(
                extractErrorMessage(err, "Unable to select that workspace right now. Please try again.")
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    const handleCreateOrganization = async () => {
        if (!createOrganization || isSubmitting) return;

        const trimmed = workspaceName.trim();
        if (!trimmed) {
            setWorkspaceError(t.auth.messages.workspaceNameRequired);
            triggerFeedback("error");
            return;
        }

        setWorkspaceError(undefined);
        setFormError(null);
        setIsSubmitting(true);

        try {
            const org = await createOrganization({ name: trimmed });
            await setActive({
                organization: org.id,
                navigate: ({ session: activeSession }) => {
                    if (activeSession?.currentTask) {
                        router.replace(getSessionTaskRoute(activeSession.currentTask.key) as Href);
                        return;
                    }
                    router.replace("/(tabs)");
                },
            });
            triggerFeedback("success");
        } catch (err) {
            setFormError(
                extractErrorMessage(err, "Unable to create your workspace right now. Please try again.")
            );
            triggerFeedback("error");
        } finally {
            setIsSubmitting(false);
        }
    };

    if (activeTaskKey === "reset-password") {
        return (
            <AuthShell
                title={t.auth.tasks.updatePasswordTitle}
                subtitle={t.auth.tasks.updatePasswordSubtitle}
                emailPill={userEmail}
            >
                <View className="auth-form">
                    {formError ? <AuthBanner variant="error" message={formError} /> : null}

                    <View className="gap-2">
                        <AuthInput
                            label={t.auth.newPasswordLabel}
                            value={newPassword}
                            onChangeText={(value) => {
                                setNewPassword(value);
                                setPasswordError(undefined);
                                setFormError(null);
                            }}
                            placeholder={t.auth.newPasswordPlaceholder}
                            isPassword
                            autoCapitalize="none"
                            autoCorrect={false}
                            autoComplete="new-password"
                            textContentType="newPassword"
                            returnKeyType="next"
                            onSubmitEditing={() => confirmPasswordInputRef.current?.focus()}
                            error={passwordError}
                            editable={!isSubmitting}
                        />
                        <PasswordStrengthMeter password={newPassword} />
                    </View>

                    <AuthInput
                        ref={confirmPasswordInputRef}
                        label={t.auth.confirmNewPasswordLabel}
                        value={confirmPassword}
                        onChangeText={(value) => {
                            setConfirmPassword(value);
                            setConfirmError(undefined);
                            setFormError(null);
                        }}
                        placeholder={t.auth.confirmNewPasswordPlaceholder}
                        isPassword
                        autoCapitalize="none"
                        autoCorrect={false}
                        autoComplete="new-password"
                        textContentType="newPassword"
                        returnKeyType="done"
                        onSubmitEditing={() => void handleResetPasswordTask()}
                        error={confirmError}
                        editable={!isSubmitting}
                    />

                    <AuthButton
                        label={t.auth.tasks.savePasswordContinue}
                        loadingLabel={t.auth.updatingPassword}
                        onPress={() => void handleResetPasswordTask()}
                        loading={isSubmitting}
                    />

                    <AuthButton
                        variant="ghost"
                        label={t.settings.signOut}
                        onPress={() => void handleSignOut()}
                        disabled={isSubmitting}
                    />
                </View>
            </AuthShell>
        );
    }

    if (activeTaskKey === "setup-mfa") {
        return (
            <AuthShell
                title={t.auth.tasks.setupMfaTitle}
                subtitle={t.auth.tasks.setupMfaSubtitle}
                emailPill={userEmail}
            >
                <View className="auth-form">
                    {formError ? <AuthBanner variant="error" message={formError} /> : null}

                    {isInitializingTotp ? (
                        <View className="items-center py-4">
                            <ActivityIndicator size="small" color={colors.accent} />
                        </View>
                    ) : totpSecret ? (
                        <View className="rounded-2xl border border-border bg-muted px-4 py-3">
                            <Text className="text-xs font-sans-semibold uppercase tracking-[0.8px] text-muted-foreground">
                                {t.auth.tasks.setupKeyLabel}
                            </Text>
                            <Text
                                selectable
                                className="mt-1 text-sm font-sans-bold text-primary"
                            >
                                {totpSecret}
                            </Text>
                        </View>
                    ) : null}

                    <CodeInput
                        label={t.auth.authenticatorCodeLabel}
                        value={totpCode}
                        onChangeText={(nextCode) => {
                            setTotpCode(nextCode);
                            setCodeError(undefined);
                            setFormError(null);
                        }}
                        error={codeError}
                        helperText={t.auth.tasks.totpInputHelper}
                        editable={!isSubmitting && Boolean(totpSecret)}
                        onComplete={(completedCode) => {
                            void handleVerifyTotpTask(completedCode);
                        }}
                    />

                    <AuthButton
                        label={t.auth.verifyAndContinue}
                        loadingLabel={t.auth.verifying}
                        onPress={() => void handleVerifyTotpTask()}
                        loading={isSubmitting}
                        disabled={!totpSecret || totpCode.length < 6}
                    />

                    <AuthButton
                        variant="ghost"
                        label={t.settings.signOut}
                        onPress={() => void handleSignOut()}
                        disabled={isSubmitting}
                    />
                </View>
            </AuthShell>
        );
    }

    if (activeTaskKey === "choose-organization") {
        const memberships = userMemberships?.data ?? [];

        return (
            <AuthShell
                title={t.auth.tasks.chooseWorkspaceTitle}
                subtitle={t.auth.tasks.chooseWorkspaceSubtitle}
                emailPill={userEmail}
            >
                <View className="auth-form">
                    {formError ? <AuthBanner variant="error" message={formError} /> : null}

                    {!isOrgListLoaded ? (
                        <View className="items-center py-4">
                            <ActivityIndicator size="small" color={colors.accent} />
                        </View>
                    ) : memberships.length > 0 ? (
                        <View className="gap-2.5">
                            {memberships.map((membership) => (
                                <Pressable
                                    key={membership.id}
                                    onPress={() =>
                                        void handleSelectOrganization(membership.organization.id)
                                    }
                                    disabled={isSubmitting}
                                    accessibilityRole="button"
                                    className="rounded-2xl border border-border bg-background px-4 py-3.5"
                                >
                                    <Text className="text-base font-sans-bold text-primary">
                                        {membership.organization.name}
                                    </Text>
                                </Pressable>
                            ))}
                        </View>
                    ) : null}

                    {memberships.length > 0 ? (
                        <View className="auth-divider-row">
                            <View className="auth-divider-line" />
                            <Text className="auth-divider-text">{t.auth.tasks.orCreateNew}</Text>
                            <View className="auth-divider-line" />
                        </View>
                    ) : null}

                    <AuthInput
                        label={t.auth.tasks.workspaceNameLabel}
                        value={workspaceName}
                        onChangeText={(value) => {
                            setWorkspaceName(value);
                            setWorkspaceError(undefined);
                            setFormError(null);
                        }}
                        placeholder={t.auth.tasks.workspaceNamePlaceholder}
                        returnKeyType="done"
                        onSubmitEditing={() => void handleCreateOrganization()}
                        error={workspaceError}
                        editable={!isSubmitting}
                    />

                    <AuthButton
                        label={t.auth.tasks.createWorkspace}
                        loadingLabel={t.auth.tasks.creatingWorkspace}
                        onPress={() => void handleCreateOrganization()}
                        loading={isSubmitting}
                    />

                    <AuthButton
                        variant="ghost"
                        label={t.settings.signOut}
                        onPress={() => void handleSignOut()}
                        disabled={isSubmitting}
                    />
                </View>
            </AuthShell>
        );
    }

    return (
        <AuthShell
            title={t.auth.tasks.setupRequiredTitle}
            subtitle={t.auth.tasks.setupRequiredSubtitle}
            emailPill={userEmail}
        >
            <View className="auth-form">
                {formError ? <AuthBanner variant="error" message={formError} /> : null}

                <AuthButton
                    label={t.auth.tasks.checkStatusAgain}
                    loadingLabel={t.auth.tasks.checking}
                    onPress={() => void advanceAfterTaskCompletion()}
                    loading={isSubmitting}
                />

                <AuthButton
                    variant="ghost"
                    label={t.settings.signOut}
                    onPress={() => void handleSignOut()}
                    disabled={isSubmitting}
                />
            </View>
        </AuthShell>
    );
}
