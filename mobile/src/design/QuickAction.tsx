import React, { memo } from "react";
import { StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { palette, radius, shadow, spacing, type } from "../theme";
import { Icon, IconName } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Tone, toneColors } from "./tones";

export const QuickAction = memo(function QuickAction({
  label,
  caption,
  icon,
  tone = "neutral",
  onPress,
  style,
}: {
  label: string;
  caption?: string;
  icon: IconName;
  tone?: Tone;
  onPress: () => void;
  style?: StyleProp<ViewStyle>;
}) {
  const colors = toneColors[tone];

  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={label} onPress={onPress} style={[styles.card, style]}>
      <View style={[styles.icon, { backgroundColor: colors.bg }]}>
        <Icon name={icon} size={20} color={colors.fg} />
      </View>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      {caption ? (
        <Text style={styles.caption} numberOfLines={1}>
          {caption}
        </Text>
      ) : null}
    </PressableScale>
  );
});

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm + 2,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    ...shadow.sm,
  },
  icon: {
    width: 40,
    height: 40,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: spacing.sm,
  },
  label: { ...type.label, color: palette.ink, fontWeight: "700" },
  caption: { ...type.caption, color: palette.steel500, marginTop: 2 },
});
