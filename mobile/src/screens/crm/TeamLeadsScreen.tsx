import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { LeadRecord } from "../../api/crm";
import { Chip, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "TeamLeads">;

export function TeamLeadsScreen({ navigation }: Props) {
  const [rows, setRows] = useState<LeadRecord[]>([]);
  const [territories, setTerritories] = useState<{ id: string; name: string }[]>([]);
  const [territoryId, setTerritoryId] = useState<string | undefined>();
  const [status, setStatus] = useState<string | undefined>();
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (territoryId) params.set("territoryId", territoryId);
      if (status) params.set("status", status);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const [leads, territoryRows] = await Promise.all([
        api<LeadRecord[]>(`/api/leads${suffix}`),
        api<{ id: string; name: string }[]>("/api/directory/territories"),
      ]);
      setRows(leads);
      setTerritories(territoryRows);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load team leads");
    } finally {
      setLoading(false);
    }
  }, [territoryId, status]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={styles.filters}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          <Chip label="All territories" selected={!territoryId} onPress={() => setTerritoryId(undefined)} />
          {territories.map((territory) => (
            <Chip key={territory.id} label={territory.name} selected={territoryId === territory.id} onPress={() => setTerritoryId(territory.id)} />
          ))}
        </ScrollView>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
          {["NEW", "ASSIGNED", "IN_PROGRESS", "CONVERTED", "LOST"].map((item) => (
            <Chip key={item} label={item.replaceAll("_", " ")} selected={status === item} onPress={() => setStatus(status === item ? undefined : item)} />
          ))}
        </ScrollView>
      </View>
      {loading ? <ActivityIndicator color={colors.navy} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No team leads match these filters.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate("LeadDetail", { leadId: item.id })}>
            <Text style={styles.name}>{item.title ?? item.leadNumber}</Text>
            <Muted>
              {item.status.replaceAll("_", " ")} · {item.territory?.name ?? "No territory"}
            </Muted>
            <Muted>{item.assignedSalesperson ? `${item.assignedSalesperson.firstName} ${item.assignedSalesperson.lastName}` : "Unassigned"}</Muted>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  filters: { paddingHorizontal: spacing.md, paddingTop: spacing.sm, gap: 8 },
  chips: { gap: 8 },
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
