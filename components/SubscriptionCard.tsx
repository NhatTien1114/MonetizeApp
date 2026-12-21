import {
    AnimatedPressable,
    smoothLayoutTransition,
} from "@/components/motion/MotionPrimitives";
import { colors, motion, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import {
    translateBilling,
    translateCategory,
    translateStatus,
} from "@/lib/i18n";
import { formatCurrency, formatSubscriptionDateTime } from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useEffect } from "react";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";
import Animated, {
    FadeIn,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
} from "react-native-reanimated";

const SubscriptionCard = ({
    name,
    price,
    currency,
    icon,
    billing,
    color,
    category,
    plan,
    renewalDate,
    expanded,
    onPress,
    onCancelPress,
    onDetailsPress,
    isCancelling = false,
    paymentMethod,
    startDate,
    status,
}: SubscriptionCardProps) => {
    const { language, t } = useLanguage();
    const reducedMotion = useReducedMotion();
    const isCancelled = status?.toLowerCase() === "cancelled";
    const isPaused = status?.toLowerCase() === "paused";

    const chevronProgress = useSharedValue(expanded ? 1 : 0);

    useEffect(() => {
        chevronProgress.value = reducedMotion
            ? expanded
                ? 1
                : 0
            : withSpring(expanded ? 1 : 0, motion.springSnappy);
    }, [expanded, reducedMotion, chevronProgress]);

    const chevronStyle = useAnimatedStyle(() => ({
        transform: [{ rotate: `${chevronProgress.value * 180}deg` }],
    }));

    const translatedCategory = category?.trim()
        ? translateCategory(category, language)
        : plan?.trim() || (renewalDate ? formatSubscriptionDateTime(renewalDate) : "");

    return (
        <Animated.View
            layout={reducedMotion ? undefined : smoothLayoutTransition}
            style={shadows.card}
        >
            <Pressable
                onPress={() => {
                    Haptics.selectionAsync().catch(() => {});
                    onPress();
                }}
                accessibilityRole="button"
                accessibilityState={{ expanded }}
                className={clsx("sub-card", expanded ? "sub-card-expanded" : "bg-card")}
                style={!expanded && color ? { backgroundColor: color } : undefined}
            >
                <View className="sub-head">
                    <View className="sub-main">
                        <View className="sub-icon-wrap">
                            <Image source={icon} className="sub-icon" resizeMode="contain" />
                        </View>
                        <View className="sub-copy">
                            <View className="flex-row items-center gap-1.5">
                                <Text numberOfLines={1} className="sub-title shrink">
                                    {name}
                                </Text>
                                {isCancelled || isPaused ? (
                                    <View
                                        className={clsx(
                                            "rounded-full px-2 py-0.5",
                                            isCancelled ? "bg-destructive/15" : "bg-primary/12"
                                        )}
                                    >
                                        <Text
                                            className={clsx(
                                                "text-[10px] font-sans-bold",
                                                isCancelled ? "text-destructive" : "text-primary"
                                            )}
                                        >
                                            {translateStatus(status, language)}
                                        </Text>
                                    </View>
                                ) : null}
                            </View>
                            <Text numberOfLines={1} ellipsizeMode="tail" className="sub-meta">
                                {translatedCategory}
                            </Text>
                        </View>
                    </View>

                    <View className="sub-price-box">
                        <Text className="sub-price">{formatCurrency(price, currency)}</Text>
                        <View className="mt-0.5 flex-row items-center gap-1">
                            <Text className="sub-billing">
                                {translateBilling(billing, language)}
                            </Text>
                            <Animated.View style={chevronStyle}>
                                <Ionicons
                                    name="chevron-down"
                                    size={14}
                                    color={colors.primary}
                                />
                            </Animated.View>
                        </View>
                    </View>
                </View>

                {expanded && (
                    <Animated.View
                        entering={reducedMotion ? undefined : FadeIn.duration(200)}
                        className="sub-body"
                    >
                        <View className="sub-details">
                            <View className="sub-row">
                                <Text className="sub-label">{t.card.payment}</Text>
                                <Text
                                    className="text-right text-sm font-sans-bold text-primary"
                                    numberOfLines={1}
                                >
                                    {paymentMethod?.trim() || t.common.notProvided}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">{t.card.category}</Text>
                                <Text
                                    className="text-right text-sm font-sans-bold text-primary"
                                    numberOfLines={1}
                                >
                                    {category?.trim()
                                        ? translateCategory(category, language)
                                        : plan?.trim() || t.common.uncategorized}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">{t.card.started}</Text>
                                <Text
                                    className="text-right text-sm font-sans-bold text-primary"
                                    numberOfLines={1}
                                >
                                    {startDate
                                        ? formatSubscriptionDateTime(startDate)
                                        : t.common.notProvided}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">{t.card.renewalDate}</Text>
                                <Text
                                    className="text-right text-sm font-sans-bold text-primary"
                                    numberOfLines={1}
                                >
                                    {renewalDate
                                        ? formatSubscriptionDateTime(renewalDate)
                                        : t.common.notProvided}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">{t.card.status}</Text>
                                <Text
                                    className="text-right text-sm font-sans-bold text-primary"
                                    numberOfLines={1}
                                >
                                    {translateStatus(status, language)}
                                </Text>
                            </View>
                        </View>

                        <View className="gap-2.5">
                            {onDetailsPress ? (
                                <AnimatedPressable
                                    onPress={onDetailsPress}
                                    haptic="light"
                                    scaleTo={0.98}
                                    accessibilityRole="button"
                                    className="flex-row items-center justify-center gap-1.5 rounded-2xl border border-primary/15 bg-background/85 py-3.5"
                                >
                                    <Text className="text-sm font-sans-bold text-primary">
                                        {t.card.manageSubscription}
                                    </Text>
                                    <Ionicons
                                        name="arrow-forward"
                                        size={15}
                                        color={colors.primary}
                                    />
                                </AnimatedPressable>
                            ) : null}

                            {onCancelPress ? (
                                <AnimatedPressable
                                    onPress={onCancelPress}
                                    disabled={isCancelled || isCancelling}
                                    haptic="light"
                                    scaleTo={0.98}
                                    accessibilityRole="button"
                                    className={clsx(
                                        "sub-cancel mt-0 flex-row justify-center gap-2 rounded-2xl",
                                        (isCancelled || isCancelling) && "sub-cancel-disabled"
                                    )}
                                >
                                    {isCancelling ? (
                                        <ActivityIndicator size="small" color={colors.background} />
                                    ) : null}
                                    <Text className="sub-cancel-text">
                                        {isCancelled
                                            ? t.card.cancelled
                                            : isCancelling
                                                ? t.card.cancelling
                                                : t.card.cancelSubscription}
                                    </Text>
                                </AnimatedPressable>
                            ) : null}
                        </View>
                    </Animated.View>
                )}
            </Pressable>
        </Animated.View>
    );
};

export default SubscriptionCard;
