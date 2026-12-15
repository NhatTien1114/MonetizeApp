import { colors } from "@/constants/theme";
import { getSessionTaskRoute } from "@/lib/auth";
import { useAuth, useSession } from "@clerk/expo";
import { type Href, Redirect, Stack } from "expo-router";

export const unstable_settings = {
    anchor: "sign-in",
};

export default function AuthLayout() {
    const { isLoaded, isSignedIn } = useAuth();
    const { isLoaded: isSessionLoaded, session } = useSession();

    if (!isLoaded || !isSessionLoaded) {
        return null;
    }

    if (session?.status === "pending" && session.currentTask?.key) {
        return <Redirect href={getSessionTaskRoute(session.currentTask.key) as Href} />;
    }

    if (isSignedIn) {
        return <Redirect href="/(tabs)" />;
    }

    return (
        <Stack
            screenOptions={{
                headerShown: false,
                contentStyle: { backgroundColor: colors.background },
                animation: "fade",
            }}
        >
            <Stack.Screen name="sign-in" />
            <Stack.Screen name="sign-up" />
        </Stack>
    );
}
