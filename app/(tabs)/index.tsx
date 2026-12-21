import { AuthBanner } from "@/components/auth/AuthBanner";
import ListHeading from "@/components/ListHeading";
import {
    AnimatedPressable,
    MotionFadeIn,
    SkeletonBlock,
} from "@/components/motion/MotionPrimitives";
import SubscriptionCard from "@/components/SubscriptionCard";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import UpComingSubscriptionCard from "@/components/UpComingSubscriptionCard";
import { HOME_USER } from "@/constants/data";
import images from "@/constants/image";
import { colors, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { ApiError, type SubscriptionCreatePayload } from "@/lib/api";
import { formatLocalizedDate } from "@/lib/i18n";
import { formatCurrency, resolveSubscriptionIcon } from "@/lib/utils";
import { useUser } from "@clerk/expo";
import { Ionicons } from "@expo/vector-icons";
import dayjs from "dayjs";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useState } from "react";
import {
    Alert,
    FlatList,
    Image,
    Platform,
    RefreshControl,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

function getGreetingKey(): "morning" | "afternoon" | "evening" {
    const hour = dayjs().hour();
    if (hour < 12) return "morning";
    if (hour < 18) return "afternoon";
    return "evening";
}

export default function HomeScreen() {
    const router = useRouter();
    const { user } = useUser();
    const { language, t } = useLanguage();
    const {
        subscriptions,
        upcoming,
        summary,
        isLoading,
        isRefreshing,
        error,
        refreshAll,
        createSubscription,
        cancelSubscription,
    } = useSubscriptions();

    const [expandedSubscriptionId, setExpandedSubscriptionId] = useState<string | null>(null);
    const [cancellingId, setCancellingId] = useState<string | null>(null);
    const [actionError, setActionError] = useState<string | null>(null);
    const [isAddModalVisible, setIsAddModalVisible] = useState(false);

    const displayName =
        user?.fullName?.trim() ||
        user?.firstName?.trim() ||
        user?.primaryEmailAddress?.emailAddress?.split("@")[0] ||
        HOME_USER.name;
    const avatarSource =
        user?.hasImage && user.imageUrl ? { uri: user.imageUrl } : images.avatar;

    const performCancel = async (id: string) => {
        if (cancellingId) return;
        setActionError(null);
        setCancellingId(id);
        try {
            await cancelSubscription(id);
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
        } catch (err) {
            setActionError(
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

    const monthlySpend = summary?.totalMonthlySpend ?? 0;
    const yearlySpend = summary?.totalYearlySpend ?? 0;
    const currency = summary?.currency ?? "đ";
    const nextRenewalLabel = summary?.nextRenewalDate
        ? formatLocalizedDate(summary.nextRenewalDate, language, "MMM D", "DD/MM")
        : t.home.noDate;

    return (
        <SafeAreaView className="flex-1 bg-background">
            <FlatList
                ListHeaderComponent={
                    <>
                        <MotionFadeIn delay={0} distance={10}>
                            <View className="home-header">
                                <View className="home-user">
                                    <View className="home-avatar-ring">
                                        <Image source={avatarSource} className="home-avatar" />
                                    </View>
                                    <View className="ml-3 min-w-0 flex-1">
                                        <Text className="home-greeting">
                                            {t.greeting[getGreetingKey()]}
                                        </Text>
                                        <Text className="home-user-name" numberOfLines={1}>
                                            {displayName}
                                        </Text>
                                    </View>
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
                                    <Ionicons name="add" size={24} color={colors.background} />
                                </AnimatedPressable>
                            </View>
                        </MotionFadeIn>

                        {error || actionError ? (
                            <View className="my-2 gap-2">
                                <AuthBanner
                                    variant="error"
                                    message={actionError ?? error ?? t.common.unableToLoadData}
                                />
                                {error ? (
                                    <AnimatedPressable
                                        onPress={() => void refreshAll()}
                                        haptic="light"
                                        className="auth-secondary-button"
                                    >
                                        <Text className="auth-secondary-button-text">
                                            {t.common.retryConnection}
                                        </Text>
                                    </AnimatedPressable>
                                ) : null}
                            </View>
                        ) : null}

                        {/* Hero Monthly Spend Card */}
                        <MotionFadeIn delay={55}>
                            <View className="home-balance-card" style={shadows.accent}>
                                {/* Ambient layered glow circles */}
                                <View
                                    pointerEvents="none"
                                    style={{
                                        position: "absolute",
                                        top: -42,
                                        right: -28,
                                        width: 148,
                                        height: 148,
                                        borderRadius: 999,
                                        backgroundColor: "rgba(255, 255, 255, 0.14)",
                                    }}
                                />
                                <View
                                    pointerEvents="none"
                                    style={{
                                        position: "absolute",
                                        bottom: -56,
                                        left: -24,
                                        width: 132,
                                        height: 132,
                                        borderRadius: 999,
                                        backgroundColor: "rgba(8, 17, 38, 0.08)",
                                    }}
                                />

                                <View className="flex-row items-center justify-between">
                                    <Text className="home-balance-label">
                                        {t.home.monthlySpend}
                                    </Text>
                                    <View className="home-balance-pill">
                                        <View className="size-1.5 rounded-full bg-white" />
                                        <Text className="home-balance-pill-text">
                                            {isLoading && !summary
                                                ? t.home.syncing
                                                : `${summary?.activeCount ?? 0} ${t.home.activeLabel}`}
                                        </Text>
                                    </View>
                                </View>

                                <View className="home-balance-row">
                                    <View className="min-w-0 flex-1">
                                        <Text className="home-balance-amount" numberOfLines={1}>
                                            {formatCurrency(monthlySpend, currency)}
                                        </Text>
                                    </View>

                                    <View className="flex-row items-center gap-1 rounded-full bg-primary/20 px-3 py-1.5">
                                        <Ionicons
                                            name="calendar-outline"
                                            size={13}
                                            color="#ffffff"
                                        />
                                        <Text className="home-balance-date">
                                            {nextRenewalLabel}
                                        </Text>
                                    </View>
                                </View>
                            </View>
                        </MotionFadeIn>

                        {/* Bento KPI Strip */}
                        <MotionFadeIn delay={110}>
                            <View className="home-bento-row">
                                <AnimatedPressable
                                    onPress={() => router.push("/(tabs)/insights")}
                                    haptic="selection"
                                    scaleTo={0.97}
                                    containerStyle={{ flex: 1 }}
                                    className="home-bento-card"
                                    style={shadows.card}
                                    accessibilityRole="button"
                                    accessibilityLabel="View yearly spend projection in Insights"
                                >
                                    <View className="flex-row items-center justify-between">
                                        <Text className="home-bento-label">
                                            {t.home.yearlyEst}
                                        </Text>
                                        <Ionicons
                                            name="trending-up-outline"
                                            size={16}
                                            color={colors.accent}
                                        />
                                    </View>
                                    <Text className="home-bento-value" numberOfLines={1}>
                                        {formatCurrency(yearlySpend, currency)}
                                    </Text>
                                    <Text className="home-bento-sub" numberOfLines={1}>
                                        {t.home.acrossPlans(summary?.totalCount ?? 0)}
                                    </Text>
                                </AnimatedPressable>

                                <AnimatedPressable
                                    onPress={() => router.push("/(tabs)/subscriptions")}
                                    haptic="selection"
                                    scaleTo={0.97}
                                    containerStyle={{ flex: 1 }}
                                    className="home-bento-card"
                                    style={shadows.card}
                                    accessibilityRole="button"
                                    accessibilityLabel={t.home.dueIn30d}
                                >
                                    <View className="flex-row items-center justify-between">
                                        <Text className="home-bento-label">
                                            {t.home.dueIn30d}
                                        </Text>
                                        <Ionicons
                                            name="notifications-outline"
                                            size={16}
                                            color={colors.primary}
                                        />
                                    </View>
                                    <Text className="home-bento-value" numberOfLines={1}>
                                        {t.home.billsCount(upcoming.length)}
                                    </Text>
                                    <Text className="home-bento-sub" numberOfLines={1}>
                                        {upcoming[0]
                                            ? t.home.nextService(upcoming[0].name)
                                            : t.home.allCaughtUp}
                                    </Text>
                                </AnimatedPressable>
                            </View>
                        </MotionFadeIn>

                        {/* Upcoming Renewals */}
                        <View className="mb-2">
                            <ListHeading
                                title={t.home.upcoming}
                                onActionPress={() => router.push("/(tabs)/subscriptions")}
                            />

                            {isLoading && upcoming.length === 0 ? (
                                <View className="flex-row gap-3.5 py-1">
                                    <SkeletonBlock width={176} height={128} borderRadius={24} />
                                    <SkeletonBlock width={176} height={128} borderRadius={24} />
                                </View>
                            ) : (
                                <FlatList
                                    data={upcoming}
                                    renderItem={({ item, index }) => (
                                        <MotionFadeIn index={index} distance={10}>
                                            <UpComingSubscriptionCard
                                                id={item.id}
                                                icon={resolveSubscriptionIcon(item.icon)}
                                                name={item.name}
                                                price={item.price}
                                                currency={item.currency}
                                                daysLeft={item.daysLeft}
                                                onPress={() =>
                                                    router.push({
                                                        pathname: "/subscriptions/[id]",
                                                        params: { id: item.id },
                                                    })
                                                }
                                            />
                                        </MotionFadeIn>
                                    )}
                                    keyExtractor={(item) => item.id}
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
                                    contentContainerClassName="py-1"
                                    ListEmptyComponent={
                                        <Text className="home-empty-state">
                                            {t.home.noUpcoming}
                                        </Text>
                                    }
                                />
                            )}
                        </View>

                        <ListHeading
                            title={t.home.allSubscriptions}
                            onActionPress={() => router.push("/(tabs)/subscriptions")}
                        />
                    </>
                }
                data={subscriptions}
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
                            expanded={expandedSubscriptionId === item.id}
                            isCancelling={cancellingId === item.id}
                            onPress={() =>
                                setExpandedSubscriptionId((currentId) =>
                                    currentId === item.id ? null : item.id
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
                extraData={`${expandedSubscriptionId ?? ""}-${cancellingId ?? ""}`}
                ItemSeparatorComponent={() => <View className="h-3.5" />}
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void refreshAll({ silent: true })}
                        tintColor={colors.accent}
                        colors={[colors.accent]}
                    />
                }
                ListEmptyComponent={
                    isLoading ? (
                        <View className="gap-3.5 py-2">
                            <SkeletonBlock height={84} borderRadius={24} />
                            <SkeletonBlock height={84} borderRadius={24} />
                            <SkeletonBlock height={84} borderRadius={24} />
                        </View>
                    ) : (
                        <MotionFadeIn delay={60}>
                            <View
                                className="items-center rounded-3xl border border-border bg-card p-6"
                                style={shadows.card}
                            >
                                <View className="mb-3 size-12 items-center justify-center rounded-2xl bg-accent/15">
                                    <Ionicons
                                        name="sparkles-outline"
                                        size={22}
                                        color={colors.accent}
                                    />
                                </View>
                                <Text className="text-base font-sans-bold text-primary">
                                    {t.home.noSubscriptionsTitle}
                                </Text>
                                <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                    {t.home.noSubscriptionsDesc}
                                </Text>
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
                }}
            />
        </SafeAreaView>
    );
}
