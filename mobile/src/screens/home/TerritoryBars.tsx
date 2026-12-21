import React, { memo, useEffect } from "react";
import { StyleSheet, Text, View } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import Animated, { Easing, useAnimatedStyle, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { formatNumber } from "../../design/AnimatedNumber";
import { gradients, palette, radius, shadow, spacing, type } from "../../theme";
import { TerritoryBar } from "./homeModel";

const Bar = memo(function Bar({ row, max, index }: { row: TerritoryBar; max: number; index: number }) {
  const fill = useSharedValue(0);

  useEffect(() => {
    fill.value = withDelay(
      240 + index * 90,
      withTiming(max ? row.value / max : 0, { duration: 800, easing: Easing.out(Easing.cubic) }),
    );
  }, [fill, index, max, row.value]);

  const fillStyle = useAnimatedStyle(() => ({
    transform: [{ scaleX: Math.max(fill.value, 0.02) }],
  }));

  return (
    <View style={styles.row}>
      <View style={styles.rowTop}>
        <Text style={styles.name} numberOfLines={1}>
          {row.name}
        </Text>
        <Text style={styles.value}>{formatNumber(row.value, "inrCompact")}</Text>
      </View>
      <View style={styles.track}>
        <Animated.View style={[styles.fill, fillStyle]}>
          <LinearGradient
            colors={index === 0 ? gradients.accent : [palette.steel300, palette.steel500]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
        </Animated.View>
      </View>
    </View>
  );
});

export function TerritoryBars({ rows }: { rows: TerritoryBar[] }) {
  const max = rows.reduce((top, row) => Math.max(top, row.value), 0);

  return (
    <View style={styles.card}>
      {rows.map((row, index) => (
        <Bar key={row.id} row={row} max={max} index={index} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    gap: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    ...shadow.sm,
  },
  row: { gap: spacing.xs },
  rowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline" },
  name: { ...type.label, color: palette.ink, flex: 1, paddingRight: spacing.sm },
  value: { ...type.label, color: palette.inkSoft, fontWeight: "800" },
  track: { height: 8, borderRadius: radius.pill, backgroundColor: palette.steel100, overflow: "hidden" },
  fill: { position: "absolute", top: 0, right: 0, bottom: 0, left: 0, borderRadius: radius.pill, overflow: "hidden", transformOrigin: "left" },
});
