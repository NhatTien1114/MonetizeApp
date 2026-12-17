import { AuthBanner } from "@/components/auth/AuthBanner";
import { colors } from "@/constants/theme";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { formatCurrency, formatSubscriptionDateTime } from "@/lib/utils";
import { styled } from "nativewind";
import {
    ActivityIndicator,
    Pressable,
    RefreshControl,
    ScrollView,
    Text,
    View,
} from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

export default function InsightsScreen() {
    const { summary, upcoming, isLoading, isRefreshing, error, refreshAll } =
        useSubscriptions();

    const currency = summary?.currency ?? "đ";

    return (
        <SafeAreaView className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 pb-30 pt-5"
                showsVerticalScrollIndicator={false}
                refreshControl={
                    <RefreshControl
                        refreshing={isRefreshing}
                        onRefresh={() => void refreshAll({ silent: true })}
                        tintColor={colors.accent}
                        colors={[colors.accent]}
                    />
                }
            >
                <View className="settings-header">
                    <Text className="settings-title">Insights</Text>
                    <Text className="settings-subtitle">
                        Recurring spending breakdown across all active plans
                    </Text>
                </View>

                {error ? (
                    <View className="mb-4 gap-2">
                        <AuthBanner variant="error" message={error} />
                        <Pressable
                            onPress={() => void refreshAll()}
                            className="auth-secondary-button"
                        >
                            <Text className="auth-secondary-button-text">Retry connection</Text>
                        </Pressable>
                    </View>
                ) : null}

                {isLoading && !summary ? (
                    <View className="items-center py-12">
                        <ActivityIndicator size="small" color={colors.accent} />
                        <Text className="mt-2 text-sm font-sans-medium text-muted-foreground">
                            Calculating spending insights...
                        </Text>
                    </View>
                ) : (
                    <View className="gap-5">
                        <View className="home-balance-card my-0">
                            <View className="flex-row items-center justify-between">
                                <Text className="home-balance-label">Projected Yearly</Text>
                                <Text className="text-sm font-sans-semibold text-white/85">
                                    {summary?.totalCount ?? 0} total plans
                                </Text>
                            </View>

                            <View>
                                <Text className="home-balance-amount" numberOfLines={1}>
                                    {formatCurrency(summary?.totalYearlySpend ?? 0, currency)}
                                </Text>
                                <Text className="mt-2 text-sm font-sans-semibold text-white/90">
                                    Monthly average:{" "}
                                    {formatCurrency(summary?.totalMonthlySpend ?? 0, currency)}
                                </Text>
                            </View>
                        </View>

                        <View className="flex-row gap-3">
                            <View className="flex-1 rounded-3xl border border-border bg-card p-4">
                                <Text className="text-xs font-sans-semibold uppercase tracking-[0.8px] text-muted-foreground">
                                    Active
                                </Text>
                                <Text className="mt-1 text-2xl font-sans-extrabold text-primary">
                                    {summary?.activeCount ?? 0}
                                </Text>
                            </View>

                            <View className="flex-1 rounded-3xl border border-border bg-card p-4">
                                <Text className="text-xs font-sans-semibold uppercase tracking-[0.8px] text-muted-foreground">
                                    Paused
                                </Text>
                                <Text className="mt-1 text-2xl font-sans-extrabold text-primary">
                                    {summary?.pausedCount ?? 0}
                                </Text>
                            </View>

                            <View className="flex-1 rounded-3xl border border-border bg-card p-4">
                                <Text className="text-xs font-sans-semibold uppercase tracking-[0.8px] text-muted-foreground">
                                    Cancelled
                                </Text>
                                <Text className="mt-1 text-2xl font-sans-extrabold text-primary">
                                    {summary?.cancelledCount ?? 0}
                                </Text>
                            </View>
                        </View>

                        <View className="rounded-3xl border border-border bg-card p-5">
                            <View className="flex-row items-center justify-between">
                                <Text className="text-base font-sans-bold text-primary">
                                    Next renewal
                                </Text>
                                <Text className="text-sm font-sans-semibold text-accent">
                                    {upcoming.length} due in 30 days
                                </Text>
                            </View>
                            <Text className="mt-1.5 text-sm font-sans-medium text-muted-foreground">
                                {summary?.nextRenewalDate
                                    ? `Closest active renewal is scheduled for ${formatSubscriptionDateTime(summary.nextRenewalDate)}.`
                                    : "No active upcoming renewals scheduled."}
                            </Text>
                        </View>

                        <View className="rounded-3xl border border-border bg-card p-5">
                            <Text className="text-lg font-sans-bold text-primary">
                                Spending by category
                            </Text>
                            <Text className="mt-0.5 text-xs font-sans-medium text-muted-foreground">
                                Normalized monthly spend across active subscriptions
                            </Text>

                            {!summary || summary.categoryBreakdown.length === 0 ? (
                                <Text className="mt-4 text-sm font-sans-medium text-muted-foreground">
                                    Add active subscriptions to see your category breakdown.
                                </Text>
                            ) : (
                                <View className="mt-4 gap-4">
                                    {summary.categoryBreakdown.map((item) => {
                                        const clampedPct = Math.max(
                                            4,
                                            Math.min(100, Number(item.percentage) || 0)
                                        );
                                        return (
                                            <View key={item.category} className="gap-1.5">
                                                <View className="flex-row items-center justify-between gap-2">
                                                    <Text
                                                        className="flex-1 text-sm font-sans-bold text-primary"
                                                        numberOfLines={1}
                                                    >
                                                        {item.category} ({item.count})
                                                    </Text>
                                                    <Text className="text-sm font-sans-semibold text-primary">
                                                        {formatCurrency(item.monthlySpend, currency)}
                                                    </Text>
                                                </View>
                                                <View className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                    <View
                                                        className="h-full rounded-full bg-accent"
                                                        style={{ width: `${clampedPct}%` }}
                                                    />
                                                </View>
                                                <Text className="text-xs font-sans-medium text-muted-foreground">
                                                    {Number(item.percentage).toFixed(1)}% of monthly
                                                    spend
                                                </Text>
                                            </View>
                                        );
                                    })}
                                </View>
                            )}
                        </View>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
