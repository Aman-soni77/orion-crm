import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { Icon, IconName } from "../../design/Icon";

export function QuickActionButton({
  label,
  icon,
  badge,
  onPress,
}: {
  label: string;
  icon: IconName;
  badge?: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [styles.button, pressed && styles.pressed]}
    >
      <View style={styles.icon}>
        <Icon name={icon} size={16} color="#FFFFFF" />
      </View>
      <Text style={styles.label}>{label}</Text>
      {badge ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge}</Text>
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 14,
    paddingVertical: 10,
    paddingHorizontal: 12,
  },
  pressed: { opacity: 0.82 },
  icon: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: "#1D1E21",
    alignItems: "center",
    justifyContent: "center",
  },
  label: { fontSize: 13, fontWeight: "700", color: "#17181B" },
  badge: {
    backgroundColor: "#1D1E21",
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  badgeText: { color: "#F2A868", fontSize: 9, fontWeight: "800", letterSpacing: 0.4 },
});
