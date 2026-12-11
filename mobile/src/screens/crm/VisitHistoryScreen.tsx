import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { VisitRecord } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "VisitHistory">;

export function VisitHistoryScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [rows, setRows] = useState<VisitRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      const mine = user?.role === "SALES_EXECUTIVE" ? "?mine=true" : "";
      api<VisitRecord[]>(`/api/visits${mine}`)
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
    }, [user?.role]),
  );

  return (
    <Screen>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No visits recorded yet.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate("VisitSession", { visitId: item.id })}>
            <Text style={styles.name}>{item.customer.companyName}</Text>
            <Muted>
              {item.status} · {item.salesperson.firstName} {item.salesperson.lastName}
            </Muted>
            <Muted>{item.checkInAt ? new Date(item.checkInAt).toLocaleString() : "Not checked in"}</Muted>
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
