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
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { ApiError, type SubscriptionCreatePayload } from "@/lib/api";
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

function getTimeGreeting(): string {
    const hour = dayjs().hour();
    if (hour < 12) return "Good morning";
    if (hour < 18) return "Good afternoon";
    return "Good evening";
}

export default function HomeScreen() {
    const router = useRouter();
    const { user } = useUser();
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
                err instanceof ApiError
                    ? err.message
                    : "Unable to cancel this subscription right now."
            );
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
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

    const monthlySpend = summary?.totalMonthlySpend ?? 0;
    const yearlySpend = summary?.totalYearlySpend ?? 0;
    const currency = summary?.currency ?? "đ";
    const nextRenewalLabel = summary?.nextRenewalDate
        ? dayjs(summary.nextRenewalDate).format("MMM D")
        : "No date";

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
                                        <Text className="home-greeting">{getTimeGreeting()}</Text>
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
                                    accessibilityLabel="Add subscription"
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
                                    message={actionError ?? error ?? "Unable to load data."}
                                />
                                {error ? (
                                    <AnimatedPressable
                                        onPress={() => void refreshAll()}
                                        haptic="light"
                                        className="auth-secondary-button"
                                    >
                                        <Text className="auth-secondary-button-text">
                                            Retry connection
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
                                    <Text className="home-balance-label">Monthly Spend</Text>
                                    <View className="home-balance-pill">
                                        <View className="size-1.5 rounded-full bg-white" />
                                        <Text className="home-balance-pill-text">
                                            {isLoading && !summary
                                                ? "Syncing"
                                                : `${summary?.activeCount ?? 0} active`}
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
                                        <Text className="home-bento-label">Yearly est.</Text>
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
                                        Across {summary?.totalCount ?? 0} plans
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
                                    accessibilityLabel="View upcoming renewals"
                                >
                                    <View className="flex-row items-center justify-between">
                                        <Text className="home-bento-label">Due in 30d</Text>
                                        <Ionicons
                                            name="notifications-outline"
                                            size={16}
                                            color={colors.primary}
                                        />
                                    </View>
                                    <Text className="home-bento-value" numberOfLines={1}>
                                        {upcoming.length}{" "}
                                        {upcoming.length === 1 ? "bill" : "bills"}
                                    </Text>
                                    <Text className="home-bento-sub" numberOfLines={1}>
                                        {upcoming[0]
                                            ? `Next: ${upcoming[0].name}`
                                            : "All caught up"}
                                    </Text>
                                </AnimatedPressable>
                            </View>
                        </MotionFadeIn>

                        {/* Upcoming Renewals */}
                        <View className="mb-2">
                            <ListHeading
                                title="Upcoming"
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
                                            No upcoming renewals in the next 30 days.
                                        </Text>
                                    }
                                />
                            )}
                        </View>

                        <ListHeading
                            title="All Subscriptions"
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
                                    No subscriptions yet
                                </Text>
                                <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                    Tap the + button above to add your first recurring bill.
                                </Text>
                                <AnimatedPressable
                                    onPress={() => setIsAddModalVisible(true)}
                                    haptic="light"
                                    containerStyle={{ width: "100%" }}
                                    className="auth-button mt-4 w-full"
                                    style={shadows.accent}
                                >
                                    <Text className="auth-button-text">Add subscription</Text>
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
