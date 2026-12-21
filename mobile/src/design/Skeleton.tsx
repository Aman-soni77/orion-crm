import React, { useEffect, useState } from "react";
import { LayoutChangeEvent, StyleProp, StyleSheet, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, {
  cancelAnimation,
  Easing,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { gradients, palette, radius } from "../theme";

/** A placeholder block with a sweeping highlight, driven by one shared value on the UI thread. */
export function Skeleton({
  style,
  dark = false,
}: {
  style?: StyleProp<ViewStyle>;
  dark?: boolean;
}) {
  const [width, setWidth] = useState(0);
  const progress = useSharedValue(0);

  useEffect(() => {
    if (!width) return;
    progress.value = withRepeat(withTiming(1, { duration: 1200, easing: Easing.inOut(Easing.quad) }), -1, false);
    return () => cancelAnimation(progress);
  }, [progress, width]);

  const sweep = useAnimatedStyle(() => ({
    transform: [{ translateX: -width + progress.value * width * 2 }],
  }));

  return (
    <View
      onLayout={(event: LayoutChangeEvent) => setWidth(event.nativeEvent.layout.width)}
      style={[styles.block, { backgroundColor: dark ? palette.graphite700 : palette.steel100 }, style]}
    >
      {width ? (
        <Animated.View style={[StyleSheet.absoluteFill, { width }, sweep]}>
          <LinearGradient
            colors={dark ? gradients.shimmerDark : gradients.shimmer}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { overflow: "hidden", borderRadius: radius.sm },
});
