import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Icon, IconName } from "../../design/Icon";
import { PressableScale } from "../../design/PressableScale";

export type MenuTone = {
  bg: string;
  fg: string;
};

export function MenuTile({
  label,
  icon,
  tone,
  badge,
  width,
  onPress,
}: {
  label: string;
  icon: IconName;
  tone: MenuTone;
  badge?: number;
  width: number;
  onPress: () => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      onPress={onPress}
      style={[styles.tile, { width }]}
    >
      {badge && badge > 0 ? (
        <View style={styles.badge}>
          <Text style={styles.badgeText}>{badge > 99 ? "99+" : String(badge)}</Text>
        </View>
      ) : null}
      <View style={[styles.chip, { backgroundColor: tone.bg }]}>
        <Icon name={icon} size={20} color={tone.fg} />
      </View>
      <Text style={styles.label} numberOfLines={2}>
        {label}
      </Text>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  tile: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 16,
    minHeight: 108,
    paddingHorizontal: 8,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  chip: {
    width: 40,
    height: 40,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
  },
  label: {
    color: "#17181B",
    fontSize: 12,
    lineHeight: 15,
    fontWeight: "700",
    textAlign: "center",
  },
  badge: {
    position: "absolute",
    top: 8,
    right: 8,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: "#C4453B",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 4,
  },
  badgeText: { color: "#FFFFFF", fontSize: 10, fontWeight: "800" },
});
