import { formatCurrency } from "@/lib/utils";
import { Image, Pressable, Text, View } from "react-native";

const UpComingSubscriptionCard = ({
    icon,
    name,
    price,
    currency,
    daysLeft,
    onPress,
}: UpcomingSubscription) => {
    return (
        <Pressable
            onPress={onPress}
            disabled={!onPress}
            className="upcoming-card"
            accessibilityRole={onPress ? "button" : undefined}
        >
            <View className="upcoming-row">
                <Image source={icon} className="upcoming-icon" />
                <View className="min-w-0 flex-1">
                    <Text className="upcoming-price" numberOfLines={1}>
                        {formatCurrency(price, currency)}
                    </Text>
                    <Text className="upcoming-meta" numberOfLines={1}>
                        {daysLeft > 1
                            ? `${daysLeft} days left`
                            : daysLeft === 1
                                ? "Tomorrow"
                                : "Due today"}
                    </Text>
                </View>
            </View>

            <Text className="upcoming-name" numberOfLines={1}>
                {name}
            </Text>
        </Pressable>
    );
};

export default UpComingSubscriptionCard;
