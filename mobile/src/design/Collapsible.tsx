import React, { ReactNode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";
import Animated, { FadeIn, FadeOut, LinearTransition, useAnimatedStyle, withTiming } from "react-native-reanimated";
import { motion, palette, radius, shadow, spacing, type } from "../theme";
import { haptic } from "./haptics";
import { Icon, IconName } from "./Icon";
import { PressableScale } from "./PressableScale";

/** A titled card whose body expands and collapses; neighbours slide with a layout transition. */
export function Collapsible({
  title,
  icon,
  meta,
  initiallyOpen = false,
  children,
}: {
  title: string;
  icon: IconName;
  meta?: string;
  initiallyOpen?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  const chevronStyle = useAnimatedStyle(() => ({
    transform: [{ rotate: withTiming(open ? "90deg" : "0deg", { duration: motion.fast + 60 }) }],
  }));

  return (
    <Animated.View layout={LinearTransition.duration(220)} style={styles.card}>
      <PressableScale
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={title}
        hapticFeedback={false}
        scaleTo={0.985}
        onPress={() => {
          haptic.select();
          setOpen((value) => !value);
        }}
        style={styles.header}
      >
        <View style={styles.iconWrap}>
          <Icon name={icon} size={17} color={palette.orange600} />
        </View>
        <View style={styles.titleWrap}>
          <Text style={styles.title} numberOfLines={1}>
            {title}
          </Text>
          {meta ? (
            <Text style={styles.meta} numberOfLines={1}>
              {meta}
            </Text>
          ) : null}
        </View>
        <Animated.View style={chevronStyle}>
          <Icon name="chevronRight" size={18} color={palette.steel400} strokeWidth={2.2} />
        </Animated.View>
      </PressableScale>
      {open ? (
        <Animated.View entering={FadeIn.duration(220)} exiting={FadeOut.duration(120)} style={styles.body}>
          {children}
        </Animated.View>
      ) : null}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: palette.surface, borderRadius: radius.lg, overflow: "hidden", ...shadow.sm },
  header: { flexDirection: "row", alignItems: "center", gap: spacing.sm, padding: spacing.md - 2, minHeight: 60 },
  iconWrap: {
    width: 34,
    height: 34,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.orange100,
  },
  titleWrap: { flex: 1, gap: 1 },
  title: { ...type.subheading, color: palette.ink },
  meta: { ...type.caption, color: palette.steel500 },
  body: { paddingHorizontal: spacing.md - 2, paddingBottom: spacing.md, gap: spacing.sm },
});
