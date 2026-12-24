import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Role } from "../../api/client";

const LABELS: Record<Role, string> = {
  SUPER_ADMIN: "SUPER ADMIN",
  DIRECTOR_MANAGEMENT: "DIRECTOR",
  SALES_HEAD: "SALES HEAD",
  REGIONAL_SALES_MANAGER: "REGIONAL MANAGER",
  SALES_EXECUTIVE: "SALES",
  TECHNICAL_TEAM: "TECHNICAL",
  ACCOUNTS_TEAM: "ACCOUNTS",
  OPERATIONS_TEAM: "OPERATIONS",
  CUSTOMER_DEALER: "DEALER",
};

export function roleBadgeLabel(role: Role) {
  return LABELS[role];
}

export function RoleBadge({ role, label }: { role: Role; label?: string }) {
  const text = label ?? roleBadgeLabel(role);
  return (
    <View style={styles.badge} accessibilityRole="text" accessibilityLabel={text}>
      <View style={styles.dot} />
      <Text style={styles.label}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "#1D1E21",
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: "#E8792F" },
  label: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
});
