import { AuthBanner } from "@/components/auth/AuthBanner";
import { AuthButton } from "@/components/auth/AuthButton";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import { icons } from "@/constants/icons";
import { colors } from "@/constants/theme";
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
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { styled } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Image,
    Platform,
    Pressable,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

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
                contentContainerClassName="px-5 pb-12 pt-5"
                showsVerticalScrollIndicator={false}
            >
                <View className="mb-6 flex-row items-center justify-between">
                    <Pressable
                        onPress={() => router.back()}
                        hitSlop={8}
                        accessibilityRole="button"
                        accessibilityLabel="Go back"
                        className="size-11 items-center justify-center rounded-full border border-border bg-card"
                    >
                        <Image source={icons.back} className="size-5" resizeMode="contain" />
                    </Pressable>

                    <Text className="text-lg font-sans-bold text-primary">
                        Subscription Details
                    </Text>

                    {subscription ? (
                        <Pressable
                            onPress={() => setIsEditVisible(true)}
                            disabled={isBusy || isLoading}
                            accessibilityRole="button"
                            className="rounded-full border border-border bg-card px-4 py-2"
                        >
                            <Text className="text-sm font-sans-semibold text-primary">Edit</Text>
                        </Pressable>
                    ) : (
                        <View className="size-11" />
                    )}
                </View>

                {error ? (
                    <View className="mb-4">
                        <AuthBanner variant="error" message={error} />
                    </View>
                ) : null}

                {isLoading && !subscription ? (
                    <View className="items-center py-14">
                        <ActivityIndicator size="small" color={colors.accent} />
                    </View>
                ) : !subscription ? (
                    <View className="items-center rounded-3xl border border-border bg-card p-6">
                        <Text className="text-base font-sans-bold text-primary">
                            Subscription not found
                        </Text>
                        <AuthButton
                            variant="secondary"
                            label="Go back"
                            onPress={() => router.back()}
                        />
                    </View>
                ) : (
                    <View className="gap-5">
                        <View
                            className="rounded-3xl border border-border p-6"
                            style={{ backgroundColor: subscription.color || colors.card }}
                        >
                            <View className="flex-row items-center gap-4">
                                <Image
                                    source={resolveSubscriptionIcon(subscription.icon)}
                                    className="size-16 rounded-2xl"
                                />
                                <View className="min-w-0 flex-1">
                                    <Text className="text-2xl font-sans-extrabold text-primary">
                                        {subscription.name}
                                    </Text>
                                    <Text className="mt-0.5 text-sm font-sans-semibold text-muted-foreground">
                                        {subscription.plan || subscription.category || "Standard Plan"}
                                    </Text>
                                </View>
                            </View>

                            <View className="mt-6 flex-row items-baseline justify-between">
                                <Text className="text-3xl font-sans-extrabold text-primary">
                                    {formatCurrency(subscription.price, subscription.currency)}
                                </Text>
                                <View className="rounded-full bg-background/80 px-3.5 py-1.5">
                                    <Text className="text-xs font-sans-bold text-primary">
                                        {subscription.billing} ·{" "}
                                        {formatStatusLabel(subscription.status)}
                                    </Text>
                                </View>
                            </View>
                        </View>

                        <View className="rounded-3xl border border-border bg-card p-5 gap-4">
                            <View className="sub-row">
                                <Text className="sub-label">Category</Text>
                                <Text className="text-right font-sans-bold text-primary">
                                    {subscription.category || "Uncategorized"}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">Payment method</Text>
                                <Text className="text-right font-sans-bold text-primary">
                                    {subscription.paymentMethod || "Not provided"}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">Started</Text>
                                <Text className="text-right font-sans-bold text-primary">
                                    {formatSubscriptionDateTime(subscription.startDate)}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">Next renewal</Text>
                                <Text className="text-right font-sans-bold text-primary">
                                    {formatSubscriptionDateTime(subscription.renewalDate)}
                                </Text>
                            </View>
                            <View className="sub-row">
                                <Text className="sub-label">Status</Text>
                                <Text className="text-right font-sans-bold text-primary">
                                    {formatStatusLabel(subscription.status)}
                                </Text>
                            </View>
                        </View>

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
                                <Pressable
                                    onPress={() => void handleStatusChange("cancelled")}
                                    disabled={isBusy || isLoading}
                                    accessibilityRole="button"
                                    className="sub-cancel mt-0"
                                >
                                    <Text className="sub-cancel-text">Cancel subscription</Text>
                                </Pressable>
                            ) : null}

                            <AuthButton
                                variant="ghost"
                                label="Delete subscription permanently"
                                onPress={handleDeletePress}
                                disabled={isBusy || isLoading}
                            />
                        </View>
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
