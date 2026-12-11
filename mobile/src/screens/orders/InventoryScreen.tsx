import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { InventoryRow } from "../../api/orders";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

export function InventoryScreen() {
  const [rows, setRows] = useState<InventoryRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      api<InventoryRow[]>("/api/inventory")
        .then((data) => {
          if (active) setRows(data);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Unable to load stock");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Stock availability</Text>
        <Muted>Free quantity is available stock minus reserved stock.</Muted>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && !error && rows.length === 0 ? <Muted>No stock records yet.</Muted> : null}
        {rows.map((row) => (
          <View key={row.id} style={styles.card}>
            <Text style={styles.name}>{row.product.name}</Text>
            <Muted>{row.product.sku}</Muted>
            <Muted>
              Available {row.availableQty} · reserved {row.reservedQty} · free {row.freeQty} {row.product.unit}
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
