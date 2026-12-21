import { AnimatedPressable } from "@/components/motion/MotionPrimitives";
import { colors } from "@/constants/theme";
import { Ionicons } from "@expo/vector-icons";
import { Text, View } from "react-native";

const ListHeading = ({
    title,
    actionLabel = "View all",
    onActionPress,
}: ListHeadingProps) => {
    return (
        <View className="list-head">
            <Text className="list-title">{title}</Text>

            {onActionPress ? (
                <AnimatedPressable
                    className="list-action"
                    onPress={onActionPress}
                    haptic="selection"
                    scaleTo={0.95}
                    accessibilityRole="button"
                    accessibilityLabel={`${actionLabel} ${title}`}
                >
                    <Text className="list-action-text">{actionLabel}</Text>
                    <Ionicons
                        name="chevron-forward"
                        size={13}
                        color={colors.primary}
                    />
                </AnimatedPressable>
            ) : null}
        </View>
    );
};

export default ListHeading;
