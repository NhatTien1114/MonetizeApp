import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import {
    AnimatedPressable,
    MotionFadeIn,
    SkeletonBlock,
} from "@/components/motion/MotionPrimitives";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import { colors, shadows } from "@/constants/theme";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import {
    ApiError,
    type ApiSubscription,
    type SubscriptionStatus,
    type SubscriptionUpdatePayload,
} from "@/lib/api";
import {
    formatCurrency,
    formatStatusLabel,
    formatSubscriptionDateTime,
    resolveSubscriptionIcon,
} from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { styled } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Image, Platform, ScrollView, Text, View } from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

interface DetailRowProps {
    icon: keyof typeof Ionicons.glyphMap;
    label: string;
    value: string;
}

function DetailRow({ icon, label, value }: DetailRowProps) {
    return (
        <View className="flex-row items-center justify-between gap-3 py-1">
            <View className="flex-row items-center gap-2.5">
                <View className="size-8 items-center justify-center rounded-xl bg-muted">
                    <Ionicons name={icon} size={15} color={colors.primary} />
                </View>
                <Text className="text-sm font-sans-medium text-muted-foreground">{label}</Text>
            </View>
            <Text
                className="flex-1 text-right text-sm font-sans-bold text-primary"
                numberOfLines={1}
            >
                {value}
            </Text>
        </View>
    );
}

