import { AnimatedPressable } from "@/components/motion/MotionPrimitives";
import { colors, shadows } from "@/constants/theme";
import { clsx } from "clsx";
import { ActivityIndicator, Text } from "react-native";

interface AuthButtonProps {
    label: string;
    loadingLabel?: string;
    onPress: () => void;
    loading?: boolean;
    disabled?: boolean;
    variant?: "primary" | "secondary" | "ghost";
}

export function AuthButton({
    label,
    loadingLabel,
    onPress,
    loading = false,
    disabled = false,
    variant = "primary",
}: AuthButtonProps) {
    const isDisabled = disabled || loading;

    if (variant === "secondary") {
        return (
            <AnimatedPressable
                onPress={onPress}
                disabled={isDisabled}
                haptic="light"
                scaleTo={0.975}
                accessibilityRole="button"
                accessibilityState={{ disabled: isDisabled, busy: loading }}
                className={clsx(
                    "auth-secondary-button",
                    isDisabled && "opacity-55"
                )}
            >
                {loading ? (
                    <ActivityIndicator size="small" color={colors.accent} />
                ) : null}
                <Text className="auth-secondary-button-text">
                    {loading && loadingLabel ? loadingLabel : label}
                </Text>
            </AnimatedPressable>
        );
    }

    if (variant === "ghost") {
        return (
            <AnimatedPressable
                onPress={onPress}
                disabled={isDisabled}
                haptic="selection"
                scaleTo={0.97}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityState={{ disabled: isDisabled }}
                className={clsx("auth-ghost-button", isDisabled && "opacity-50")}
            >
                <Text className="auth-ghost-button-text">{label}</Text>
            </AnimatedPressable>
        );
    }

    return (
        <AnimatedPressable
            onPress={onPress}
            disabled={isDisabled}
            haptic="light"
            scaleTo={0.975}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled, busy: loading }}
            style={!isDisabled ? shadows.accent : undefined}
            className={clsx(
                "auth-button",
                isDisabled && "auth-button-disabled"
            )}
        >
            {loading ? <ActivityIndicator size="small" color={colors.primary} /> : null}
            <Text className="auth-button-text">
                {loading && loadingLabel ? loadingLabel : label}
            </Text>
        </AnimatedPressable>
    );
}
