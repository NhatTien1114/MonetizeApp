import { AuthBanner } from "@/components/auth/AuthBanner";
import { InsightsBarChart, type WeekdaySpendPoint } from "@/components/InsightsBarChart";
import ListHeading from "@/components/ListHeading";
import {
    AnimatedPressable,
    MotionFadeIn,
    SkeletonBlock,
} from "@/components/motion/MotionPrimitives";
import { colors, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import { useSubscriptions } from "@/contexts/SubscriptionsContext";
import { translateBillingCadence } from "@/lib/i18n";
import { formatCurrency, resolveSubscriptionIcon } from "@/lib/utils";
import { Ionicons } from "@expo/vector-icons";
import { clsx } from "clsx";
import dayjs from "dayjs";
import { useRouter } from "expo-router";
import { styled } from "nativewind";
import { useMemo, useState } from "react";
import { Image, RefreshControl, ScrollView, Text, View } from "react-native";
import { SafeAreaView as NativeSafeAreaView } from "react-native-safe-area-context";

const SafeAreaView = styled(NativeSafeAreaView);

const WEEKDAYS: {
    dayIndex: number;
    key: "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun";
}[] = [
    { dayIndex: 1, key: "mon" },
    { dayIndex: 2, key: "tue" },
    { dayIndex: 3, key: "wed" },
    { dayIndex: 4, key: "thu" },
    { dayIndex: 5, key: "fri" },
    { dayIndex: 6, key: "sat" },
    { dayIndex: 0, key: "sun" },
];

const HISTORY_FALLBACK_COLORS = ["#f5c542", "#8fd1bd", "#e8def8", "#b8d4e3"] as const;

export default function InsightsScreen() {
    const router = useRouter();
    const { language, t } = useLanguage();
    const { subscriptions, upcoming, summary, isLoading, isRefreshing, error, refreshAll } =
        useSubscriptions();
    const [showYearlyExpense, setShowYearlyExpense] = useState(false);

    const currency = summary?.currency ?? "đ";

    const chartData = useMemo<WeekdaySpendPoint[]>(() => {
        const totals = new Map<number, { amount: number; count: number }>();
        WEEKDAYS.forEach(({ dayIndex }) => totals.set(dayIndex, { amount: 0, count: 0 }));

        const sourceItems =
            upcoming.length > 0
                ? upcoming.map((item) => ({
                      renewalDate: item.renewalDate,
                      price: item.price,
                  }))
                : subscriptions
                      .filter((sub) => sub.status === "active")
                      .map((sub) => ({
                          renewalDate: sub.renewalDate,
                          price: sub.price,
                      }));

        sourceItems.forEach((item) => {
            const parsed = dayjs(item.renewalDate);
            if (!parsed.isValid()) return;
            const dayIdx = parsed.day();
            const bucket = totals.get(dayIdx);
            if (!bucket) return;
            bucket.amount += Number(item.price) || 0;
            bucket.count += 1;
        });

        return WEEKDAYS.map(({ dayIndex, key }) => {
            const bucket = totals.get(dayIndex) ?? { amount: 0, count: 0 };
            return {
                key,
                label: t.insights.weekdays[key],
                amount: bucket.amount,
                count: bucket.count,
            };
        });
    }, [upcoming, subscriptions, t.insights.weekdays]);

    const historyItems = useMemo(() => {
        return [...subscriptions].sort((a, b) => {
            const aTime = dayjs(a.updatedAt ?? a.renewalDate ?? a.startDate).valueOf();
            const bTime = dayjs(b.updatedAt ?? b.renewalDate ?? b.startDate).valueOf();
            return bTime - aTime;
        });
    }, [subscriptions]);

    const displayedExpense = showYearlyExpense
        ? summary?.totalYearlySpend ?? 0
        : summary?.totalMonthlySpend ?? 0;

    const activeShareLabel = useMemo(() => {
        const total = summary?.totalCount ?? 0;
        const active = summary?.activeCount ?? 0;
        if (total === 0) return t.insights.activeZero;
        const pct = Math.round((active / total) * 100);
        return t.insights.activePercent(pct);
    }, [summary, t.insights]);

    return (
        <SafeAreaView className="flex-1 bg-background">
            <ScrollView
                className="flex-1"
                contentContainerClassName="px-5 pb-30 pt-4"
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
                {/* Top navigation bar */}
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
                            <Ionicons name="chevron-back" size={20} color={colors.primary} />
                        </AnimatedPressable>

                        <Text className="insights-topbar-title">
                            {showYearlyExpense
                                ? t.insights.yearlyInsights
                                : t.insights.monthlyInsights}
                        </Text>

                        <AnimatedPressable
                            onPress={() => setShowYearlyExpense((prev) => !prev)}
                            haptic="selection"
                            scaleTo={0.92}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel={
                                showYearlyExpense
                                    ? "Switch to Monthly Insights"
                                    : "Switch to Yearly Insights"
                            }
                            className="insights-circle-btn"
                        >
                            <Ionicons
                                name="ellipsis-horizontal"
                                size={20}
                                color={colors.primary}
                            />
                        </AnimatedPressable>
                    </View>
                </MotionFadeIn>

                {/* Period segmented switcher */}
                <MotionFadeIn delay={40}>
                    <View className="insights-segment">
                        <AnimatedPressable
                            onPress={() => setShowYearlyExpense(false)}
                            haptic="selection"
                            scaleTo={0.97}
                            containerStyle={{ flex: 1 }}
                            className={clsx(
                                "insights-segment-item",
                                !showYearlyExpense && "insights-segment-item-active"
                            )}
                            accessibilityRole="button"
                            accessibilityState={{ selected: !showYearlyExpense }}
                        >
                            <Text
                                className={clsx(
                                    "insights-segment-text",
                                    !showYearlyExpense && "insights-segment-text-active"
                                )}
                            >
                                {t.insights.monthly}
                            </Text>
                        </AnimatedPressable>

                        <AnimatedPressable
                            onPress={() => setShowYearlyExpense(true)}
                            haptic="selection"
                            scaleTo={0.97}
                            containerStyle={{ flex: 1 }}
                            className={clsx(
                                "insights-segment-item",
                                showYearlyExpense && "insights-segment-item-active"
                            )}
                            accessibilityRole="button"
                            accessibilityState={{ selected: showYearlyExpense }}
                        >
                            <Text
                                className={clsx(
                                    "insights-segment-text",
                                    showYearlyExpense && "insights-segment-text-active"
                                )}
                            >
                                {t.insights.yearly}
                            </Text>
                        </AnimatedPressable>
                    </View>
                </MotionFadeIn>

                {error ? (
                    <View className="my-3 gap-2">
                        <AuthBanner variant="error" message={error} />
                        <AnimatedPressable
                            onPress={() => void refreshAll()}
                            haptic="light"
                            className="auth-secondary-button"
                        >
                            <Text className="auth-secondary-button-text">
                                {t.common.retryConnection}
                            </Text>
                        </AnimatedPressable>
                    </View>
                ) : null}

                {/* Upcoming chart section */}
                <ListHeading
                    title={t.insights.upcoming}
                    onActionPress={() => router.push("/(tabs)/subscriptions")}
                />

                {isLoading && !summary ? (
                    <SkeletonBlock height={252} borderRadius={24} />
                ) : (
                    <MotionFadeIn delay={70}>
                        <InsightsBarChart data={chartData} currency={currency} />
                    </MotionFadeIn>
                )}

                {/* Expenses summary card */}
                <MotionFadeIn delay={110}>
                    <AnimatedPressable
                        onPress={() => setShowYearlyExpense((prev) => !prev)}
                        haptic="selection"
                        scaleTo={0.98}
                        accessibilityRole="button"
                        className="insights-expense-card bg-card"
                        style={shadows.card}
                    >
                        <View>
                            <Text className="insights-expense-title">{t.insights.expenses}</Text>
                            <Text className="insights-expense-date">
                                {showYearlyExpense
                                    ? dayjs().locale(language).format("YYYY")
                                    : dayjs()
                                          .locale(language)
                                          .format(language === "vi" ? "[Tháng] M, YYYY" : "MMMM YYYY")}
                            </Text>
                        </View>

                        <View className="items-end">
                            <Text className="insights-expense-amount">
                                -{formatCurrency(displayedExpense, currency)}
                            </Text>
                            <Text className="insights-expense-meta">{activeShareLabel}</Text>
                        </View>
                    </AnimatedPressable>
                </MotionFadeIn>

                {/* History section */}
                <ListHeading
                    title={t.insights.history}
                    onActionPress={() => router.push("/(tabs)/subscriptions")}
                />

                {isLoading && historyItems.length === 0 ? (
                    <View className="gap-3.5">
                        <SkeletonBlock height={86} borderRadius={24} />
                        <SkeletonBlock height={86} borderRadius={24} />
                    </View>
                ) : historyItems.length === 0 ? (
                    <MotionFadeIn delay={80}>
                        <View
                            className="items-center rounded-3xl border border-border bg-card p-6"
                            style={shadows.card}
                        >
                            <Text className="text-base font-sans-bold text-primary">
                                {t.insights.noHistoryTitle}
                            </Text>
                            <Text className="mt-1 text-center text-sm font-sans-medium text-muted-foreground">
                                {t.insights.noHistoryDesc}
                            </Text>
                        </View>
                    </MotionFadeIn>
                ) : (
                    <View className="gap-3.5">
                        {historyItems.map((item, idx) => {
                            const cardColor =
                                item.color ||
                                HISTORY_FALLBACK_COLORS[idx % HISTORY_FALLBACK_COLORS.length];
                            const displayDate = dayjs(
                                item.renewalDate || item.startDate
                            ).isValid()
                                ? dayjs(item.renewalDate || item.startDate)
                                      .locale(language)
                                      .format(
                                          language === "vi" ? "DD/MM, HH:mm" : "MMMM D, HH:mm"
                                      )
                                : t.insights.scheduled;

                            return (
                                <MotionFadeIn key={item.id} index={idx}>
                                    <AnimatedPressable
                                        onPress={() =>
                                            router.push({
                                                pathname: "/subscriptions/[id]",
                                                params: { id: item.id },
                                            })
                                        }
                                        haptic="light"
                                        scaleTo={0.975}
                                        accessibilityRole="button"
                                        className="insights-history-card"
                                        style={[{ backgroundColor: cardColor }, shadows.card]}
                                    >
                                        <View className="insights-history-icon-box">
                                            <Image
                                                source={resolveSubscriptionIcon(item.icon)}
                                                className="insights-history-icon"
                                                resizeMode="contain"
                                            />
                                        </View>

                                        <View className="mx-3.5 min-w-0 flex-1">
                                            <Text
                                                className="insights-history-name"
                                                numberOfLines={1}
                                            >
                                                {item.name}
                                            </Text>
                                            <Text
                                                className="insights-history-date"
                                                numberOfLines={1}
                                            >
                                                {displayDate}
                                            </Text>
                                        </View>

                                        <View className="items-end">
                                            <Text className="insights-history-price">
                                                {formatCurrency(item.price, item.currency)}
                                            </Text>
                                            <Text className="insights-history-cycle">
                                                {translateBillingCadence(item.billing, language)}
                                            </Text>
                                        </View>
                                    </AnimatedPressable>
                                </MotionFadeIn>
                            );
                        })}
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
}
