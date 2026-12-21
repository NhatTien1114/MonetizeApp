import { useLanguage } from "@/contexts/LanguageContext";
import { normalizeVerificationCode, VERIFICATION_CODE_LENGTH } from "@/lib/auth";
import { clsx } from "clsx";
import { type ComponentRef, useRef, useState } from "react";
import { Pressable, Text, TextInput, View } from "react-native";

interface CodeInputProps {
    label?: string;
    value: string;
    onChangeText: (code: string) => void;
    error?: string | null;
    helperText?: string;
    editable?: boolean;
    onComplete?: (code: string) => void;
}

const SLOTS = Array.from({ length: VERIFICATION_CODE_LENGTH }, (_, index) => index);

export function CodeInput({
    label,
    value,
    onChangeText,
    error,
    helperText,
    editable = true,
    onComplete,
}: CodeInputProps) {
    const { t } = useLanguage();
    const resolvedLabel = label ?? t.auth.verificationCodeLabel;
    const inputRef = useRef<ComponentRef<typeof TextInput>>(null);
    const [focused, setFocused] = useState(false);

    const digits = normalizeVerificationCode(value);

    const handleChange = (nextValue: string) => {
        const cleaned = normalizeVerificationCode(nextValue);
        onChangeText(cleaned);
        if (cleaned.length === VERIFICATION_CODE_LENGTH) {
            onComplete?.(cleaned);
        }
    };

    const activeIndex = Math.min(digits.length, VERIFICATION_CODE_LENGTH - 1);

    return (
        <View className="auth-field">
            <Text className="auth-label">{resolvedLabel}</Text>

            <Pressable
                onPress={() => {
                    if (editable) {
                        inputRef.current?.focus();
                    }
                }}
                accessible={false}
                className="auth-code-grid"
            >
                {SLOTS.map((index) => {
                    const digit = digits[index] ?? "";
                    const isActive = focused && index === activeIndex;
                    const isFilled = Boolean(digit);

                    return (
                        <View
                            key={index}
                            className={clsx(
                                "auth-code-box",
                                isFilled && "auth-code-box-filled",
                                isActive && !error && "auth-code-box-active",
                                Boolean(error) && "auth-code-box-error"
                            )}
                        >
                            <Text className="auth-code-digit">{digit}</Text>
                        </View>
                    );
                })}

                <TextInput
                    ref={inputRef}
                    value={digits}
                    onChangeText={handleChange}
                    editable={editable}
                    keyboardType="number-pad"
                    textContentType="oneTimeCode"
                    autoComplete="one-time-code"
                    caretHidden
                    accessibilityLabel={resolvedLabel}
                    onFocus={() => setFocused(true)}
                    onBlur={() => setFocused(false)}
                    style={{
                        position: "absolute",
                        inset: 0,
                        opacity: 0.01,
                    }}
                />
            </Pressable>

            {error ? (
                <Text className="auth-error" accessibilityLiveRegion="polite">
                    {error}
                </Text>
            ) : helperText ? (
                <Text className="auth-helper">{helperText}</Text>
            ) : null}
        </View>
    );
}
