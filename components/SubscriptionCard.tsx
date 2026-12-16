import { colors } from "@/constants/theme";
import {
    formatCurrency,
    formatStatusLabel,
    formatSubscriptionDateTime,
} from "@/lib/utils";
import { clsx } from "clsx";
import { ActivityIndicator, Image, Pressable, Text, View } from "react-native";

const SubscriptionCard = ({
    name,
    price,
    currency,
    icon,
    billing,
    color,
    category,
    plan,
    renewalDate,
    expanded,
    onPress,
    onCancelPress,
    onDetailsPress,
    isCancelling = false,
    paymentMethod,
    startDate,
    status,
}: SubscriptionCardProps) => {
    const isCancelled = status?.toLowerCase() === "cancelled";

    return (
        <Pressable
            onPress={onPress}
            className={clsx("sub-card", expanded ? "sub-card-expanded" : "bg-card")}
            style={!expanded && color ? { backgroundColor: color } : undefined}
        >
            <View className="sub-head">
                <View className="sub-main">
                    <Image source={icon} className="sub-icon" />
                    <View className="sub-copy">
                        <Text numberOfLines={1} className="sub-title">
                            {name}
                        </Text>
                        <Text numberOfLines={1} ellipsizeMode="tail" className="sub-meta">
                            {category?.trim() ||
                                plan?.trim() ||
                                (renewalDate ? formatSubscriptionDateTime(renewalDate) : "")}
                        </Text>
                    </View>
                </View>

                <View className="sub-price-box">
                    <Text className="sub-price">{formatCurrency(price, currency)}</Text>
                    <Text className="sub-billing">{billing}</Text>
                </View>
            </View>

            {expanded && (
                <View className="sub-body">
                    <View className="sub-details">
                        <View className="sub-row">
                            <View className="sub-row-copy">
                                <Text className="sub-label">Payment:</Text>
                                <Text className="sub-value" numberOfLines={1} ellipsizeMode="tail">
                                    {paymentMethod?.trim() || "Not provided"}
                                </Text>
                            </View>
                        </View>
                        <View className="sub-row">
                            <View className="sub-row-copy">
                                <Text className="sub-label">Category:</Text>
                                <Text className="sub-value" numberOfLines={1} ellipsizeMode="tail">
                                    {category?.trim() || plan?.trim() || "Uncategorized"}
                                </Text>
                            </View>
                        </View>
                        <View className="sub-row">
                            <View className="sub-row-copy">
                                <Text className="sub-label">Started:</Text>
                                <Text className="sub-value" numberOfLines={1} ellipsizeMode="tail">
                                    {formatSubscriptionDateTime(startDate)}
                                </Text>
                            </View>
                        </View>
                        <View className="sub-row">
                            <View className="sub-row-copy">
                                <Text className="sub-label">Renewal date:</Text>
                                <Text className="sub-value" numberOfLines={1} ellipsizeMode="tail">
                                    {formatSubscriptionDateTime(renewalDate)}
                                </Text>
                            </View>
                        </View>
                        <View className="sub-row">
                            <View className="sub-row-copy">
                                <Text className="sub-label">Status:</Text>
                                <Text className="sub-value" numberOfLines={1} ellipsizeMode="tail">
                                    {formatStatusLabel(status)}
                                </Text>
                            </View>
                        </View>
                    </View>

                    <View className="gap-2.5">
                        {onDetailsPress ? (
                            <Pressable
                                onPress={onDetailsPress}
                                accessibilityRole="button"
                                className="items-center rounded-full border border-primary/20 bg-background/80 py-3.5"
                            >
                                <Text className="font-sans-bold text-primary">
                                    Manage subscription
                                </Text>
                            </Pressable>
                        ) : null}

                        {onCancelPress ? (
                            <Pressable
                                onPress={onCancelPress}
                                disabled={isCancelled || isCancelling}
                                accessibilityRole="button"
                                className={clsx(
                                    "sub-cancel flex-row justify-center gap-2",
                                    (isCancelled || isCancelling) && "sub-cancel-disabled"
                                )}
                            >
                                {isCancelling ? (
                                    <ActivityIndicator size="small" color={colors.background} />
                                ) : null}
                                <Text className="sub-cancel-text">
                                    {isCancelled
                                        ? "Cancelled"
                                        : isCancelling
                                            ? "Cancelling..."
                                            : "Cancel subscription"}
                                </Text>
                            </Pressable>
                        ) : null}
                    </View>
                </View>
            )}
        </Pressable>
    );
};

export default SubscriptionCard;
