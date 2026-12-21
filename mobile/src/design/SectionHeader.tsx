import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { palette, spacing, type } from "../theme";
import { Icon } from "./Icon";

export function SectionHeader({
  title,
  overline,
  actionLabel,
  onAction,
}: {
  title: string;
  overline?: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.row}>
      <View style={styles.copy}>
        {overline ? <Text style={styles.overline}>{overline}</Text> : null}
        <Text style={styles.title}>{title}</Text>
      </View>
      {actionLabel && onAction ? (
        <Pressable
          accessibilityRole="button"
          onPress={onAction}
          hitSlop={10}
          style={({ pressed }) => [styles.action, pressed && styles.pressed]}
        >
          <Text style={styles.actionText}>{actionLabel}</Text>
          <Icon name="arrowRight" size={14} color={palette.orange600} strokeWidth={2.2} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", marginBottom: spacing.md },
  copy: { flex: 1, paddingRight: spacing.md },
  overline: { ...type.overline, color: palette.orange600, marginBottom: 3 },
  title: { ...type.heading, color: palette.ink },
  action: { flexDirection: "row", alignItems: "center", gap: 4, paddingVertical: 4 },
  actionText: { ...type.label, color: palette.orange600, fontWeight: "800" },
  pressed: { opacity: 0.6 },
});
