import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { label, PipelineRow } from "../../api/orders";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

export function OrderPipelineScreen() {
  const [rows, setRows] = useState<PipelineRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      api<PipelineRow[]>("/api/orders/pipeline")
        .then((data) => {
          if (active) setRows(data);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Unable to load pipeline");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  const totalCount = rows.reduce((sum, row) => sum + row.count, 0);
  const totalValue = rows.reduce((sum, row) => sum + row.value, 0);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Order pipeline</Text>
        <Muted>
          {totalCount} orders · INR {totalValue.toFixed(2)}
        </Muted>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {rows.map((row) => (
          <View key={row.status} style={styles.card}>
            <Text style={styles.name}>{label(row.status)}</Text>
            <Muted>
              {row.count} orders · INR {row.value.toFixed(2)}
            </Muted>
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  name: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
