import { colors } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { getPasswordStrength } from "@/lib/auth";
import { clsx } from "clsx";
import { Text, View } from "react-native";

interface PasswordStrengthMeterProps {
    password: string;
}

const SEGMENTS = [1, 2, 3, 4] as const;

export function PasswordStrengthMeter({ password }: PasswordStrengthMeterProps) {
    const { t } = useLanguage();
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

    const strengthLabel = !strength.hasMinLength
        ? t.auth.strength.tooShort
        : strength.level === "weak"
            ? t.auth.strength.weak
            : strength.level === "fair"
                ? t.auth.strength.fair
                : strength.level === "good"
                    ? t.auth.strength.good
                    : t.auth.strength.strong;

    const guidanceText = !strength.hasMinLength
        ? t.auth.strength.hintMinLength
        : !strength.hasMixedCase
            ? t.auth.strength.hintMixedCase
            : !strength.hasNumberOrSymbol
                ? t.auth.strength.hintNumberOrSymbol
                : strength.level === "strong"
                    ? t.auth.strength.hintStrong
                    : t.auth.strength.hintGood;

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
                    {strengthLabel}
                </Text>
            </View>
        </View>
    );
}
