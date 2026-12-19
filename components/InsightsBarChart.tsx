import { colors } from "@/constants/theme";
import { clsx } from "clsx";
import { useEffect, useMemo, useState } from "react";
import { Pressable, Text, View } from "react-native";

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

export function InsightsBarChart({ data, currency }: InsightsBarChartProps) {
    const peakIndex = useMemo(() => {
        let bestIdx = 3; // Default Thu when all zero, matching visual balance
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

    return (
        <View className="insights-chart-card">
            <View className="flex-row pt-7">
                {/* Y-axis ticks */}
                <View
                    style={{ height: CHART_HEIGHT }}
                    className="mr-3 w-9 justify-between items-end"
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

                    {/* 7 weekday bars */}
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
                                    onPress={() => setSelectedIndex(index)}
                                    accessibilityRole="button"
                                    accessibilityLabel={`${point.label}: ${formatTooltipAmount(point.amount, currency)}`}
                                    style={{ overflow: "visible", zIndex: isSelected ? 10 : 1 }}
                                    className="relative h-full flex-1 items-center justify-end"
                                >
                                    {isSelected ? (
                                        <View
                                            pointerEvents="none"
                                            style={{
                                                position: "absolute",
                                                bottom: barHeight + 8,
                                                minWidth: 72,
                                                alignItems: "center",
                                            }}
                                        >
                                            <View
                                                className="rounded-xl bg-white px-2.5 py-1"
                                                style={{
                                                    shadowColor: colors.primary,
                                                    shadowOpacity: 0.1,
                                                    shadowRadius: 6,
                                                    shadowOffset: { width: 0, height: 2 },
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
                                        </View>
                                    ) : null}

                                    <View
                                        style={{ height: barHeight }}
                                        className={clsx(
                                            "w-3 rounded-full",
                                            isSelected
                                                ? "bg-accent"
                                                : point.amount > 0
                                                    ? "bg-primary"
                                                    : "bg-primary/20"
                                        )}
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
                                    onPress={() => setSelectedIndex(index)}
                                    className="flex-1 items-center"
                                >
                                    <Text
                                        className={clsx(
                                            "text-xs",
                                            isSelected
                                                ? "font-sans-bold text-primary"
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
