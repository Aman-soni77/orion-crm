import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, StyleSheet, Text, View } from "react-native";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { FollowUpRecord } from "../../api/crm";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";

export function FollowUpListScreen() {
  const [rows, setRows] = useState<FollowUpRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      setRows(await api<FollowUpRecord[]>("/api/follow-ups?mine=true"));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load follow-ups");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function complete(id: string) {
    try {
      await api(`/api/follow-ups/${id}/complete`, { method: "PATCH" });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete follow-up");
    }
  }

  return (
    <Screen>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No open follow-ups.</Muted> : undefined}
        renderItem={({ item }) => (
          <View style={styles.card}>
            <Text style={styles.name}>{item.note}</Text>
            <Muted>
              Due {new Date(item.dueAt).toLocaleDateString()}
              {item.customer ? ` · ${item.customer.companyName}` : ""}
              {item.overdue ? " · overdue" : ""}
            </Muted>
            <Button label="Mark done" variant="secondary" onPress={() => void complete(item.id)} />
          </View>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  list: { padding: spacing.md },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    marginBottom: 10,
    gap: 8,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger, padding: spacing.md },
});
