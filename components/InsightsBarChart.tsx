import { colors, motion, shadows } from "@/constants/theme";
import { clsx } from "clsx";
import * as Haptics from "expo-haptics";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withDelay,
    withSpring,
    ZoomIn,
} from "react-native-reanimated";

export interface WeekdaySpendPoint {
    key: string;
    label: string;
    amount: number;
    count: number;
}

interface InsightsBarChartProps {
    data: WeekdaySpendPoint[];
    currency: string;
}

const CHART_HEIGHT = 176;
const MIN_BAR_HEIGHT = 10;

function formatCompactTick(value: number): string {
    if (value <= 0) return "0";
    if (value >= 1_000_000) {
        const m = value / 1_000_000;
        return Number.isInteger(m) ? `${m}M` : `${m.toFixed(1)}M`;
    }
    if (value >= 1_000) {
        const k = value / 1_000;
        return Number.isInteger(k) ? `${k}k` : `${k.toFixed(1)}k`;
    }
    return String(Math.round(value));
}

function formatTooltipAmount(value: number, currency: string): string {
    const isVnd = currency === "đ" || currency === "₫" || currency.toUpperCase() === "VND";
    if (isVnd) {
        return `${formatCompactTick(value)} đ`;
    }
    const symbol = currency.toUpperCase() === "USD" ? "$" : `${currency} `;
    return `${symbol}${value >= 1000 ? formatCompactTick(value) : Math.round(value)}`;
}

function computeNiceMax(rawMax: number): number {
    if (rawMax <= 0) return 40;
    const magnitude = Math.pow(10, Math.floor(Math.log10(rawMax)));
    const normalized = rawMax / magnitude;
    let niceNormalized: number;
    if (normalized <= 1.2) niceNormalized = 1.2;
    else if (normalized <= 1.6) niceNormalized = 1.6;
    else if (normalized <= 2) niceNormalized = 2;
    else if (normalized <= 3) niceNormalized = 3;
    else if (normalized <= 4) niceNormalized = 4;
    else if (normalized <= 5) niceNormalized = 5;
    else if (normalized <= 6) niceNormalized = 6;
    else if (normalized <= 8) niceNormalized = 8;
    else niceNormalized = 10;
    return niceNormalized * magnitude;
}

function AnimatedBar({
    targetHeight,
    index,
    isSelected,
    hasValue,
}: {
    targetHeight: number;
    index: number;
    isSelected: boolean;
    hasValue: boolean;
}) {
    const reducedMotion = useReducedMotion();
    const height = useSharedValue(reducedMotion ? targetHeight : MIN_BAR_HEIGHT);

    useEffect(() => {
        if (reducedMotion) {
            height.value = targetHeight;
            return;
        }
        height.value = withDelay(
            index * 45,
            withSpring(targetHeight, {
                damping: 16,
                stiffness: 160,
                mass: 0.9,
            })
        );
    }, [targetHeight, index, reducedMotion, height]);

    const animatedStyle = useAnimatedStyle(() => ({
        height: height.value,
    }));

    return (
        <Animated.View
            style={[
                {
                    width: 12,
                    borderRadius: 999,
                    backgroundColor: isSelected
                        ? colors.accent
                        : hasValue
                            ? colors.primary
                            : "rgba(8, 17, 38, 0.2)",
                },
                animatedStyle,
            ]}
        />
    );
}

