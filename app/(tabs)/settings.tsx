import { AuthBanner } from "@/components/auth/AuthBanner";
import {
    AnimatedPressable,
    MotionFadeIn,
} from "@/components/motion/MotionPrimitives";
import { colors, shadows } from "@/constants/theme";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { extractErrorMessage } from "@/lib/auth";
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

export default function SettingsScreen() {
    const router = useRouter();
    const { signOut } = useClerk();
    const { user } = useUser();
    const { summary } = useSubscriptions();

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
            setErrorMessage(
                extractErrorMessage(err, "Unable to sign out right now. Please try again.")
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setIsSigningOut(false);
        }
    };

    const handleSignOutPress = () => {
        if (Platform.OS === "web") {
            const confirmed =
                typeof window !== "undefined" && typeof window.confirm === "function"
                    ? window.confirm("Are you sure you want to sign out of your Recurly account?")
                    : false;
            if (confirmed) {
                void performSignOut();
            }
            return;
        }

        Alert.alert(
            "Sign out",
            "Are you sure you want to sign out of your Recurly account?",
            [
                { text: "Cancel", style: "cancel" },
                {
                    text: "Sign out",
                    style: "destructive",
                    onPress: () => {
                        void performSignOut();
                    },
                },
            ]
        );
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
                            accessibilityLabel="Back to Home"
                            className="insights-circle-btn"
                        >
                            <Ionicons name="chevron-back" size={20} color={colors.primary} />
                        </AnimatedPressable>

                        <Text className="insights-topbar-title">Settings</Text>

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
                                                Verified email
                                            </Text>
                                        </View>
                                    ) : null}
                                </View>
                            </View>

                            <View className="mt-5 flex-row gap-3">
                                <View className="flex-1 rounded-2xl bg-muted px-3.5 py-3">
                                    <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.6px] text-muted-foreground">
                                        Active plans
                                    </Text>
                                    <Text className="mt-1 text-lg font-sans-extrabold text-primary">
                                        {summary?.activeCount ?? 0}
                                    </Text>
                                </View>

                                <View className="flex-1 rounded-2xl bg-muted px-3.5 py-3">
                                    <Text className="text-[11px] font-sans-semibold uppercase tracking-[0.6px] text-muted-foreground">
                                        Monthly spend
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
                                accessibilityLabel="Sign out"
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
                                    {isSigningOut ? "Signing out..." : "Sign out"}
                                </Text>
                            </AnimatedPressable>
                        </View>
                    </MotionFadeIn>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
