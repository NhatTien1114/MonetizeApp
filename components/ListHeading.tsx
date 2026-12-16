import { Text, TouchableOpacity, View } from "react-native";

const ListHeading = ({
    title,
    actionLabel = "View all",
    onActionPress,
}: ListHeadingProps) => {
    return (
        <View className="list-head">
            <Text className="list-title">{title}</Text>

            {onActionPress ? (
                <TouchableOpacity
                    className="list-action"
                    onPress={onActionPress}
                    accessibilityRole="button"
                >
                    <Text className="list-action-text">{actionLabel}</Text>
                </TouchableOpacity>
            ) : null}
        </View>
    );
};

export default ListHeading;
