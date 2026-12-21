import React, { useEffect } from "react";
import { StyleProp, StyleSheet, ViewStyle } from "react-native";
import Svg, { Circle } from "react-native-svg";
import Animated, {
  cancelAnimation,
  Easing,
  SharedValue,
  useAnimatedStyle,
  useSharedValue,
  withRepeat,
  withTiming,
} from "react-native-reanimated";
import { palette } from "../theme";

const SIZE = 30;
const STROKE = 3;
const R = (SIZE - STROKE) / 2;
const CIRCUMFERENCE = 2 * Math.PI * R;

/**
 * Pull-to-refresh indicator drawn as a coiled cable. `pull` (0–1) follows the overscroll while the
 * user drags; once `refreshing` is true the ring spins until the reload settles.
 */
export function RefreshRing({
  pull,
  refreshing,
  style,
}: {
  pull: SharedValue<number>;
  refreshing: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const spin = useSharedValue(0);
  const active = useSharedValue(0);

  useEffect(() => {
    if (refreshing) {
      active.value = withTiming(1, { duration: 160 });
      spin.value = 0;
      spin.value = withRepeat(withTiming(360, { duration: 850, easing: Easing.linear }), -1, false);
    } else {
      active.value = withTiming(0, { duration: 220 });
      cancelAnimation(spin);
    }
  }, [active, refreshing, spin]);

  const animatedStyle = useAnimatedStyle(() => {
    const visible = Math.max(active.value, pull.value);
    return {
      opacity: visible,
      transform: [
        { scale: 0.6 + visible * 0.4 },
        { rotate: `${active.value > 0 ? spin.value : pull.value * 300}deg` },
      ],
    };
  });

  return (
    <Animated.View pointerEvents="none" style={[styles.wrap, style, animatedStyle]}>
      <Svg width={SIZE} height={SIZE}>
        <Circle cx={SIZE / 2} cy={SIZE / 2} r={R} stroke="rgba(255,255,255,0.14)" strokeWidth={STROKE} fill="none" />
        <Circle
          cx={SIZE / 2}
          cy={SIZE / 2}
          r={R}
          stroke={palette.orange500}
          strokeWidth={STROKE}
          strokeLinecap="round"
          strokeDasharray={`${CIRCUMFERENCE * 0.28} ${CIRCUMFERENCE * 0.12}`}
          fill="none"
        />
      </Svg>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  wrap: { width: SIZE, height: SIZE },
});
