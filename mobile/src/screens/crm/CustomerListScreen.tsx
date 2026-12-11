import React, { useCallback, useState } from "react";
import { ActivityIndicator, FlatList, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { CustomerRecord } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "CustomerList">;

export function CustomerListScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [q, setQ] = useState("");
  const [rows, setRows] = useState<CustomerRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const canWrite = user?.role === "SALES_EXECUTIVE" || user?.role === "REGIONAL_SALES_MANAGER" || user?.role === "SALES_HEAD" || user?.role === "SUPER_ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const suffix = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : "";
      setRows(await api<CustomerRecord[]>(`/api/customers${suffix}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load customers");
    } finally {
      setLoading(false);
    }
  }, [q]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <View style={styles.header}>
        <TextInput
          value={q}
          onChangeText={setQ}
          placeholder="Search company, city, or phone"
          placeholderTextColor={colors.muted}
          style={styles.search}
          onSubmitEditing={() => void load()}
        />
        {canWrite ? <Button label="Add customer" onPress={() => navigation.navigate("CustomerForm", {})} /> : null}
      </View>
      {loading ? <ActivityIndicator color={colors.navy} style={{ marginTop: 24 }} /> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <FlatList
        data={rows}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={!loading ? <Muted>No customers in your scope.</Muted> : undefined}
        renderItem={({ item }) => (
          <Pressable style={styles.card} onPress={() => navigation.navigate("CustomerDetail", { customerId: item.id })}>
            <Text style={styles.name}>{item.companyName}</Text>
            <Muted>
              {item.type} · {item.city ?? "City not set"}
            </Muted>
            <Muted>{item.assignedSalesperson ? `${item.assignedSalesperson.firstName} ${item.assignedSalesperson.lastName}` : "Unassigned"}</Muted>
          </Pressable>
        )}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: { padding: spacing.md, gap: spacing.sm },
  search: {
    borderWidth: 1,
    borderColor: colors.line,
    backgroundColor: colors.card,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: colors.ink,
  },
  list: { padding: spacing.md, gap: 10 },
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
  error: { color: colors.danger, paddingHorizontal: spacing.md },
});
