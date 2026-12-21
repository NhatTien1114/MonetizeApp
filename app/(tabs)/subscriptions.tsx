import { AuthBanner } from "@/components/auth/AuthBanner";
import {
    AnimatedPressable,
    MotionFadeIn,
    SkeletonBlock,
} from "@/components/motion/MotionPrimitives";
import SubscriptionCard from "@/components/SubscriptionCard";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import { colors, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import {
    ApiError,
    type ApiSubscription,
    type BillingCycle,
    type SubscriptionCreatePayload,
    type SubscriptionStatus,
} from "@/lib/api";
import { translateBilling, translateStatus } from "@/lib/i18n";
import { resolveSubscriptionIcon } from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useCallback, useEffect, useRef, useState } from "react";
import {
    Alert,
    FlatList,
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
    const { language, t } = useLanguage();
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
    const [searchFocused, setSearchFocused] = useState(false);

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
                    err instanceof ApiError ? err.message : t.subscriptions.unableToFilter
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
            t.subscriptions.unableToFilter,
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
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } catch (err) {
            setError(
                err instanceof ApiError ? err.message : t.home.unableToCancel
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
        } finally {
            setCancellingId(null);
        }
    };

    const handleCancelPress = (id: string, name: string) => {
        const message = t.home.cancelPlanMessage(name);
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

        Alert.alert(t.home.cancelPlanTitle, message, [
            { text: t.home.keep, style: "cancel" },
            {
                text: t.home.cancelPlan,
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
                    <View className="mb-4 gap-3.5">
                        <MotionFadeIn delay={0} distance={10}>
                            <View className="topbar">
                                <AnimatedPressable
                                    onPress={() => router.push("/(tabs)")}
                                    haptic="selection"
                                    scaleTo={0.92}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel="Back to Home"
                                    className="insights-circle-btn"
                                >
                                    <Ionicons
                                        name="chevron-back"
                                        size={20}
                                        color={colors.primary}
                                    />
                                </AnimatedPressable>

                                <View className="items-center">
                                    <Text className="insights-topbar-title">
                                        {t.subscriptions.title}
                                    </Text>
                                    <Text className="text-xs font-sans-semibold text-muted-foreground">
                                        {t.subscriptions.plansTracked(items.length)}
                                    </Text>
                                </View>

                                <AnimatedPressable
                                    onPress={() => setIsAddModalVisible(true)}
                                    haptic="light"
                                    scaleTo={0.92}
                                    hitSlop={8}
                                    accessibilityRole="button"
                                    accessibilityLabel={t.home.addSubscription}
                                    className="home-add-btn"
                                    style={shadows.card}
                                >
                                    <Ionicons name="add" size={22} color={colors.background} />
                                </AnimatedPressable>
                            </View>
                        </MotionFadeIn>

                        <View
                            className={clsx(
                                "auth-input-wrap bg-card",
                                searchFocused && "auth-input-wrap-focused"
                            )}
                            style={shadows.card}
                        >
                            <Ionicons
                                name="search-outline"
                                size={18}
                                color={searchFocused ? colors.accent : colors.mutedForeground}
                            />
                            <TextInput
                                value={searchText}
                                onChangeText={setSearchText}
                                onFocus={() => setSearchFocused(true)}
                                onBlur={() => setSearchFocused(false)}
                                placeholder={t.subscriptions.searchPlaceholder}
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
                                const label = option.value
                                    ? translateStatus(option.value, language)
                                    : t.subscriptions.all;
                                return (
                                    <AnimatedPressable
                                        key={option.label}
                                        onPress={() => setStatusFilter(option.value)}
                                        haptic="selection"
                                        scaleTo={0.95}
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
                                            {label}
                                        </Text>
                                    </AnimatedPressable>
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
                                const label = option.value
                                    ? translateBilling(option.value, language)
                                    : t.subscriptions.allCycles;
                                return (
                                    <AnimatedPressable
                                        key={option.label}
                                        onPress={() => setBillingFilter(option.value)}
                                        haptic="selection"
                                        scaleTo={0.95}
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
                                            {label}
                                        </Text>
                                    </AnimatedPressable>
                                );
                            })}
                        </ScrollView>

                        {combinedError ? (
                            <View className="gap-2">
                                <AuthBanner variant="error" message={combinedError} />
                                <AnimatedPressable
                                    onPress={() => void handleRefresh()}
                                    haptic="light"
                                    className="auth-secondary-button"
                                >
                                    <Text className="auth-secondary-button-text">
                                        {t.common.retryConnection}
                                    </Text>
                                </AnimatedPressable>
                            </View>
                        ) : null}
                    </View>
                }
                data={items}
                keyExtractor={(item) => item.id}
                renderItem={({ item, index }) => (
                    <MotionFadeIn index={index}>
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
                                setExpandedId((current) =>
                                    current === item.id ? null : item.id
                                )
                            }
                            onDetailsPress={() =>
                                router.push({
                                    pathname: "/subscriptions/[id]",
                                    params: { id: item.id },
                                })
                            }
                            onCancelPress={() => handleCancelPress(item.id, item.name)}
                        />
                    </MotionFadeIn>
                )}
                extraData={`${expandedId ?? ""}-${cancellingId ?? ""}`}
                ItemSeparatorComponent={() => <View className="h-3.5" />}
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
                        <View className="gap-3.5 py-2">
                            <SkeletonBlock height={84} borderRadius={24} />
                            <SkeletonBlock height={84} borderRadius={24} />
                            <SkeletonBlock height={84} borderRadius={24} />
                        </View>
                    ) : combinedError ? undefined : (
                        <MotionFadeIn delay={50}>
                            <View
                                className="items-center rounded-3xl border border-border bg-card p-6"
                                style={shadows.card}
                            >
                                <View className="mb-3 size-12 items-center justify-center rounded-2xl bg-muted">
                                    <Ionicons
                                        name={
                                            hasActiveFilter
                                                ? "search-outline"
                                                : "layers-outline"
                                        }
                                        size={22}
                                        color={colors.primary}
                                    />
                                </View>
                                <Text className="text-base font-sans-bold text-primary">
                                    {hasActiveFilter
                                        ? t.subscriptions.noMatchTitle
                                        : t.home.noSubscriptionsTitle}
                                </Text>
                                <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                    {hasActiveFilter
                                        ? t.subscriptions.noMatchDesc
                                        : t.subscriptions.emptyDesc}
                                </Text>
                                {hasActiveFilter ? (
                                    <AnimatedPressable
                                        onPress={() => {
                                            setStatusFilter(undefined);
                                            setBillingFilter(undefined);
                                            setSearchText("");
                                        }}
                                        haptic="selection"
                                        containerStyle={{ width: "100%" }}
                                        className="auth-secondary-button mt-4 w-full"
                                    >
                                        <Text className="auth-secondary-button-text">
                                            {t.subscriptions.resetFilters}
                                        </Text>
                                    </AnimatedPressable>
                                ) : (
                                    <AnimatedPressable
                                        onPress={() => setIsAddModalVisible(true)}
                                        haptic="light"
                                        containerStyle={{ width: "100%" }}
                                        className="auth-button mt-4 w-full"
                                        style={shadows.accent}
                                    >
                                        <Text className="auth-button-text">
                                            {t.home.addSubscription}
                                        </Text>
                                    </AnimatedPressable>
                                )}
                            </View>
                        </MotionFadeIn>
                    )
                }
                contentContainerClassName="px-5 pt-4 pb-30"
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
