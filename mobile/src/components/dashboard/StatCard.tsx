import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { Icon, IconName } from "../../design/Icon";

export function StatCard({
  label,
  value,
  icon,
  warning,
  caption,
}: {
  label: string;
  value: string;
  icon: IconName;
  warning?: boolean;
  caption?: string;
}) {
  return (
    <View style={[styles.card, warning && styles.warningCard]}>
      <View style={[styles.icon, warning && styles.warningIcon]}>
        <Icon name={icon} size={16} color={warning ? "#CC7A3E" : "#E8792F"} />
      </View>
      <Text style={styles.value}>{value}</Text>
      <Text style={styles.label}>{label}</Text>
      {caption ? <Text style={styles.caption}>{caption}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    flexGrow: 1,
    flexBasis: 150,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 16,
    padding: 16,
    gap: 6,
    minHeight: 118,
  },
  warningCard: { backgroundColor: "#FFFCF8" },
  icon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#FCEBDD",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 4,
  },
  warningIcon: { backgroundColor: "#FFF2E0" },
  value: { fontSize: 28, lineHeight: 32, fontWeight: "800", color: "#17181B" },
  label: { fontSize: 13, lineHeight: 17, fontWeight: "600", color: "#6B6B6E" },
  caption: { fontSize: 11, lineHeight: 14, color: "#8E8E91" },
});
