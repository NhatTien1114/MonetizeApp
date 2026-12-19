import { AuthBanner } from "@/components/auth/AuthBanner";
import SubscriptionCard from "@/components/SubscriptionCard";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import { icons } from "@/constants/icons";
import { colors } from "@/constants/theme";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import {
    ApiError,
    type ApiSubscription,
    type BillingCycle,
    type SubscriptionCreatePayload,
    type SubscriptionStatus,
} from "@/lib/api";
import { resolveSubscriptionIcon } from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

const STATUS_FILTERS: { label: string; value?: SubscriptionStatus }[] = [
    { label: "All", value: undefined },
    { label: "Active", value: "active" },
    { label: "Paused", value: "paused" },
    { label: "Cancelled", value: "cancelled" },
];

const BILLING_FILTERS: { label: string; value?: BillingCycle }[] = [
    { label: "All cycles", value: undefined },
    { label: "Weekly", value: "Weekly" },
    { label: "Monthly", value: "Monthly" },
    { label: "Quarterly", value: "Quarterly" },
    { label: "Yearly", value: "Yearly" },
];

export default function SubscriptionsScreen() {
    const router = useRouter();
    const {
        subscriptions: allSubscriptions,
        isLoading: isProviderLoading,
        error: providerError,
        querySubscriptions,
        createSubscription,
        cancelSubscription,
        refreshAll,
    } = useSubscriptions();

    const [statusFilter, setStatusFilter] = useState<SubscriptionStatus | undefined>();
    const [billingFilter, setBillingFilter] = useState<BillingCycle | undefined>();
    const [searchText, setSearchText] = useState("");
    const [debouncedSearch, setDebouncedSearch] = useState("");

    const [items, setItems] = useState<ApiSubscription[]>(allSubscriptions);
    const [isFiltering, setIsFiltering] = useState(false);
    const [isRefreshing, setIsRefreshing] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [expandedId, setExpandedId] = useState<string | null>(null);
    const [cancellingId, setCancellingId] = useState<string | null>(null);
    const [isAddModalVisible, setIsAddModalVisible] = useState(false);

    const requestIdRef = useRef(0);

    useEffect(() => {
        const timer = setTimeout(() => {
            setDebouncedSearch(searchText.trim());
        }, 300);
        return () => clearTimeout(timer);
    }, [searchText]);

    const hasActiveFilter = Boolean(statusFilter || billingFilter || debouncedSearch);

    const loadFiltered = useCallback(
        async (silent = false) => {
            const requestId = ++requestIdRef.current;

            if (!hasActiveFilter) {
                setItems(allSubscriptions);
                setError(null);
                setIsFiltering(false);
                if (!silent) {
                    setIsRefreshing(false);
                }
                return;
            }

            if (silent) {
                setIsRefreshing(true);
            } else {
                setIsFiltering(true);
            }
            setError(null);

            try {
                const data = await querySubscriptions({
                    status: statusFilter,
                    billing: billingFilter,
                    search: debouncedSearch || undefined,
                });
                if (requestIdRef.current !== requestId) return;
                setItems(data);
            } catch (err) {
                if (requestIdRef.current !== requestId) return;
                setError(
                    err instanceof ApiError
                        ? err.message
                        : "Unable to filter subscriptions right now."
                );
            } finally {
                if (requestIdRef.current === requestId) {
                    setIsFiltering(false);
                    setIsRefreshing(false);
                }
            }
        },
        [
            hasActiveFilter,
            allSubscriptions,
            querySubscriptions,
            statusFilter,
            billingFilter,
            debouncedSearch,
        ]
    );

    useEffect(() => {
        void loadFiltered();
    }, [loadFiltered]);

    const combinedError = error ?? providerError;
    const isListLoading = hasActiveFilter ? isFiltering : isProviderLoading;

    const handleRefresh = async () => {
        setIsRefreshing(true);
        try {
            await refreshAll({ silent: true });
            if (hasActiveFilter) {
                await loadFiltered(true);
            }
        } finally {
            setIsRefreshing(false);
        }
    };

    const performCancel = async (id: string) => {
        if (cancellingId) return;
        setError(null);
        setCancellingId(id);
        try {
            await cancelSubscription(id);
            if (hasActiveFilter) {
                await loadFiltered(true);
            }
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => { });
        } catch (err) {
            setError(
                err instanceof ApiError
                    ? err.message
                    : "Unable to cancel this subscription right now."
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => { });
        } finally {
            setCancellingId(null);
        }
    };

    const handleCancelPress = (id: string, name: string) => {
        const message = `Are you sure you want to cancel ${name}?`;
        if (Platform.OS === "web") {
            const confirmed =
                typeof window !== "undefined" && typeof window.confirm === "function"
                    ? window.confirm(message)
                    : false;
            if (confirmed) {
                void performCancel(id);
            }
            return;
        }

        Alert.alert("Cancel subscription", message, [
            { text: "Keep", style: "cancel" },
            {
                text: "Cancel plan",
                style: "destructive",
                onPress: () => {
                    void performCancel(id);
                },
            },
        ]);
    };

    return (
        <SafeAreaView className="flex-1 bg-background">
            <FlatList
                ListHeaderComponent={
                    <View className="mb-4 gap-4">
                        <View className="topbar">
                            <Pressable
                                onPress={() => router.push("/(tabs)")}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel="Back to Home"
                                className="insights-circle-btn"
                            >
                                <Ionicons name="chevron-back" size={20} color={colors.primary} />
                            </Pressable>
                            <View>
                                <Text className="topbar-title">
                                    Subscriptions
                                </Text>
                                <Text className="settings-subtitle">
                                    {items.length}{" "}
                                    {items.length === 1 ? "subscription" : "subscriptions"}
                                </Text>
                            </View>

                            <Pressable
                                onPress={() => setIsAddModalVisible(true)}
                                hitSlop={8}
                                accessibilityRole="button"
                                accessibilityLabel="Add subscription"
                            >
                                <Image source={icons.add} className="home-add-icon" />
                            </Pressable>
                        </View>

                        <View className="auth-input-wrap">
                            <Ionicons
                                name="search-outline"
                                size={18}
                                color={colors.mutedForeground}
                            />
                            <TextInput
                                value={searchText}
                                onChangeText={setSearchText}
                                placeholder="Search by name, category, plan, card..."
                                placeholderTextColor={colors.mutedForeground}
                                selectionColor={colors.accent}
                                className="auth-input ml-2.5"
                                returnKeyType="search"
                            />
                            {searchText ? (
                                <Pressable
                                    onPress={() => setSearchText("")}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Clear search"
                                >
                                    <Ionicons
                                        name="close-circle"
                                        size={18}
                                        color={colors.mutedForeground}
                                    />
                                </Pressable>
                            ) : null}
                        </View>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerClassName="gap-2"
                        >
                            {STATUS_FILTERS.map((option) => {
                                const active = statusFilter === option.value;
                                return (
                                    <Pressable
                                        key={option.label}
                                        onPress={() => setStatusFilter(option.value)}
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
                                            {option.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        <ScrollView
                            horizontal
                            showsHorizontalScrollIndicator={false}
                            contentContainerClassName="gap-2"
                        >
                            {BILLING_FILTERS.map((option) => {
                                const active = billingFilter === option.value;
                                return (
                                    <Pressable
                                        key={option.label}
                                        onPress={() => setBillingFilter(option.value)}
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
                                            {option.label}
                                        </Text>
                                    </Pressable>
                                );
                            })}
                        </ScrollView>

                        {combinedError ? (
                            <View className="gap-2">
                                <AuthBanner variant="error" message={combinedError} />
                                <Pressable
                                    onPress={() => void handleRefresh()}
                                    className="auth-secondary-button"
                                >
                                    <Text className="auth-secondary-button-text">
                                        Retry connection
                                    </Text>
                                </Pressable>
                            </View>
                        ) : null}
                    </View>
                }
                data={items}
                keyExtractor={(item) => item.id}
                renderItem={({ item }) => (
                    <SubscriptionCard
                        icon={resolveSubscriptionIcon(item.icon)}
                        name={item.name}
                        plan={item.plan ?? undefined}
                        category={item.category ?? undefined}
                        paymentMethod={item.paymentMethod ?? undefined}
                        status={item.status}
                        startDate={item.startDate}
                        price={item.price}
                        currency={item.currency}
                        billing={item.billing}
                        renewalDate={item.renewalDate}
                        color={item.color ?? undefined}
                        expanded={expandedId === item.id}
                        isCancelling={cancellingId === item.id}
                        onPress={() =>
                            setExpandedId((current) => (current === item.id ? null : item.id))
                        }
                        onDetailsPress={() =>
                            router.push({
                                pathname: "/subscriptions/[id]",
                                params: { id: item.id },
                            })
                        }
                        onCancelPress={() => handleCancelPress(item.id, item.name)}
                    />
                )}
                extraData={`${expandedId ?? ""}-${cancellingId ?? ""}`}
                ItemSeparatorComponent={() => <View className="h-4" />}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void handleRefresh()}
                        tintColor={colors.accent}
                        colors={[colors.accent]}
                    />
                }
                ListEmptyComponent={
                    isListLoading ? (
                        <View className="items-center py-10">
                            <ActivityIndicator size="small" color={colors.accent} />
                        </View>
                    ) : combinedError ? undefined : (
                        <View className="items-center rounded-3xl border border-border bg-card p-6">
                            <Text className="text-base font-sans-bold text-primary">
                                {hasActiveFilter
                                    ? "No matching subscriptions"
                                    : "No subscriptions yet"}
                            </Text>
                            <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                {hasActiveFilter
                                    ? "Try clearing your filters or searching another keyword."
                                    : "Add your first subscription to start tracking renewals."}
                            </Text>
                            {hasActiveFilter ? (
                                <Pressable
                                    onPress={() => {
                                        setStatusFilter(undefined);
                                        setBillingFilter(undefined);
                                        setSearchText("");
                                    }}
                                    className="auth-secondary-button mt-4 w-full"
                                >
                                    <Text className="auth-secondary-button-text">
                                        Reset filters
                                    </Text>
                                </Pressable>
                            ) : (
                                <Pressable
                                    onPress={() => setIsAddModalVisible(true)}
                                    className="auth-button mt-4 w-full"
                                >
                                    <Text className="auth-button-text">Add subscription</Text>
                                </Pressable>
                            )}
                        </View>
                    )
                }
                contentContainerClassName="px-5 pt-5 pb-30"
            />

            <SubscriptionFormModal
                visible={isAddModalVisible}
                onClose={() => setIsAddModalVisible(false)}
                onSubmit={async (payload) => {
                    await createSubscription(payload as SubscriptionCreatePayload);
                    if (hasActiveFilter) {
                        await loadFiltered(true);
                    }
                }}
            />
        </SafeAreaView>
    );
}
