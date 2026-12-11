import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { PerformanceReport } from "../../api/crm";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

export function PerformanceScreen() {
  const [report, setReport] = useState<PerformanceReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      api<PerformanceReport>("/api/reports/sales-performance")
        .then(setReport)
        .catch((err: Error) => setError(err.message));
    }, []),
  );

  if (error) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  if (!report) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Sales performance</Text>
        <View style={styles.card}>
          <Text style={styles.metric}>{report.totals.visitsDone} visits done</Text>
          <Text style={styles.metric}>{report.totals.leadsConverted} leads converted</Text>
        </View>
        <Text style={styles.section}>By salesperson</Text>
        {report.bySalesperson.map((row) => (
          <View key={row.salesperson.id} style={styles.card}>
            <Text style={styles.name}>
              {row.salesperson.firstName} {row.salesperson.lastName}
            </Text>
            <Muted>
              {row.visitsDone} visits · {row.leadsConverted} converted
            </Muted>
          </View>
        ))}
        <Text style={styles.section}>By territory</Text>
        {report.byTerritory.map((row) => (
          <View key={row.territory.id} style={styles.card}>
            <Text style={styles.name}>{row.territory.name}</Text>
            <Muted>
              {row.visitsDone} visits · {row.leadsConverted} converted
            </Muted>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  center: { alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { marginTop: 8, fontSize: 18, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  metric: { fontSize: 18, fontWeight: "700", color: colors.navy },
  name: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
