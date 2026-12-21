import { colors } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import { type ComponentRef, forwardRef, useState } from "react";
import {
    Pressable,
    Text,
    TextInput,
    type TextInputProps,
    View,
} from "react-native";

interface AuthInputProps extends Omit<TextInputProps, "className"> {
    label: string;
    error?: string | null;
    helperText?: string;
    isPassword?: boolean;
    labelActionText?: string;
    onLabelActionPress?: () => void;
}

export type AuthInputRef = ComponentRef<typeof TextInput>;

export const AuthInput = forwardRef<AuthInputRef, AuthInputProps>(function AuthInput(
    {
        label,
        error,
        helperText,
        isPassword = false,
        labelActionText,
        onLabelActionPress,
        onFocus,
        onBlur,
        editable = true,
        ...inputProps
    },
    ref
) {
    const { t } = useLanguage();
    const [focused, setFocused] = useState(false);
    const [showPassword, setShowPassword] = useState(false);

    return (
        <View className="auth-field">
            <View className="auth-label-row">
                <Text className="auth-label">{label}</Text>
                {labelActionText && onLabelActionPress ? (
                    <Pressable
                        onPress={onLabelActionPress}
                        hitSlop={8}
                        disabled={!editable}
                        accessibilityRole="button"
                        accessibilityLabel={labelActionText}
                    >
                        <Text className="auth-label-action">{labelActionText}</Text>
                    </Pressable>
                ) : null}
            </View>

            <View
                className={clsx(
                    "auth-input-wrap",
                    focused && !error && "auth-input-wrap-focused",
                    Boolean(error) && "auth-input-wrap-error"
                )}
            >
                <TextInput
                    ref={ref}
                    className="auth-input"
                    placeholderTextColor={colors.mutedForeground}
                    selectionColor={colors.accent}
                    cursorColor={colors.accent}
                    secureTextEntry={isPassword && !showPassword}
                    editable={editable}
                    accessibilityLabel={label}
                    onFocus={(event) => {
                        setFocused(true);
                        onFocus?.(event);
                    }}
                    onBlur={(event) => {
                        setFocused(false);
                        onBlur?.(event);
                    }}
                    {...inputProps}
                />

                {isPassword ? (
                    <Pressable
                        className="auth-input-accessory"
                        onPress={() => setShowPassword((prev) => !prev)}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel={
                            showPassword ? t.auth.hidePassword : t.auth.showPassword
                        }
                    >
                        <Ionicons
                            name={showPassword ? "eye-off-outline" : "eye-outline"}
                            size={20}
                            color={colors.mutedForeground}
                        />
                    </Pressable>
                ) : null}
            </View>

            {error ? (
                <Text className="auth-error" accessibilityLiveRegion="polite">
                    {error}
                </Text>
            ) : helperText ? (
                <Text className="auth-helper">{helperText}</Text>
            ) : null}
        </View>
    );
});
