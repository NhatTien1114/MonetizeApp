import { tabs } from "@/constants/data";
import { colors, components, motion, shadows } from "@/constants/theme";
import { useLanguage } from "@/contexts/LanguageContext";
import * as Haptics from "expo-haptics";
import { Tabs } from "expo-router";
import { useEffect } from "react";
import { Image, View } from "react-native";
import Animated, {
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withSpring,
    withTiming,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

const tabBar = components.tabBar;

const TabIcon = ({ focused, icon }: TabIconProps) => {
    const reducedMotion = useReducedMotion();
    const pillScale = useSharedValue(focused ? 1 : 0.72);
    const pillOpacity = useSharedValue(focused ? 1 : 0);
    const glyphScale = useSharedValue(focused ? 1.06 : 0.94);

    useEffect(() => {
        if (reducedMotion) {
            pillScale.value = focused ? 1 : 0.8;
            pillOpacity.value = focused ? 1 : 0;
            glyphScale.value = 1;
            return;
        }
        pillScale.value = withSpring(focused ? 1 : 0.72, motion.springSnappy);
        pillOpacity.value = withTiming(focused ? 1 : 0, { duration: 180 });
        glyphScale.value = withSpring(focused ? 1.06 : 0.94, motion.springSnappy);
    }, [focused, reducedMotion, pillScale, pillOpacity, glyphScale]);

    const pillStyle = useAnimatedStyle(() => ({
        opacity: pillOpacity.value,
        transform: [{ scale: pillScale.value }],
    }));

    const glyphStyle = useAnimatedStyle(() => ({
        transform: [{ scale: glyphScale.value }],
    }));

    return (
        <View className="tabs-icon">
            <View className="tabs-pill relative">
                <Animated.View
                    pointerEvents="none"
                    style={[
                        {
                            position: "absolute",
                            inset: 0,
                            borderRadius: 999,
                            backgroundColor: colors.accent,
                        },
                        pillStyle,
                    ]}
                />
                <Animated.View style={glyphStyle}>
                    <Image source={icon} resizeMode="contain" className="tabs-glyph" />
                </Animated.View>
            </View>
        </View>
    );
};

const TabLayout = () => {
    const insets = useSafeAreaInsets();
    const { t } = useLanguage();

    const getTabTitle = (name: string, fallback: string) => {
        if (name === "index") return t.tabs.home;
        if (name === "subscriptions") return t.tabs.subscriptions;
        if (name === "insights") return t.tabs.insights;
        if (name === "settings") return t.tabs.settings;
        return fallback;
    };

    return (
        <Tabs
            screenListeners={{
                tabPress: () => {
                    Haptics.selectionAsync().catch(() => {});
                },
            }}
            screenOptions={{
                headerShown: false,
                tabBarShowLabel: false,
                tabBarStyle: {
                    position: "absolute",
                    bottom: Math.max(insets.bottom, tabBar.horizontalInset),
                    height: tabBar.height,
                    marginHorizontal: tabBar.horizontalInset,
                    borderRadius: tabBar.radius,
                    backgroundColor: colors.primary,
                    borderTopWidth: 0,
                    borderWidth: 1,
                    borderColor: "rgba(255, 255, 255, 0.12)",
                    ...shadows.floating,
                },
                tabBarItemStyle: {
                    paddingVertical: tabBar.height / 2 - tabBar.iconFrame / 1.6,
                },
                tabBarIconStyle: {
                    width: tabBar.iconFrame,
                    height: tabBar.iconFrame,
                    alignItems: "center",
                },
            }}
        >
            {tabs.map((tab) => (
                <Tabs.Screen
                    key={tab.name}
                    name={tab.name}
                    options={{
                        title: getTabTitle(tab.name, tab.title),
                        tabBarIcon: ({ focused }) => (
                            <TabIcon focused={focused} icon={tab.icon} />
                        ),
                    }}
                />
            ))}
        </Tabs>
    );
};

export default TabLayout;
