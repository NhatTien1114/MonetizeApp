import { AuthBanner } from "@/components/auth/AuthBanner";
import ListHeading from "@/components/ListHeading";
import SubscriptionCard from "@/components/SubscriptionCard";
import { SubscriptionFormModal } from "@/components/SubscriptionFormModal";
import UpComingSubscriptionCard from "@/components/UpComingSubscriptionCard";
import { HOME_USER } from "@/constants/data";
import { icons } from "@/constants/icons";
import images from "@/constants/image";
import { colors } from "@/constants/theme";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { ApiError, type SubscriptionCreatePayload } from "@/lib/api";
import { formatCurrency, resolveSubscriptionIcon } from "@/lib/utils";
import { useUser } from "@clerk/expo";
import dayjs from "dayjs";
import * as Haptics from "expo-haptics";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useState } from "react";
import {
    ActivityIndicator,
    Alert,
    FlatList,
    Image,
    Platform,
    Pressable,
    RefreshControl,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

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
    const currency = summary?.currency ?? "đ";
    const nextRenewalLabel = summary?.nextRenewalDate
        ? dayjs(summary.nextRenewalDate).format("MM/DD")
        : "--/--";

    return (
        <SafeAreaView className="flex-1 bg-background">
            <FlatList
                ListHeaderComponent={
                    <>
                        <View className="home-header">
                            <View className="home-user">
                                <Image source={avatarSource} className="home-avatar" />
                                <Text className="home-user-name" numberOfLines={1}>
                                    {displayName}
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

                        {error || actionError ? (
                            <View className="my-2 gap-2">
                                <AuthBanner
                                    variant="error"
                                    message={actionError ?? error ?? "Unable to load data."}
                                />
                                {error ? (
                                    <Pressable
                                        onPress={() => void refreshAll()}
                                        className="auth-secondary-button"
                                    >
                                        <Text className="auth-secondary-button-text">
                                            Retry connection
                                        </Text>
                                    </Pressable>
                                ) : null}
                            </View>
                        ) : null}

                        <View className="home-balance-card">
                            <View className="flex-row items-center justify-between">
                                <Text className="home-balance-label">Monthly Spend</Text>
                                <Text className="text-sm font-sans-semibold text-white/85">
                                    {isLoading && !summary
                                        ? "Loading..."
                                        : `${summary?.activeCount ?? 0} active`}
                                </Text>
                            </View>

                            <View className="home-balance-row">
                                <Text className="home-balance-amount" numberOfLines={1}>
                                    {formatCurrency(monthlySpend, currency)}
                                </Text>
                                <Text className="home-balance-date">{nextRenewalLabel}</Text>
                            </View>
                        </View>

                        <View className="mb-5">
                            <ListHeading
                                title="Upcoming"
                                onActionPress={() => router.push("/(tabs)/subscriptions")}
                            />

                            {isLoading && upcoming.length === 0 ? (
                                <View className="py-6">
                                    <ActivityIndicator size="small" color={colors.accent} />
                                </View>
                            ) : (
                                <FlatList
                                    data={upcoming}
                                    renderItem={({ item }) => (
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
                                    )}
                                    keyExtractor={(item) => item.id}
                                    horizontal
                                    showsHorizontalScrollIndicator={false}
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
                )}
                extraData={`${expandedSubscriptionId ?? ""}-${cancellingId ?? ""}`}
                ItemSeparatorComponent={() => <View className="h-4" />}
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
                        <View className="items-center py-10">
                            <ActivityIndicator size="small" color={colors.accent} />
                            <Text className="mt-2 text-sm font-sans-medium text-muted-foreground">
                                Loading subscriptions...
                            </Text>
                        </View>
                    ) : (
                        <View className="rounded-3xl border border-border bg-card p-6 items-center">
                            <Text className="text-base font-sans-bold text-primary">
                                No subscriptions yet
                            </Text>
                            <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                Tap the + button above to add your first recurring bill.
                            </Text>
                            <Pressable
                                onPress={() => setIsAddModalVisible(true)}
                                className="auth-button mt-4 w-full"
                            >
                                <Text className="auth-button-text">Add subscription</Text>
                            </Pressable>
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
                }}
            />
        </SafeAreaView>
    );
}
