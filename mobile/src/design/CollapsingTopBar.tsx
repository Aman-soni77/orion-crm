import React from "react";
import { StyleSheet, Text } from "react-native";
import Animated, { Extrapolation, interpolate, SharedValue, useAnimatedStyle } from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { palette, radius, spacing, type } from "../theme";
import { GUTTER } from "./layout";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";

export const TOP_BAR_HEIGHT = 52;
const BUTTON = 38;

/**
 * Floating back button over a photo hero, plus a solid title bar that fades in once the hero has
 * scrolled under it. `fadeAt` is the scroll offset at which the bar is fully opaque.
 */
export function CollapsingTopBar({
  scrollY,
  fadeAt,
  title,
  onBack,
}: {
  scrollY: SharedValue<number>;
  fadeAt: number;
  title: string;
  onBack: () => void;
}) {
  const insets = useSafeAreaInsets();
  const barStyle = useAnimatedStyle(() => ({
    opacity: interpolate(scrollY.value, [fadeAt - 40, fadeAt], [0, 1], Extrapolation.CLAMP),
  }));

  return (
    <>
      <Animated.View
        pointerEvents="none"
        style={[styles.bar, { paddingTop: insets.top, height: insets.top + TOP_BAR_HEIGHT }, barStyle]}
      >
        <Text
          style={[styles.title, { marginLeft: GUTTER + BUTTON + spacing.sm + insets.left, marginRight: GUTTER + insets.right }]}
          numberOfLines={1}
        >
          {title}
        </Text>
      </Animated.View>
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Back"
        onPress={onBack}
        hitSlop={8}
        style={[styles.back, { top: insets.top + (TOP_BAR_HEIGHT - BUTTON) / 2, left: GUTTER - 4 + insets.left }]}
      >
        <Icon name="chevronLeft" size={20} color={palette.white} strokeWidth={2.4} />
      </PressableScale>
    </>
  );
}

const styles = StyleSheet.create({
  bar: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    justifyContent: "center",
    backgroundColor: palette.graphite900,
  },
  title: { ...type.subheading, color: palette.white },
  back: {
    position: "absolute",
    width: BUTTON,
    height: BUTTON,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11,12,14,0.5)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.25)",
  },
});