export default function SubscriptionDetailsScreen() {
    const router = useRouter();
    const { id } = useLocalSearchParams<{ id?: string }>();
    const {
        subscriptions,
        getById,
        updateSubscription,
        updateStatus,
        cancelSubscription,
        deleteSubscription,
    } = useSubscriptions();

    const cached = subscriptions.find((item) => item.id === id) ?? null;

    const [subscription, setSubscription] = useState<ApiSubscription | null>(cached);
    const [isLoading, setIsLoading] = useState(!cached);
    const [isBusy, setIsBusy] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [isEditVisible, setIsEditVisible] = useState(false);

    const requestVersionRef = useRef(0);

    const loadDetail = useCallback(async () => {
        if (!id) return;
        const version = ++requestVersionRef.current;
        setError(null);
        setIsLoading(true);
        try {
            const fresh = await getById(id);
            if (requestVersionRef.current !== version) return;
            setSubscription(fresh);
        } catch (err) {
            if (requestVersionRef.current !== version) return;
            if (
                err instanceof ApiError &&
                (err.status === 401 || err.status === 403 || err.status === 404)
            ) {
                setSubscription(null);
            }
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to load subscription details."
            );
        } finally {
            if (requestVersionRef.current === version) {
                setIsLoading(false);
            }
        }
    }, [id, getById]);

    useEffect(() => {
        setSubscription(cached);
        void loadDetail();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [id, loadDetail]);

    const handleStatusChange = async (nextStatus: SubscriptionStatus) => {
        if (!subscription || isBusy || isLoading) return;
        requestVersionRef.current += 1;
        setError(null);
        setIsBusy(true);
        try {
            const updated =
                nextStatus === "cancelled"
                    ? await cancelSubscription(subscription.id)
                    : await updateStatus(subscription.id, nextStatus);
            setSubscription(updated);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to update subscription status."
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setIsBusy(false);
        }
    };

    const performDelete = async () => {
        if (!subscription || isBusy || isLoading) return;
        requestVersionRef.current += 1;
        setError(null);
        setIsBusy(true);
        try {
            await deleteSubscription(subscription.id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
            router.back();
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to delete this subscription right now."
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setIsBusy(false);
        }
    };

    const handleDeletePress = () => {
        if (!subscription) return;
        const message = `Permanently delete ${subscription.name}? This cannot be undone.`;
        if (Platform.OS === "web") {
            const confirmed =
                typeof window !== "undefined" && typeof window.confirm === "function"
                    ? window.confirm(message)
                    : false;
            if (confirmed) {
                void performDelete();
            }
            return;
        }

        Alert.alert("Delete subscription", message, [
            { text: "Cancel", style: "cancel" },
            {
                text: "Delete",
                style: "destructive",
                onPress: () => {
                    void performDelete();
                },
            },
        ]);
    };

    return (
        <SafeAreaView className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 pb-12 pt-4"
                showsVerticalScrollIndicator={false}
            >
                <MotionFadeIn delay={0} distance={10}>
                    <View className="topbar mb-5">
                        <AnimatedPressable
                            onPress={() => router.back()}
                            haptic="selection"
                            scaleTo={0.92}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Go back"
                            className="insights-circle-btn"
                        >
                            <Ionicons name="chevron-back" size={20} color={colors.primary} />
                        </AnimatedPressable>

                        <Text className="insights-topbar-title">Subscription</Text>

                        {subscription ? (
                            <AnimatedPressable
                                onPress={() => setIsEditVisible(true)}
                                disabled={isBusy || isLoading}
                                haptic="light"
                                scaleTo={0.94}
                                accessibilityRole="button"
                                className="rounded-full border border-border bg-card px-4 py-2.5"
                            >
                                <Text className="text-xs font-sans-bold text-primary">Edit</Text>
                            </AnimatedPressable>
                        ) : (
                            <View className="size-12" />
                        )}
                    </View>
                </MotionFadeIn>

                {error ? (
                    <View className="mb-4">
                        <AuthBanner variant="error" message={error} />
                    </View>
                ) : null}

                {isLoading && !subscription ? (
                    <View className="gap-4">
                        <SkeletonBlock height={172} borderRadius={24} />
                        <SkeletonBlock height={220} borderRadius={24} />
                    </View>
                ) : !subscription ? (
                    <MotionFadeIn delay={50}>
                        <View
                            className="items-center gap-4 rounded-3xl border border-border bg-card p-6"
                            style={shadows.card}
                        >
                            <Text className="text-base font-sans-bold text-primary">
                                Subscription not found
                            </Text>
                            <AuthButton
                                variant="secondary"
                                label="Go back"
                                onPress={() => router.back()}
                            />
                        </View>
                    </MotionFadeIn>
                ) : (
                    <View className="gap-5">
                        <MotionFadeIn delay={50}>
                            <View
                                className="relative overflow-hidden rounded-3xl border border-border p-6"
                                style={[
                                    { backgroundColor: subscription.color || colors.card },
                                    shadows.card,
                                ]}
                            >
                                <View
                                    pointerEvents="none"
                                    style={{
                                        position: "absolute",
                                        top: -36,
                                        right: -28,
                                        width: 132,
                                        height: 132,
                                        borderRadius: 999,
                                        backgroundColor: "rgba(255, 255, 255, 0.25)",
                                    }}
                                />

                                <View className="flex-row items-center gap-4">
                                    <View className="size-16 items-center justify-center rounded-2xl bg-white/55">
                                        <Image
                                            source={resolveSubscriptionIcon(subscription.icon)}
                                            className="size-10 rounded-xl"
                                            resizeMode="contain"
                                        />
                                    </View>
                                    <View className="min-w-0 flex-1">
                                        <Text
                                            className="text-2xl font-sans-extrabold text-primary"
                                            numberOfLines={1}
                                        >
                                            {subscription.name}
                                        </Text>
                                        <Text
                                            className="mt-0.5 text-sm font-sans-semibold text-primary/65"
                                            numberOfLines={1}
                                        >
                                            {subscription.plan ||
                                                subscription.category ||
                                                "Standard Plan"}
                                        </Text>
                                    </View>
                                </View>

                                <View className="mt-6 flex-row items-baseline justify-between gap-2">
                                    <Text className="text-3xl font-sans-extrabold text-primary">
                                        {formatCurrency(
                                            subscription.price,
                                            subscription.currency
                                        )}
                                    </Text>
                                    <View className="rounded-full bg-background/85 px-3.5 py-1.5">
                                        <Text className="text-xs font-sans-bold text-primary">
                                            {subscription.billing} ·{" "}
                                            {formatStatusLabel(subscription.status)}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </MotionFadeIn>

                        <MotionFadeIn delay={100}>
                            <View
                                className="gap-3 rounded-3xl border border-border bg-card p-5"
                                style={shadows.card}
                            >
                                <DetailRow
                                    icon="grid-outline"
                                    label="Category"
                                    value={subscription.category || "Uncategorized"}
                                />
                                <View className="h-px bg-border" />
                                <DetailRow
                                    icon="card-outline"
                                    label="Payment method"
                                    value={subscription.paymentMethod || "Not provided"}
                                />
                                <View className="h-px bg-border" />
                                <DetailRow
                                    icon="calendar-outline"
                                    label="Started"
                                    value={formatSubscriptionDateTime(subscription.startDate)}
                                />
                                <View className="h-px bg-border" />
                                <DetailRow
                                    icon="refresh-outline"
                                    label="Next renewal"
                                    value={formatSubscriptionDateTime(subscription.renewalDate)}
                                />
                                <View className="h-px bg-border" />
                                <DetailRow
                                    icon="pulse-outline"
                                    label="Status"
                                    value={formatStatusLabel(subscription.status)}
                                />
                            </View>
                        </MotionFadeIn>

                        <MotionFadeIn delay={150}>
                            <View className="gap-3">
                                {subscription.status === "active" ? (
                                    <AuthButton
                                        variant="secondary"
                                        label="Pause subscription"
                                        loadingLabel="Pausing..."
                                        onPress={() => void handleStatusChange("paused")}
                                        loading={isBusy}
                                        disabled={isLoading}
                                    />
                                ) : (
                                    <AuthButton
                                        label="Resume subscription"
                                        loadingLabel="Resuming..."
                                        onPress={() => void handleStatusChange("active")}
                                        loading={isBusy}
                                        disabled={isLoading}
                                    />
                                )}

                                {subscription.status !== "cancelled" ? (
                                    <AnimatedPressable
                                        onPress={() => void handleStatusChange("cancelled")}
                                        disabled={isBusy || isLoading}
                                        haptic="light"
                                        scaleTo={0.975}
                                        accessibilityRole="button"
                                        className="sub-cancel mt-0 rounded-2xl"
                                    >
                                        <Text className="sub-cancel-text">
                                            Cancel subscription
                                        </Text>
                                    </AnimatedPressable>
                                ) : null}

                                <AuthButton
                                    variant="ghost"
                                    label="Delete subscription permanently"
                                    onPress={handleDeletePress}
                                    disabled={isBusy || isLoading}
                                />
                            </View>
                        </MotionFadeIn>
                    </View>
                )}
            </ScrollView>

            <SubscriptionFormModal
                visible={isEditVisible}
                initialSubscription={subscription}
                onClose={() => setIsEditVisible(false)}
                onSubmit={async (payload) => {
                    if (!subscription) return;
                    requestVersionRef.current += 1;
                    const updated = await updateSubscription(
                        subscription.id,
                        payload as SubscriptionUpdatePayload
                    );
                    setSubscription(updated);
                }}
            />
        </SafeAreaView>
    );
}
