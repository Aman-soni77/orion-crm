import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { label, ProductionJobRow } from "../../api/orders";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "ProductionBoard">;

export function ProductionBoardScreen({ navigation }: Props) {
  const { user } = useAuth();
  const [rows, setRows] = useState<ProductionJobRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const canUpdate = user?.role === "OPERATIONS_TEAM" || user?.role === "SUPER_ADMIN";

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<ProductionJobRow[]>("/api/production-jobs"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load production jobs");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function update(id: string, status: "IN_PROGRESS" | "COMPLETED") {
    setBusyId(id);
    setError(null);
    try {
      await api(`/api/production-jobs/${id}`, { method: "PATCH", body: JSON.stringify({ status }) });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update job");
    } finally {
      setBusyId(null);
    }
  }

  const columns: ProductionJobRow["status"][] = ["QUEUED", "IN_PROGRESS", "COMPLETED"];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Production jobs</Text>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {columns.map((status) => (
          <View key={status} style={{ gap: 8 }}>
            <Text style={styles.section}>{label(status)}</Text>
            {rows.filter((row) => row.status === status).length === 0 ? <Muted>None</Muted> : null}
            {rows
              .filter((row) => row.status === status)
              .map((job) => (
                <View key={job.id} style={styles.card}>
                  <Text style={styles.name}>{job.jobNumber}</Text>
                  <Muted>
                    {job.order.orderNumber} · {job.line.productName ?? job.line.productSku} · {job.quantity}
                  </Muted>
                  {job.notes ? <Muted>{job.notes}</Muted> : null}
                  <Button label="Open order" variant="ghost" onPress={() => navigation.navigate("OrderDetail", { orderId: job.order.id })} />
                  {canUpdate && job.status === "QUEUED" ? (
                    <Button label="Start job" loading={busyId === job.id} onPress={() => void update(job.id, "IN_PROGRESS")} />
                  ) : null}
                  {canUpdate && job.status === "IN_PROGRESS" ? (
                    <Button label="Complete job" loading={busyId === job.id} onPress={() => void update(job.id, "COMPLETED")} />
                  ) : null}
                </View>
              ))}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { fontWeight: "700", color: colors.ink, marginTop: 8 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  name: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