export function InsightsBarChart({ data, currency }: InsightsBarChartProps) {
    const reducedMotion = useReducedMotion();

    const peakIndex = useMemo(() => {
        let bestIdx = 3;
        let bestVal = -1;
        data.forEach((point, idx) => {
            if (point.amount > bestVal) {
                bestVal = point.amount;
                bestIdx = idx;
            }
        });
        return bestVal > 0 ? bestIdx : 3;
    }, [data]);

    const [selectedIndex, setSelectedIndex] = useState(peakIndex);

    useEffect(() => {
        setSelectedIndex(peakIndex);
    }, [peakIndex]);

    const maxAmount = useMemo(
        () => data.reduce((acc, item) => Math.max(acc, item.amount), 0),
        [data]
    );
    const scaleMax = useMemo(() => computeNiceMax(maxAmount), [maxAmount]);
    const yTicks = useMemo(
        () => [scaleMax, scaleMax * 0.75, scaleMax * 0.5, scaleMax * 0.25, 0],
        [scaleMax]
    );

    const handleSelect = (index: number) => {
        if (index !== selectedIndex) {
            Haptics.selectionAsync().catch(() => {});
            setSelectedIndex(index);
        }
    };

    return (
        <View className="insights-chart-card" style={shadows.card}>
            <View className="flex-row pt-8">
                {/* Y-axis ticks */}
                <View
                    style={{ height: CHART_HEIGHT }}
                    className="mr-3 w-9 items-end justify-between"
                >
                    {yTicks.map((tick, idx) => (
                        <Text
                            key={idx}
                            className="text-xs font-sans-medium text-muted-foreground"
                            numberOfLines={1}
                        >
                            {formatCompactTick(tick)}
                        </Text>
                    ))}
                </View>

                {/* Plot area */}
                <View className="relative flex-1">
                    {/* Subtle dashed horizontal gridlines */}
                    <View
                        pointerEvents="none"
                        style={{ height: CHART_HEIGHT }}
                        className="absolute inset-x-0 top-0 justify-between"
                    >
                        {yTicks.map((_, idx) => (
                            <View
                                key={idx}
                                style={{
                                    borderBottomWidth: 1,
                                    borderStyle: "dashed",
                                    borderColor: "rgba(8, 17, 38, 0.08)",
                                }}
                            />
                        ))}
                    </View>

                    {/* 7 animated weekday bars */}
                    <View
                        style={{ height: CHART_HEIGHT }}
                        className="flex-row items-end justify-between px-1"
                    >
                        {data.map((point, index) => {
                            const isSelected = index === selectedIndex;
                            const ratio = scaleMax > 0 ? point.amount / scaleMax : 0;
                            const barHeight =
                                point.amount > 0
                                    ? Math.max(20, Math.round(ratio * CHART_HEIGHT))
                                    : MIN_BAR_HEIGHT;

                            return (
                                <Pressable
                                    key={point.key}
                                    onPress={() => handleSelect(index)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: isSelected }}
                                    accessibilityLabel={`${point.label}: ${formatTooltipAmount(point.amount, currency)}`}
                                    style={{ overflow: "visible", zIndex: isSelected ? 10 : 1 }}
                                    className="relative h-full flex-1 items-center justify-end"
                                >
                                    {isSelected ? (
                                        <Animated.View
                                            key={`tip-${point.key}-${point.amount}`}
                                            entering={
                                                reducedMotion
                                                    ? undefined
                                                    : ZoomIn.duration(180)
                                                          .springify()
                                                          .damping(motion.springSnappy.damping)
                                                          .stiffness(motion.springSnappy.stiffness)
                                            }
                                            pointerEvents="none"
                                            style={{
                                                position: "absolute",
                                                bottom: barHeight + 10,
                                                minWidth: 74,
                                                alignItems: "center",
                                            }}
                                        >
                                            <View
                                                className="rounded-xl bg-white px-2.5 py-1"
                                                style={{
                                                    shadowColor: colors.primary,
                                                    shadowOpacity: 0.12,
                                                    shadowRadius: 8,
                                                    shadowOffset: { width: 0, height: 3 },
                                                    elevation: 3,
                                                }}
                                            >
                                                <Text
                                                    className="text-xs font-sans-bold text-accent"
                                                    numberOfLines={1}
                                                >
                                                    {formatTooltipAmount(point.amount, currency)}
                                                </Text>
                                            </View>
                                            <View className="-mt-1 size-2 rotate-45 bg-white" />
                                        </Animated.View>
                                    ) : null}

                                    <AnimatedBar
                                        targetHeight={barHeight}
                                        index={index}
                                        isSelected={isSelected}
                                        hasValue={point.amount > 0}
                                    />
                                </Pressable>
                            );
                        })}
                    </View>

                    {/* X-axis weekday labels */}
                    <View className="mt-3 flex-row justify-between px-1">
                        {data.map((point, index) => {
                            const isSelected = index === selectedIndex;
                            return (
                                <Pressable
                                    key={point.key}
                                    onPress={() => handleSelect(index)}
                                    hitSlop={6}
                                    className="flex-1 items-center"
                                >
                                    <Text
                                        className={clsx(
                                            "text-xs",
                                            isSelected
                                                ? "font-sans-extrabold text-primary"
                                                : "font-sans-medium text-muted-foreground"
                                        )}
                                    >
                                        {point.label}
                                    </Text>
                                </Pressable>
                            );
                        })}
                    </View>
                </View>
            </View>
        </View>
    );
}
