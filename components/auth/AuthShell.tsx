import { MotionFadeIn } from "@/components/motion/MotionPrimitives";
import { colors, shadows } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { styled } from "nativewind";
import type { ReactNode } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

interface AuthShellProps {
    title: string;
    subtitle: string;
    emailPill?: string;
    children: ReactNode;
    trustCopy?: string;
}

export function AuthShell({
    title,
    subtitle,
    emailPill,
    children,
    trustCopy = Platform.OS === "web" ? undefined : "Protected with encrypted session storage",
}: AuthShellProps) {
    return (
        <SafeAreaView className="auth-safe-area" edges={["top", "bottom"]}>
            <KeyboardAvoidingView
                className="auth-screen"
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                keyboardVerticalOffset={Platform.OS === "ios" ? 12 : 0}
            >
                <ScrollView
                    className="auth-scroll"
                    contentContainerClassName="auth-content"
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                >
                    <MotionFadeIn delay={0}>
                        <View className="auth-brand-block">
                            <View className="auth-logo-wrap" accessibilityRole="header">
                                <View className="auth-logo-mark" style={shadows.accent}>
                                    <Text className="auth-logo-mark-text">R</Text>
                                </View>
                                <View>
                                    <Text className="auth-wordmark">Recurly</Text>
                                    <Text className="auth-wordmark-sub">Smart Billing</Text>
                                </View>
                            </View>

                            <Text className="auth-title">{title}</Text>
                            <Text className="auth-subtitle">{subtitle}</Text>

                            {emailPill ? (
                                <View className="auth-email-pill">
                                    <Text className="auth-email-pill-text" numberOfLines={1}>
                                        {emailPill}
                                    </Text>
                                </View>
                            ) : null}
                        </View>
                    </MotionFadeIn>

                    <MotionFadeIn delay={70}>
                        <View className="auth-card" style={shadows.card}>
                            {children}
                        </View>
                    </MotionFadeIn>

                    {trustCopy ? (
                        <MotionFadeIn delay={130} distance={8}>
                            <View className="auth-trust-row">
                                <Ionicons
                                    name="shield-checkmark-outline"
                                    size={15}
                                    color={colors.mutedForeground}
                                />
                                <Text className="auth-trust-text">{trustCopy}</Text>
                            </View>
                        </MotionFadeIn>
                    ) : null}
                </ScrollView>
            </KeyboardAvoidingView>
        </SafeAreaView>
    );
}
