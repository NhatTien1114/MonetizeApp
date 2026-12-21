import { Ionicons } from "@expo/vector-icons";
import { View } from "react-native";

export type FlagCountry = "vi" | "gb";

interface FlagIconProps {
    country: FlagCountry;
    width?: number;
}

export function FlagIcon({ country, width = 24 }: FlagIconProps) {
    const height = Math.round((width * 2) / 3);
    const radius = Math.max(3, Math.round(height * 0.22));

    if (country === "vi") {
        return (
            <View
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
                style={{
                    width,
                    height,
                    borderRadius: radius,
                    backgroundColor: "#DA251D",
                    alignItems: "center",
                    justifyContent: "center",
                    overflow: "hidden",
                    borderWidth: 0.75,
                    borderColor: "rgba(8, 17, 38, 0.14)",
                }}
            >
                <Ionicons
                    name="star"
                    size={Math.max(8, Math.round(height * 0.62))}
                    color="#FFCD00"
                />
            </View>
        );
    }

    const diagLength = Math.ceil(Math.sqrt(width * width + height * height) * 1.15);
    const whiteDiagThickness = Math.max(2.5, height * 0.2);
    const redDiagThickness = Math.max(1.2, height * 0.095);
    const whiteCrossH = Math.max(4, height * 0.34);
    const whiteCrossW = Math.max(4, width * 0.22);
    const redCrossH = Math.max(2.4, height * 0.2);
    const redCrossW = Math.max(2.4, width * 0.13);

    return (
        <View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={{
                width,
                height,
                borderRadius: radius,
                backgroundColor: "#012169",
                alignItems: "center",
                justifyContent: "center",
                overflow: "hidden",
                borderWidth: 0.75,
                borderColor: "rgba(8, 17, 38, 0.14)",
            }}
        >
            {/* White diagonal saltires */}
            <View
                style={{
                    position: "absolute",
                    width: diagLength,
                    height: whiteDiagThickness,
                    backgroundColor: "#FFFFFF",
                    transform: [{ rotate: "33.7deg" }],
                }}
            />
            <View
                style={{
                    position: "absolute",
                    width: diagLength,
                    height: whiteDiagThickness,
                    backgroundColor: "#FFFFFF",
                    transform: [{ rotate: "-33.7deg" }],
                }}
            />

            {/* Red diagonal saltires */}
            <View
                style={{
                    position: "absolute",
                    width: diagLength,
                    height: redDiagThickness,
                    backgroundColor: "#C8102E",
                    transform: [{ rotate: "33.7deg" }],
                }}
            />
            <View
                style={{
                    position: "absolute",
                    width: diagLength,
                    height: redDiagThickness,
                    backgroundColor: "#C8102E",
                    transform: [{ rotate: "-33.7deg" }],
                }}
            />

            {/* White St George's cross */}
            <View
                style={{
                    position: "absolute",
                    width,
                    height: whiteCrossH,
                    backgroundColor: "#FFFFFF",
                }}
            />
            <View
                style={{
                    position: "absolute",
                    width: whiteCrossW,
                    height,
                    backgroundColor: "#FFFFFF",
                }}
            />

            {/* Red St George's cross */}
            <View
                style={{
                    position: "absolute",
                    width,
                    height: redCrossH,
                    backgroundColor: "#C8102E",
                }}
            />
            <View
                style={{
                    position: "absolute",
                    width: redCrossW,
                    height,
                    backgroundColor: "#C8102E",
                }}
            />
        </View>
    );
}
