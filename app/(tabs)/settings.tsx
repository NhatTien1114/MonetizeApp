import { AuthBanner } from "@/components/auth/AuthBanner";
import { colors } from "@/constants/theme";
import {
    ApiError,
    type BackendUserResponse,
    checkBackendHealth,
    fetchBackendCurrentUser
} from "@/lib/api";
import { extractErrorMessage } from "@/lib/auth";
import { useAuth, useClerk, useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useCallback, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

export default function SettingsScreen() {
    const router = useRouter();
    const { getToken } = useAuth();
    const { signOut } = useClerk();
    const { user } = useUser();

    const [isSigningOut, setIsSigningOut] = useState(false);
    const [errorMessage, setErrorMessage] = useState<string | null>(null);

    const [isCheckingBackend, setIsCheckingBackend] = useState(false);
    const [backendHealthy, setBackendHealthy] = useState<boolean | null>(null);
    const [backendUser, setBackendUser] = useState<BackendUserResponse | null>(null);
    const [backendError, setBackendError] = useState<string | null>(null);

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

    const verifyBackendConnection = useCallback(async () => {
        setIsCheckingBackend(true);
        setBackendError(null);
        try {
            const health = await checkBackendHealth();
            setBackendHealthy(health.status === "UP");
            const me = await fetchBackendCurrentUser(getToken);
            setBackendUser(me);
        } catch (err) {
            setBackendHealthy(false);
            setBackendUser(null);
            setBackendError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to verify backend connection."
            );
        } finally {
            setIsCheckingBackend(false);
        }
    }, [getToken]);

    useEffect(() => {
        void verifyBackendConnection();
    }, [verifyBackendConnection]);

    const performSignOut = async () => {
        if (isSigningOut) return;
        setErrorMessage(null);
        setIsSigningOut(true);

        try {
            await signOut();
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
            router.replace("/(auth)/sign-in");
        } catch (err) {
            setErrorMessage(
                extractErrorMessage(err, "Unable to sign out right now. Please try again.")
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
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
                contentContainerClassName="px-5 pb-30 pt-5"
                showsVerticalScrollIndicator={false}
            >
                <View className="topbar">
                    <Pressable
                        onPress={() => router.push("/(tabs)")}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Back to Home"
                        className="insights-circle-btn"
                    >
                        <Ionicons name="chevron-back" size={20} color={colors.primary} />
                    </Pressable>

                    <Text className="topbar-title">
                        Settings
                    </Text>

                    <Pressable
                        // onPress={() => setShowYearlyExpense((prev) => !prev)}
                        hitSlop={8}
                        accessibilityRole="button"
                        // accessibilityLabel={
                        //     showYearlyExpense
                        //         ? "Switch to Monthly Insights"
                        //         : "Switch to Yearly Insights"
                        // }
                        className="insights-circle-btn"
                    >
                        <Ionicons name="ellipsis-horizontal" size={20} color={colors.primary} />
                    </Pressable>
                </View>

                <View className="settings-card">
                    <View className="settings-profile-row">
                        {user?.hasImage && user.imageUrl ? (
                            <Image
                                source={{ uri: user.imageUrl }}
                                className="settings-avatar-img"
                            />
                        ) : (
                            <View className="settings-avatar">
                                <Text className="settings-avatar-initials">{initials}</Text>
                            </View>
                        )}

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
                                    <Text className="settings-badge-text">Verified email</Text>
                                </View>
                            ) : null}
                        </View>
                    </View>

                    {errorMessage ? (
                        <View className="mt-4">
                            <AuthBanner variant="error" message={errorMessage} />
                        </View>
                    ) : null}

                    <Pressable
                        onPress={handleSignOutPress}
                        disabled={isSigningOut}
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
                    </Pressable>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
}
