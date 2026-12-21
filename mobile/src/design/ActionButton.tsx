import React from "react";
import { ActivityIndicator, StyleProp, StyleSheet, Text, View, ViewStyle } from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { gradients, palette, radius, shadow, spacing } from "../theme";
import { Icon, IconName } from "./Icon";
import { PressableScale } from "./PressableScale";

type Variant = "primary" | "outlineDark" | "secondary";

export function ActionButton({
  label,
  onPress,
  variant = "primary",
  icon,
  loading = false,
  disabled = false,
  style,
}: {
  label: string;
  onPress: () => void;
  variant?: Variant;
  icon?: IconName;
  loading?: boolean;
  disabled?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const inactive = disabled || loading;
  const fg = variant === "secondary" ? palette.ink : palette.white;

  const content = (
    <View style={styles.content}>
      {loading ? <ActivityIndicator color={fg} size="small" /> : null}
      <Text style={[styles.label, { color: fg }]}>{label}</Text>
      {icon && !loading ? <Icon name={icon} size={17} color={fg} strokeWidth={2.2} /> : null}
    </View>
  );

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled: inactive, busy: loading }}
      disabled={inactive}
      onPress={onPress}
      style={[
        styles.base,
        variant === "primary" && shadow.glow,
        variant === "outlineDark" && styles.outlineDark,
        variant === "secondary" && styles.secondary,
        inactive && styles.inactive,
        style,
      ]}
    >
      {variant === "primary" ? (
        <LinearGradient
          colors={gradients.accent}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={[StyleSheet.absoluteFill, styles.gradient]}
        />
      ) : null}
      {content}
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  base: {
    minHeight: 52,
    borderRadius: radius.md,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: spacing.lg,
  },
  gradient: { borderRadius: radius.md },
  outlineDark: {
    borderWidth: 1,
    borderColor: "rgba(255,255,255,0.22)",
    backgroundColor: "rgba(255,255,255,0.04)",
  },
  secondary: {
    backgroundColor: palette.surface,
    borderWidth: 1,
    borderColor: palette.steel200,
  },
  inactive: { opacity: 0.55 },
  content: { flexDirection: "row", alignItems: "center", gap: spacing.xs },
  label: { fontSize: 16, fontWeight: "800" },
});
