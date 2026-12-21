import { colors, motion } from "@/constants/theme";
import * as Haptics from "expo-haptics";
import { type ReactNode, useEffect } from "react";
import {
    Pressable,
    type PressableProps,
    type StyleProp,
    type ViewStyle,
} from "react-native";
import Animated, {
    FadeIn,
    FadeInDown,
    LinearTransition,
    useAnimatedStyle,
    useReducedMotion,
    useSharedValue,
    withRepeat,
    withSpring,
    withTiming,
} from "react-native-reanimated";

interface MotionFadeInProps {
    children: ReactNode;
    delay?: number;
    index?: number;
    distance?: number;
    style?: StyleProp<ViewStyle>;
}

export function MotionFadeIn({
    children,
    delay,
    index = 0,
    distance = 14,
    style,
}: MotionFadeInProps) {
    const reducedMotion = useReducedMotion();
    const computedDelay =
        delay ?? Math.min(index, motion.maxStaggerItems) * motion.staggerStepMs;

    const entering = reducedMotion
        ? undefined
        : distance === 0
            ? FadeIn.delay(computedDelay).duration(280)
            : FadeInDown.delay(computedDelay)
                  .duration(340)
                  .springify()
                  .damping(motion.springGentle.damping)
                  .stiffness(motion.springGentle.stiffness);

    return (
        <Animated.View entering={entering} style={style}>
            {children}
        </Animated.View>
    );
}

interface AnimatedPressableProps extends Omit<PressableProps, "style"> {
    children: ReactNode;
    className?: string;
    containerStyle?: StyleProp<ViewStyle>;
    style?: StyleProp<ViewStyle>;
    scaleTo?: number;
    haptic?: "none" | "light" | "selection";
}

export function AnimatedPressable({
    children,
    className,
    containerStyle,
    style,
    scaleTo = 0.97,
    haptic = "none",
    disabled,
    onPressIn,
    onPressOut,
    onPress,
    ...rest
}: AnimatedPressableProps) {
    const reducedMotion = useReducedMotion();
    const scale = useSharedValue(1);
    const opacity = useSharedValue(1);

    const animatedStyle = useAnimatedStyle(() => ({
        transform: [{ scale: scale.value }],
        opacity: opacity.value,
    }));

    return (
        <Animated.View style={[containerStyle, animatedStyle]}>
            <Pressable
                {...rest}
                disabled={disabled}
                className={className}
                style={style}
                onPressIn={(event) => {
                    if (!disabled) {
                        opacity.value = withTiming(0.92, { duration: 90 });
                        if (!reducedMotion) {
                            scale.value = withSpring(scaleTo, motion.springSnappy);
                        }
                    }
                    onPressIn?.(event);
                }}
                onPressOut={(event) => {
                    opacity.value = withTiming(1, { duration: 140 });
                    if (!reducedMotion) {
                        scale.value = withSpring(1, motion.springSnappy);
                    }
                    onPressOut?.(event);
                }}
                onPress={(event) => {
                    if (!disabled) {
                        if (haptic === "light") {
                            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
                        } else if (haptic === "selection") {
                            Haptics.selectionAsync().catch(() => {});
                        }
                    }
                    onPress?.(event);
                }}
            >
                {children}
            </Pressable>
        </Animated.View>
    );
}

interface SkeletonBlockProps {
    width?: number | `${number}%`;
    height: number;
    borderRadius?: number;
    style?: StyleProp<ViewStyle>;
}

export function SkeletonBlock({
    width = "100%",
    height,
    borderRadius = 16,
    style,
}: SkeletonBlockProps) {
    const reducedMotion = useReducedMotion();
    const pulse = useSharedValue(0.55);

    useEffect(() => {
        if (reducedMotion) {
            pulse.value = 0.7;
            return;
        }
        pulse.value = withRepeat(withTiming(1, { duration: 850 }), -1, true);
    }, [reducedMotion, pulse]);

    const animatedStyle = useAnimatedStyle(() => ({
        opacity: pulse.value,
    }));

    return (
        <Animated.View
            accessibilityElementsHidden
            importantForAccessibility="no-hide-descendants"
            style={[
                {
                    width,
                    height,
                    borderRadius,
                    backgroundColor: colors.muted,
                },
                style,
                animatedStyle,
            ]}
        />
    );
}

export const smoothLayoutTransition = LinearTransition.springify()
    .damping(20)
    .stiffness(210);
