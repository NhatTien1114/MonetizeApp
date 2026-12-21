import { colors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { Text, View } from "react-native";
import Animated, { FadeIn, useReducedMotion } from "react-native-reanimated";

interface AuthBannerProps {
    variant?: "error" | "success" | "info";
    message: string;
}

export function AuthBanner({ variant = "error", message }: AuthBannerProps) {
    const reducedMotion = useReducedMotion();

    const iconName =
        variant === "error"
            ? "alert-circle-outline"
            : variant === "success"
                ? "checkmark-circle-outline"
                : "information-circle-outline";

    const iconColor =
        variant === "error"
            ? colors.destructive
            : variant === "success"
                ? colors.success
                : colors.accent;

    return (
        <Animated.View entering={reducedMotion ? undefined : FadeIn.duration(200)}>
            <View
                accessibilityLiveRegion="polite"
                className={clsx(
                    "auth-banner",
                    variant === "error" && "auth-banner-error",
                    variant === "success" && "auth-banner-success",
                    variant === "info" && "auth-banner-info"
                )}
            >
                <Ionicons
                    name={iconName}
                    size={18}
                    color={iconColor}
                    style={{ marginTop: 1 }}
                />
                <Text
                    className={clsx(
                        "auth-banner-text",
                        variant === "error" && "auth-banner-text-error",
                        variant === "success" && "auth-banner-text-success"
                    )}
                >
                    {message}
                </Text>
            </View>
        </Animated.View>
    );
}
