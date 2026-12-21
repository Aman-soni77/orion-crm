import React, { memo } from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { palette, radius, shadow, spacing, type } from "../theme";
import { AnimatedNumber, NumberFormat } from "./AnimatedNumber";
import { Icon, IconName } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Skeleton } from "./Skeleton";
import { Tone, toneColors } from "./tones";

export type StatCardProps = {
  label: string;
  value: number;
  format?: NumberFormat;
  icon: IconName;
  tone?: Tone;
  hint?: string;
  onPress?: () => void;
  style?: StyleProp<ViewStyle>;
};

export const StatCard = memo(function StatCard({
  label,
  value,
  format = "integer",
  icon,
  tone = "neutral",
  hint,
  onPress,
  style,
}: StatCardProps) {
  const colors = toneColors[tone];

  return (
    <PressableScale
      accessibilityRole={onPress ? "button" : "summary"}
      accessibilityLabel={`${label}`}
      disabled={!onPress}
      onPress={onPress}
      style={[styles.card, style]}
    >
      <LinearGradient
        colors={colors.accent}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 0 }}
        style={styles.accent}
      />
      <View style={styles.top}>
        <View style={[styles.iconChip, { backgroundColor: colors.bg }]}>
          <Icon name={icon} size={17} color={colors.fg} />
        </View>
        {onPress ? <Icon name="chevronRight" size={16} color={palette.steel300} /> : null}
      </View>
      <AnimatedNumber value={value} format={format} style={styles.value} />
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {hint ? (
        <Text style={[styles.hint, { color: colors.fg }]} numberOfLines={1}>
          {hint}
        </Text>
      ) : null}
    </PressableScale>
  );
});

export function StatCardSkeleton({ style }: { style?: StyleProp<ViewStyle> }) {
  return (
    <View style={[styles.card, style]}>
      <Skeleton style={styles.skelIcon} />
      <Skeleton style={styles.skelValue} />
      <Skeleton style={styles.skelLabel} />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    padding: spacing.md,
    paddingTop: spacing.md + 2,
    minHeight: 132,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    ...shadow.md,
  },
  accent: { position: "absolute", top: 0, left: 0, right: 0, height: 3 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: spacing.sm },
  iconChip: { width: 34, height: 34, borderRadius: radius.sm, alignItems: "center", justifyContent: "center" },
  value: { ...type.metric, color: palette.ink },
  label: { ...type.label, color: palette.steel500, marginTop: 2 },
  hint: { ...type.caption, marginTop: spacing.xxs, fontWeight: "700" },
  skelIcon: { width: 34, height: 34, marginBottom: spacing.sm },
  skelValue: { width: "62%", height: 26, marginBottom: spacing.xs },
  skelLabel: { width: "80%", height: 12 },
});
