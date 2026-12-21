import { AnimatedPressable } from "@/components/motion/MotionPrimitives";
import { shadows } from "@/constants/theme";
import { formatCurrency } from "@/lib/utils";
import { clsx } from "clsx";
import { Image, Text, View } from "react-native";

const UpComingSubscriptionCard = ({
    icon,
    name,
    price,
    currency,
    daysLeft,
    onPress,
}: UpcomingSubscription) => {
    const isUrgent = daysLeft <= 2;
    const badgeLabel =
        daysLeft > 1 ? `${daysLeft}d left` : daysLeft === 1 ? "Tomorrow" : "Today";

    return (
        <AnimatedPressable
            onPress={onPress}
            disabled={!onPress}
            haptic="light"
            scaleTo={0.96}
            className="upcoming-card"
            style={shadows.card}
            accessibilityRole={onPress ? "button" : undefined}
            accessibilityLabel={`${name}, ${formatCurrency(price, currency)}, ${badgeLabel}`}
        >
            <View className="upcoming-row">
                <View className="upcoming-icon-wrap">
                    <Image source={icon} className="upcoming-icon" resizeMode="contain" />
                </View>

                <View
                    className={clsx(
                        "upcoming-badge",
                        isUrgent && "upcoming-badge-urgent"
                    )}
                >
                    <Text
                        className={clsx(
                            "upcoming-badge-text",
                            isUrgent && "upcoming-badge-text-urgent"
                        )}
                    >
                        {badgeLabel}
                    </Text>
                </View>
            </View>

            <Text className="upcoming-price" numberOfLines={1}>
                {formatCurrency(price, currency)}
            </Text>
            <Text className="upcoming-name" numberOfLines={1}>
                {name}
            </Text>
        </AnimatedPressable>
    );
};

export default UpComingSubscriptionCard;
