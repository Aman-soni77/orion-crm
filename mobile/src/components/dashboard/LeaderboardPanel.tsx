import React from "react";
import { StyleSheet, Text, View } from "react-native";

export type LeaderboardRow = {
  id: string;
  name: string;
  deals: number;
};

export function LeaderboardPanel({ rows }: { rows: LeaderboardRow[] }) {
  return (
    <View style={styles.panel}>
      <View style={styles.header}>
        <View>
          <Text style={styles.kicker}>TEAM LEADERBOARD</Text>
          <Text style={styles.sub}>Converted leads from dashboard figures</Text>
        </View>
        <View style={styles.badge}>
          <Text style={styles.badgeText}>SALES HEAD VIEW</Text>
        </View>
      </View>
      {rows.length ? (
        rows.map((row, index) => (
          <View key={row.id} style={styles.row}>
            <Text style={styles.rank}>{index + 1}</Text>
            <Text style={styles.name}>{row.name}</Text>
            <Text style={styles.deals}>{row.deals === 1 ? "1 lead" : `${row.deals} leads`}</Text>
          </View>
        ))
      ) : (
        <Text style={styles.empty}>No salesperson figures in this scope.</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  panel: {
    backgroundColor: "#17181B",
    borderRadius: 16,
    padding: 18,
    gap: 12,
    minHeight: 220,
  },
  header: { flexDirection: "row", justifyContent: "space-between", gap: 8, alignItems: "flex-start" },
  kicker: { color: "#F2A868", fontSize: 11, fontWeight: "800", letterSpacing: 1.1 },
  sub: { color: "#B9BCC3", fontSize: 12, marginTop: 4 },
  badge: { backgroundColor: "#1D1E21", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  badgeText: { color: "#F2A868", fontSize: 9, fontWeight: "800", letterSpacing: 0.4 },
  row: { flexDirection: "row", alignItems: "center", gap: 10 },
  rank: { color: "#F2A868", width: 16, fontWeight: "800" },
  name: { color: "#FFFFFF", flex: 1, fontSize: 14, fontWeight: "600" },
  deals: { color: "#B9BCC3", fontSize: 12 },
  empty: { color: "#B9BCC3", fontSize: 13 },
});
