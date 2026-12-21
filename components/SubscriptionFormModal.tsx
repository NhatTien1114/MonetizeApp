import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import { AuthInput } from "@/components/auth/AuthInput";
import { icons } from "@/constants/icons";
import { colors } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import {
    ApiError,
    type ApiSubscription,
    type BillingCycle,
    type SubscriptionCreatePayload,
    type SubscriptionStatus,
    type SubscriptionUpdatePayload,
} from "@/lib/api";
import {
    translateBilling,
    translateCategory,
    translateStatus,
} from "@/lib/i18n";
import {
    SERVICE_ICON_KEYS,
    SUBSCRIPTION_CATEGORIES,
    SUBSCRIPTION_COLORS,
} from "@/lib/utils";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import {
    Image,
    KeyboardAvoidingView,
    Modal,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";

const BILLING_CYCLES: BillingCycle[] = ["Weekly", "Monthly", "Quarterly", "Yearly"];
const CURRENCIES = ["đ", "USD"] as const;
const STATUS_OPTIONS: SubscriptionStatus[] = ["active", "paused", "cancelled"];

interface SubscriptionFormModalProps {
    visible: boolean;
    initialSubscription?: ApiSubscription | null;
    onClose: () => void;
    onSubmit: (
        payload: SubscriptionCreatePayload | SubscriptionUpdatePayload
    ) => Promise<void>;
}

export function SubscriptionFormModal({
    visible,
    initialSubscription,
    onClose,
    onSubmit,
}: SubscriptionFormModalProps) {
    const { language, t } = useLanguage();
    const isEditMode = Boolean(initialSubscription);

    const [iconKey, setIconKey] = useState<string>("spotify");
    const [name, setName] = useState("");
    const [plan, setPlan] = useState("");
    const [priceText, setPriceText] = useState("");
    const [currency, setCurrency] = useState<string>("đ");
    const [billing, setBilling] = useState<BillingCycle>("Monthly");
    const [category, setCategory] = useState<string>("Design");
    const [paymentMethod, setPaymentMethod] = useState("");
    const [color, setColor] = useState<string>(SUBSCRIPTION_COLORS[0]);
    const [status, setStatus] = useState<SubscriptionStatus>("active");

    const [nameError, setNameError] = useState<string | undefined>();
    const [priceError, setPriceError] = useState<string | undefined>();
    const [formError, setFormError] = useState<string | null>(null);
    const [isSubmitting, setIsSubmitting] = useState(false);

    const initializedDraftKeyRef = useRef<string | null>(null);
    const initialSubscriptionRef = useRef(initialSubscription);
    initialSubscriptionRef.current = initialSubscription;
    const subscriptionId = initialSubscription?.id ?? "__new__";

    useEffect(() => {
        if (!visible) {
            initializedDraftKeyRef.current = null;
            return;
        }
        if (initializedDraftKeyRef.current === subscriptionId) {
            return;
        }
        initializedDraftKeyRef.current = subscriptionId;

        const seed = initialSubscriptionRef.current;
        setNameError(undefined);
        setPriceError(undefined);
        setFormError(null);

        if (seed) {
            setIconKey(seed.icon || "spotify");
            setName(seed.name || "");
            setPlan(seed.plan || "");
            setPriceText(String(seed.price ?? ""));
            setCurrency(seed.currency || "đ");
            setBilling(seed.billing || "Monthly");
            setCategory(seed.category || "Other");
            setPaymentMethod(seed.paymentMethod || "");
            setColor(seed.color || SUBSCRIPTION_COLORS[0]);
            setStatus(seed.status || "active");
        } else {
            setIconKey("spotify");
            setName("");
            setPlan("");
            setPriceText("");
            setCurrency("đ");
            setBilling("Monthly");
            setCategory("Design");
            setPaymentMethod("");
            setColor(SUBSCRIPTION_COLORS[0]);
            setStatus("active");
        }
    }, [visible, subscriptionId]);

    const handleDismiss = () => {
        if (isSubmitting) return;
        onClose();
    };

    const handleSave = async () => {
        if (isSubmitting) return;

        const trimmedName = name.trim();
        const normalizedPrice = priceText.replace(/,/g, ".").trim();
        const parsedPrice = Number(normalizedPrice);

        let hasError = false;
        if (!trimmedName) {
            setNameError(t.modal.nameRequired);
            hasError = true;
        } else {
            setNameError(undefined);
        }

        if (!normalizedPrice || Number.isNaN(parsedPrice) || parsedPrice < 0) {
            setPriceError(t.modal.priceRequired);
            hasError = true;
        } else {
            setPriceError(undefined);
        }

        if (hasError) {
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
            return;
        }

        setFormError(null);
        setIsSubmitting(true);

        try {
            const payload: SubscriptionCreatePayload = {
                icon: iconKey,
                name: trimmedName,
                plan: plan.trim() || undefined,
                category,
                paymentMethod: paymentMethod.trim() || undefined,
                status,
                price: parsedPrice,
                currency,
                billing,
                color,
            };

            await onSubmit(payload);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            onClose();
        } catch (err) {
            if (err instanceof ApiError) {
                if (err.fieldErrors?.name) {
                    setNameError(err.fieldErrors.name);
                }
                if (err.fieldErrors?.price) {
                    setPriceError(err.fieldErrors.price);
                }
                if (!err.fieldErrors?.name && !err.fieldErrors?.price) {
                    setFormError(err.message);
                }
            } else {
                setFormError(t.modal.unableToSave);
            }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setIsSubmitting(false);
        }
    };

    return (
        <Modal
            visible={visible}
            transparent
            animationType="slide"
            onRequestClose={handleDismiss}
        >
            <KeyboardAvoidingView
                behavior={Platform.OS === "ios" ? "padding" : "height"}
                className="modal-overlay"
            >
                <Pressable
                    className="flex-1"
                    onPress={handleDismiss}
                    disabled={isSubmitting}
                />

                <View className="modal-container">
                    <View className="modal-handle" />
                    <View className="modal-header">
                        <Text className="modal-title">
                            {isEditMode ? t.modal.editTitle : t.modal.addTitle}
                        </Text>
                        <Pressable
                            onPress={handleDismiss}
                            disabled={isSubmitting}
                            className="modal-close"
                            accessibilityRole="button"
                            accessibilityLabel="Close"
                        >
                            <Text className="modal-close-text">×</Text>
                        </Pressable>
                    </View>

                    <ScrollView
                        keyboardShouldPersistTaps="handled"
                        showsVerticalScrollIndicator={false}
                    >
                        <View className="modal-body pb-8">
                            {formError ? <AuthBanner variant="error" message={formError} /> : null}

                            <View className="auth-field">
                                <Text className="auth-label">{t.modal.serviceIcon}</Text>
                                <ScrollView
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerClassName="gap-2.5 py-1"
                                >
                                    {SERVICE_ICON_KEYS.map((key) => {
                                        const isSelected = iconKey === key;
                                        return (
                                            <Pressable
                                                key={key}
                                                onPress={() => setIconKey(key)}
                                                className={clsx(
                                                    "size-12 items-center justify-center rounded-2xl border bg-card",
                                                    isSelected
                                                        ? "border-2 border-accent bg-accent/10"
                                                        : "border-border"
                                                )}
                                            >
                                                <Image
                                                    source={icons[key]}
                                                    className="size-8 rounded-lg"
                                                    resizeMode="contain"
                                                />
                                            </Pressable>
                                        );
                                    })}
                                </ScrollView>
                            </View>

                            <AuthInput
                                label={t.modal.nameLabel}
                                value={name}
                                onChangeText={(value) => {
                                    setName(value);
                                    setNameError(undefined);
                                }}
                                placeholder={t.modal.namePlaceholder}
                                error={nameError}
                                editable={!isSubmitting}
                            />

                            <View className="flex-row gap-3">
                                <View className="flex-1">
                                    <AuthInput
                                        label={t.modal.priceLabel}
                                        value={priceText}
                                        onChangeText={(value) => {
                                            setPriceText(value);
                                            setPriceError(undefined);
                                        }}
                                        placeholder="159000"
                                        keyboardType="decimal-pad"
                                        error={priceError}
                                        editable={!isSubmitting}
                                    />
                                </View>

                                <View className="w-32 auth-field">
                                    <Text className="auth-label">{t.modal.currencyLabel}</Text>
                                    <View className="picker-row">
                                        {CURRENCIES.map((curr) => {
                                            const active = currency === curr;
                                            return (
                                                <Pressable
                                                    key={curr}
                                                    onPress={() => setCurrency(curr)}
                                                    className={clsx(
                                                        "picker-option",
                                                        active && "picker-option-active"
                                                    )}
                                                >
                                                    <Text
                                                        className={clsx(
                                                            "picker-option-text",
                                                            active && "picker-option-text-active"
                                                        )}
                                                    >
                                                        {curr}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>
                            </View>

                            <View className="auth-field">
                                <Text className="auth-label">{t.modal.billingLabel}</Text>
                                <View className="picker-row">
                                    {BILLING_CYCLES.map((cycle) => {
                                        const active = billing === cycle;
                                        return (
                                            <Pressable
                                                key={cycle}
                                                onPress={() => setBilling(cycle)}
                                                className={clsx(
                                                    "picker-option",
                                                    active && "picker-option-active"
                                                )}
                                            >
                                                <Text
                                                    className={clsx(
                                                        "picker-option-text",
                                                        active && "picker-option-text-active"
                                                    )}
                                                >
                                                    {translateBilling(cycle, language)}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </View>

                            <View className="auth-field">
                                <Text className="auth-label">{t.modal.categoryLabel}</Text>
                                <View className="category-scroll">
                                    {SUBSCRIPTION_CATEGORIES.map((cat) => {
                                        const active = category === cat;
                                        return (
                                            <Pressable
                                                key={cat}
                                                onPress={() => setCategory(cat)}
                                                className={clsx(
                                                    "category-chip",
                                                    active && "category-chip-active"
                                                )}
                                            >
                                                <Text
                                                    className={clsx(
                                                        "category-chip-text",
                                                        active && "category-chip-text-active"
                                                    )}
                                                >
                                                    {translateCategory(cat, language)}
                                                </Text>
                                            </Pressable>
                                        );
                                    })}
                                </View>
                            </View>

                            <AuthInput
                                label={t.modal.planLabel}
                                value={plan}
                                onChangeText={setPlan}
                                placeholder={t.modal.planPlaceholder}
                                editable={!isSubmitting}
                            />

                            <AuthInput
                                label={t.modal.paymentLabel}
                                value={paymentMethod}
                                onChangeText={setPaymentMethod}
                                placeholder={t.modal.paymentPlaceholder}
                                editable={!isSubmitting}
                            />

                            {isEditMode ? (
                                <View className="auth-field">
                                    <Text className="auth-label">{t.modal.statusLabel}</Text>
                                    <View className="picker-row">
                                        {STATUS_OPTIONS.map((item) => {
                                            const active = status === item;
                                            return (
                                                <Pressable
                                                    key={item}
                                                    onPress={() => setStatus(item)}
                                                    className={clsx(
                                                        "picker-option",
                                                        active && "picker-option-active"
                                                    )}
                                                >
                                                    <Text
                                                        className={clsx(
                                                            "picker-option-text",
                                                            active && "picker-option-text-active"
                                                        )}
                                                    >
                                                        {translateStatus(item, language)}
                                                    </Text>
                                                </Pressable>
                                            );
                                        })}
                                    </View>
                                </View>
                            ) : null}

                            <View className="auth-field">
                                <Text className="auth-label">{t.modal.cardAccent}</Text>
                                <View className="flex-row gap-3">
                                    {SUBSCRIPTION_COLORS.map((swatch) => {
                                        const selected = color === swatch;
                                        return (
                                            <Pressable
                                                key={swatch}
                                                onPress={() => setColor(swatch)}
                                                className="size-9 rounded-full"
                                                style={{
                                                    backgroundColor: swatch,
                                                    borderWidth: selected ? 2.5 : 1,
                                                    borderColor: selected
                                                        ? colors.primary
                                                        : colors.border,
                                                }}
                                            />
                                        );
                                    })}
                                </View>
                            </View>

                            <AuthButton
                                label={isEditMode ? t.modal.saveButton : t.modal.addButton}
                                loadingLabel={
                                    isEditMode ? t.modal.savingButton : t.modal.addingButton
                                }
                                onPress={() => void handleSave()}
                                loading={isSubmitting}
                            />
                        </View>
                    </ScrollView>
                </View>
            </KeyboardAvoidingView>
        </Modal>
    );
}
