import { colors } from "@/constants/theme";
import { getPasswordStrength } from "@/lib/auth";
import { clsx } from "clsx";
import { Text, View } from "react-native";

interface PasswordStrengthMeterProps {
    password: string;
}

const SEGMENTS = [1, 2, 3, 4] as const;

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
    const strength = getPasswordStrength(password);

    if (strength.level === "empty") {
        return null;
    }

    const activeBarColor =
        strength.level === "weak"
            ? colors.destructive
            : strength.level === "fair"
                ? colors.accent
                : strength.level === "good"
                    ? colors.subscription
                    : colors.success;

    const labelClass =
        strength.level === "weak"
            ? "text-destructive"
            : strength.level === "fair"
                ? "text-accent"
                : strength.level === "strong"
                    ? "text-success"
                    : "text-primary";

    const guidanceText = !strength.hasMinLength
        ? "Use at least 8 characters"
        : !strength.hasMixedCase
            ? "Add uppercase and lowercase letters"
            : !strength.hasNumberOrSymbol
                ? "Add a number or symbol for extra security"
                : strength.level === "strong"
                    ? "Strong password"
                    : "Good — use 12+ characters for best security";

    return (
        <View className="auth-strength-wrap">
            <View className="auth-strength-bars">
                {SEGMENTS.map((segment) => (
                    <View
                        key={segment}
                        className="auth-strength-bar"
                        style={{
                            backgroundColor:
                                segment <= strength.score ? activeBarColor : colors.border,
                        }}
                    />
                ))}
            </View>
            <View className="auth-strength-row">
                <Text className="auth-helper">{guidanceText}</Text>
                <Text className={clsx("text-xs font-sans-semibold", labelClass)}>
                    {strength.label}
                </Text>
            </View>
        </View>
    );
}
