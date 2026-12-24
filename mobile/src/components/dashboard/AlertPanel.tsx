import React from "react";
import { StyleSheet, Text, View } from "react-native";

export type AlertItem = {
  id: string;
  title: string;
  body: string;
  tone: "error" | "warning" | "neutral";
};

const DOT = {
  error: "#C4453B",
  warning: "#E8792F",
  neutral: "#8E9199",
};

export function AlertPanel({ items }: { items: AlertItem[] }) {
  return (
    <View style={styles.panel}>
      <Text style={styles.kicker}>SYSTEM ALERTS</Text>
      {items.length ? (
        items.map((item) => (
          <View key={item.id} style={styles.row}>
            <View style={[styles.dot, { backgroundColor: DOT[item.tone] }]} />
            <View style={styles.copy}>
              <Text style={styles.title}>{item.title}</Text>
              <Text style={styles.body}>{item.body}</Text>
            </View>
          </View>
        ))
      ) : (
        <Text style={styles.empty}>No notifications right now.</Text>
      )}
      <Text style={styles.todo}>
        Low-stock, dealer-approval, and report-ready alerts are not available from the current API.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#17181B",
    borderRadius: 16,
    padding: 18,
    gap: 14,
    minHeight: 220,
  },
  kicker: { color: "#F2A868", fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  row: { flexDirection: "row", gap: 10, alignItems: "flex-start" },
  dot: { width: 8, height: 8, borderRadius: 4, marginTop: 5 },
  copy: { flex: 1, gap: 2 },
  title: { color: "#FFFFFF", fontSize: 14, fontWeight: "700" },
  body: { color: "#B9BCC3", fontSize: 12, lineHeight: 16 },
  empty: { color: "#B9BCC3", fontSize: 13 },
  todo: { color: "#8E9199", fontSize: 11, lineHeight: 15, marginTop: 4 },
});
