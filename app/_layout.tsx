import "@/global.css";
import { colors } from "@/constants/theme";
import { LanguageProvider, useLanguage } from "@/contexts/LanguageContext";
import { SubscriptionsProvider } from "@/contexts/SubscriptionsContext";
import { getSessionTaskRoute, SESSION_TASK_URLS } from "@/lib/auth";
import { ClerkProvider, useAuth, useSession } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { useFonts } from "expo-font";
import { type Href, SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";

SplashScreen.preventAutoHideAsync().catch(() => {});

const AUTH_INIT_TIMEOUT_MS = 10_000;

const envPublishableKey = process.env.EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY;

if (!envPublishableKey) {
    throw new Error(
        "Missing EXPO_PUBLIC_CLERK_PUBLISHABLE_KEY in your environment variables."
    );
}

const publishableKey: string = envPublishableKey;

export const unstable_settings = {
    anchor: "(tabs)",
};

function RootNavigator({
    fontsLoaded,
    fontError,
    onRetryAuthInit,
}: {
    fontsLoaded: boolean;
    fontError: Error | null;
    onRetryAuthInit: () => void;
}) {
    const { isLoaded, isSignedIn } = useAuth();
    const { isLoaded: isSessionLoaded, session } = useSession();
    const { t } = useLanguage();
    const [initTimedOut, setInitTimedOut] = useState(false);

    const isAuthReady = isLoaded && isSessionLoaded;

    useEffect(() => {
        if (!fontsLoaded || isAuthReady) {
            setInitTimedOut(false);
            return;
        }
        const timer = setTimeout(() => {
            setInitTimedOut(true);
        }, AUTH_INIT_TIMEOUT_MS);
        return () => clearTimeout(timer);
    }, [fontsLoaded, isAuthReady]);

    useEffect(() => {
        if ((fontsLoaded || fontError) && (isAuthReady || initTimedOut)) {
            SplashScreen.hideAsync().catch(() => {});
        }
    }, [fontsLoaded, fontError, isAuthReady, initTimedOut]);

    if (fontError) {
        throw fontError;
    }

    if (!fontsLoaded) {
        return null;
    }

    if (!isAuthReady) {
        if (!initTimedOut) {
            return null;
        }
        return (
            <View className="flex-1 items-center justify-center bg-background px-6">
                <StatusBar style="dark" />
                <View className="w-full max-w-[360px] rounded-3xl border border-border bg-card p-6">
                    <Text className="text-center text-2xl font-sans-bold text-primary">
                        {t.common.unableToConnect}
                    </Text>
                    <Text className="mt-2 text-center text-sm font-sans-medium text-muted-foreground">
                        {t.common.sessionCheckFailed}
                    </Text>
                    <Pressable
                        onPress={onRetryAuthInit}
                        accessibilityRole="button"
                        className="auth-button mt-5"
                    >
                        <Text className="auth-button-text">{t.common.tryAgain}</Text>
                    </Pressable>
                </View>
            </View>
        );
    }

    const pendingTaskKey =
        session?.status === "pending" ? session.currentTask?.key : undefined;
    const hasPendingTask = Boolean(pendingTaskKey);
    const isActiveSession = Boolean(isSignedIn) && !hasPendingTask;
    const pendingTaskHref = (
        pendingTaskKey ? getSessionTaskRoute(pendingTaskKey) : "/(auth)/sign-in"
    ) as Href;

    return (
        <>
            <StatusBar style="dark" />
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Protected
                    guard={isActiveSession}
                    redirectTo={hasPendingTask ? pendingTaskHref : "/(auth)/sign-in"}
                >
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="subscriptions/[id]" />
                </Stack.Protected>

                <Stack.Protected
                    guard={hasPendingTask}
                    redirectTo={isActiveSession ? "/(tabs)" : "/(auth)/sign-in"}
                >
                    <Stack.Screen name="session-tasks/[task]" />
                </Stack.Protected>

                <Stack.Protected
                    guard={!isActiveSession && !hasPendingTask}
                    redirectTo={hasPendingTask ? pendingTaskHref : "/(tabs)"}
                >
                    <Stack.Screen name="(auth)" />
                </Stack.Protected>
            </Stack>
        </>
    );
}

export default function RootLayout() {
    const [authRetryKey, setAuthRetryKey] = useState(0);
    const [fontsLoaded, fontError] = useFonts({
        "sans-regular": require("../assets/fonts/PlusJakartaSans-Regular.ttf"),
        "sans-bold": require("../assets/fonts/PlusJakartaSans-Bold.ttf"),
        "sans-medium": require("../assets/fonts/PlusJakartaSans-Medium.ttf"),
        "sans-semibold": require("../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
        "sans-extrabold": require("../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
        "sans-light": require("../assets/fonts/PlusJakartaSans-Light.ttf"),
    });

    return (
        <LanguageProvider>
            <ClerkProvider
                key={authRetryKey}
                publishableKey={publishableKey}
                tokenCache={tokenCache}
                taskUrls={SESSION_TASK_URLS}
            >
                <SubscriptionsProvider>
                    <RootNavigator
                        fontsLoaded={fontsLoaded}
                        fontError={fontError}
                        onRetryAuthInit={() => setAuthRetryKey((prev) => prev + 1)}
                    />
                </SubscriptionsProvider>
            </ClerkProvider>
        </LanguageProvider>
    );
}
