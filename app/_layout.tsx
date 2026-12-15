import "@/global.css";
import { colors } from "@/constants/theme";
import { ClerkProvider, useAuth } from "@clerk/expo";
import { tokenCache } from "@clerk/expo/token-cache";
import { useFonts } from "expo-font";
import { SplashScreen, Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { useEffect } from "react";

SplashScreen.preventAutoHideAsync().catch(() => {});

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
}: {
    fontsLoaded: boolean;
    fontError: Error | null;
}) {
    const { isLoaded, isSignedIn } = useAuth();

    useEffect(() => {
        if ((fontsLoaded || fontError) && isLoaded) {
            SplashScreen.hideAsync().catch(() => {});
        }
    }, [fontsLoaded, fontError, isLoaded]);

    if (fontError) {
        throw fontError;
    }

    if (!fontsLoaded || !isLoaded) {
        return null;
    }

    return (
        <>
            <StatusBar style="dark" />
            <Stack
                screenOptions={{
                    headerShown: false,
                    contentStyle: { backgroundColor: colors.background },
                }}
            >
                <Stack.Protected guard={Boolean(isSignedIn)} redirectTo="/(auth)/sign-in">
                    <Stack.Screen name="(tabs)" />
                    <Stack.Screen name="subscriptions/[id]" />
                </Stack.Protected>

                <Stack.Protected guard={!isSignedIn} redirectTo="/(tabs)">
                    <Stack.Screen name="(auth)" />
                </Stack.Protected>
            </Stack>
        </>
    );
}

export default function RootLayout() {
    const [fontsLoaded, fontError] = useFonts({
        "sans-regular": require("../assets/fonts/PlusJakartaSans-Regular.ttf"),
        "sans-bold": require("../assets/fonts/PlusJakartaSans-Bold.ttf"),
        "sans-medium": require("../assets/fonts/PlusJakartaSans-Medium.ttf"),
        "sans-semibold": require("../assets/fonts/PlusJakartaSans-SemiBold.ttf"),
        "sans-extrabold": require("../assets/fonts/PlusJakartaSans-ExtraBold.ttf"),
        "sans-light": require("../assets/fonts/PlusJakartaSans-Light.ttf"),
    });

    return (
        <ClerkProvider publishableKey={publishableKey} tokenCache={tokenCache}>
            <RootNavigator fontsLoaded={fontsLoaded} fontError={fontError} />
        </ClerkProvider>
    );
}
