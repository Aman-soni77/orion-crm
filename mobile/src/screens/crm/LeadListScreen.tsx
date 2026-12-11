import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { LeadRecord } from "../../api/crm";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "LeadList">;

export function LeadListScreen({ route, navigation }: Props) {
  const [rows, setRows] = useState<LeadRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const mine = route.params?.mine;

  useFocusEffect(
    useCallback(() => {
      let active = true;
      setLoading(true);
      api<LeadRecord[]>(`/api/leads${mine ? "?mine=true" : ""}`)
        .then((data) => {
          if (active) setRows(data);
        })
        .catch((err: Error) => {
          if (active) setError(err.message);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [mine]),
  );

  return (
    <Screen>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No leads in this view.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate("LeadDetail", { leadId: item.id })}>
            <Text style={styles.name}>{item.title ?? item.customer?.companyName ?? item.leadNumber}</Text>
            <Muted>
              {item.leadNumber} · {item.status.replaceAll("_", " ")} · {item.source}
            </Muted>
            <Muted>{item.assignedSalesperson ? `${item.assignedSalesperson.firstName} ${item.assignedSalesperson.lastName}` : "Unassigned"}</Muted>
          </Pressable>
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
    gap: 4,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger, padding: spacing.md },
});
