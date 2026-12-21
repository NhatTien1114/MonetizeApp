import { AuthBanner } from "@/components/auth/AuthBanner";
import { FlagIcon, type FlagCountry } from "@/components/FlagIcon";
import {
    AnimatedPressable,
    MotionFadeIn,
} from "@/components/motion/MotionPrimitives";
import { colors, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { extractErrorMessage } from "@/lib/auth";
import type { Language } from "@/lib/i18n";
import { formatCurrency } from "@/lib/utils";
import { useClerk, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

const LANGUAGE_OPTIONS: { code: Language; country: FlagCountry; labelKey: "vietnamese" | "english" }[] = [
    { code: "vi", country: "vi", labelKey: "vietnamese" },
    { code: "en", country: "gb", labelKey: "english" },
];

export default function SettingsScreen() {
    const router = useRouter();
    const { signOut } = useClerk();
    const { user } = useUser();
    const { summary } = useSubscriptions();
    const { language, setLanguage, t } = useLanguage();

    const [isSigningOut, setIsSigningOut] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const email = user?.primaryEmailAddress?.emailAddress ?? "";
    const displayName =
        user?.fullName?.trim() ||
        user?.firstName?.trim() ||
        email.split("@")[0] ||
        "Recurly Member";
    const isVerified = user?.primaryEmailAddress?.verification?.status === "verified";
    const initials =
        displayName
            .split(/\s+/)
            .filter(Boolean)
            .slice(0, 2)
            .map((part) => part[0]?.toUpperCase() ?? "")
            .join("") || "R";

    const performSignOut = async () => {
        if (isSigningOut) return;
        setErrorMessage(null);
        setIsSigningOut(true);

        try {
            await signOut();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            router.replace("/(auth)/sign-in");
        } catch (err) {
            setErrorMessage(extractErrorMessage(err, t.settings.unableToSignOut));
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setIsSigningOut(false);
        }
    };

    const handleSignOutPress = () => {
        if (Platform.OS === "web") {
            const confirmed =
                typeof window !== "undefined" && typeof window.confirm === "function"
                    ? window.confirm(t.settings.signOutConfirm)
                    : false;
            if (confirmed) {
                void performSignOut();
            }
            return;
        }

        Alert.alert(t.settings.signOutTitle, t.settings.signOutConfirm, [
            { text: t.common.cancel, style: "cancel" },
            {
                text: t.settings.signOut,
                style: "destructive",
                onPress: () => {
                    void performSignOut();
                },
            },
        ]);
    };

    return (
        <SafeAreaView className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="grow px-5 pb-30 pt-4"
                showsVerticalScrollIndicator={false}
            >
                <MotionFadeIn delay={0} distance={10}>
                    <View className="topbar">
                        <AnimatedPressable
                            onPress={() => router.push("/(tabs)")}
                            haptic="selection"
                            scaleTo={0.92}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={t.common.goBack}
                            className="insights-circle-btn"
                        >
                            <Ionicons name="chevron-back" size={20} color={colors.primary} />
                        </AnimatedPressable>

                        <Text className="insights-topbar-title">{t.settings.title}</Text>

                        <View className="size-12" />
                    </View>
                </MotionFadeIn>

                <View className="flex-1 justify-center">
                    <MotionFadeIn delay={60}>
                        <View className="settings-card" style={shadows.card}>
                            <View className="settings-profile-row">
                                <View className="home-avatar-ring">
                                    {user?.hasImage && user.imageUrl ? (
                                        <Image
                                            source={{ uri: user.imageUrl }}
                                            className="settings-avatar-img"
                                        />
                                    ) : (
                                        <View className="settings-avatar">
                                            <Text className="settings-avatar-initials">
                                                {initials}
                                            </Text>
                                        </View>
                                    )}
                                </View>

                                <View className="min-w-0 flex-1">
                                    <Text className="settings-name" numberOfLines={1}>
                                        {displayName}
                                    </Text>
                                    {email ? (
                                        <Text className="settings-email" numberOfLines={1}>
                                            {email}
                                        </Text>
                                    ) : null}

                                    {isVerified ? (
                                        <View className="settings-badge">
                                            <Ionicons
                                                name="checkmark-circle"
                                                size={14}
                                                color={colors.primary}
                                            />
                                            <Text className="settings-badge-text">
                                                {t.settings.verifiedEmail}
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>

                            <View className="mt-5 flex-row gap-3">
                                <View className="flex-1 rounded-2xl bg-muted px-3.5 py-3">
                                    <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.6px] text-muted-foreground">
                                        {t.settings.activePlans}
                                    </Text>
                                    <Text className="mt-1 text-lg font-sans-extrabold text-primary">
                                        {summary?.activeCount ?? 0}
                                    </Text>
                                </View>

                                <View className="flex-1 rounded-2xl bg-muted px-3.5 py-3">
                                    <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.6px] text-muted-foreground">
                                        {t.settings.monthlySpend}
                                    </Text>
                                    <Text
                                        className="mt-1 text-lg font-sans-extrabold text-primary"
                                        numberOfLines={1}
                                    >
                                        {formatCurrency(
                                            summary?.totalMonthlySpend ?? 0,
                                            summary?.currency ?? "đ"
                                        )}
                                    </Text>
                                </View>
                            </View>

                            {/* Language switcher */}
                            <View className="mt-5">
                                <View className="mb-2.5 flex-row items-center gap-1.5">
                                    <Ionicons
                                        name="globe-outline"
                                        size={15}
                                        color={colors.mutedForeground}
                                    />
                                    <Text className="text-xs font-sans-semibold uppercase tracking-[0.6px] text-muted-foreground">
                                        {t.settings.languageTitle}
                                    </Text>
                                </View>

                                <View
                                    accessibilityRole="radiogroup"
                                    accessibilityLabel={t.settings.languageTitle}
                                    className="flex-row gap-2 rounded-2xl border border-border bg-muted p-1.5"
                                >
                                    {LANGUAGE_OPTIONS.map((option) => {
                                        const isSelected = language === option.code;
                                        return (
                                            <AnimatedPressable
                                                key={option.code}
                                                onPress={() => setLanguage(option.code)}
                                                haptic="selection"
                                                scaleTo={0.97}
                                                containerStyle={{ flex: 1 }}
                                                accessibilityRole="radio"
                                                accessibilityState={{ selected: isSelected }}
                                                accessibilityLabel={t.settings[option.labelKey]}
                                                style={isSelected ? shadows.card : undefined}
                                                className={clsx(
                                                    "flex-row items-center justify-center gap-2 rounded-xl px-3 py-3",
                                                    isSelected
                                                        ? "border border-accent/35 bg-card"
                                                        : "bg-transparent"
                                                )}
                                            >
                                                <FlagIcon country={option.country} width={22} />
                                                <Text
                                                    numberOfLines={1}
                                                    className={clsx(
                                                        "text-sm",
                                                        isSelected
                                                            ? "font-sans-bold text-primary"
                                                            : "font-sans-semibold text-muted-foreground"
                                                    )}
                                                >
                                                    {t.settings[option.labelKey]}
                                                </Text>
                                            </AnimatedPressable>
                                        );
                                    })}
                                </View>
                            </View>

                            {errorMessage ? (
                                <View className="mt-4">
                                    <AuthBanner variant="error" message={errorMessage} />
                                </View>
                            ) : null}

                            <AnimatedPressable
                                onPress={handleSignOutPress}
                                disabled={isSigningOut}
                                haptic="light"
                                scaleTo={0.975}
                                accessibilityRole="button"
                                accessibilityLabel={t.settings.signOut}
                                className={clsx(
                                    "settings-signout-button",
                                    isSigningOut && "opacity-60"
                                )}
                            >
                                {isSigningOut ? (
                                    <ActivityIndicator size="small" color={colors.background} />
                                ) : (
                                    <Ionicons
                                        name="log-out-outline"
                                        size={18}
                                        color={colors.background}
                                    />
                                )}
                                <Text className="settings-signout-text">
                                    {isSigningOut ? t.settings.signingOut : t.settings.signOut}
                                </Text>
                            </AnimatedPressable>
                        </View>
                    </MotionFadeIn>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
