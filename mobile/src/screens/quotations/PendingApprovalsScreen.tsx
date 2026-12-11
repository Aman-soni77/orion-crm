import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { formatMoney, QuotationRecord } from "../../api/quotations";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "PendingApprovals">;

export function PendingApprovalsScreen({ navigation }: Props) {
  const [rows, setRows] = useState<QuotationRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [comments, setComments] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<QuotationRecord[]>("/api/quotations/pending-approvals"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load approvals");
    } finally {
      setLoading(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function decide(id: string, action: "approve" | "reject-approval") {
    setBusyId(id);
    setError(null);
    try {
      await api(`/api/quotations/${id}/${action}`, {
        method: "POST",
        body: JSON.stringify({ comment: comments[id] || undefined }),
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record decision");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Pending approvals</Text>
        <Muted>Discounts above the configured threshold wait here for a Sales Head or Director.</Muted>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && rows.length === 0 ? <Muted>No quotations are waiting for approval.</Muted> : null}
        {rows.map((item) => (
          <View key={item.id} style={styles.card}>
            <Pressable onPress={() => navigation.navigate("QuotationDetail", { quotationId: item.id })}>
              <Text style={styles.name}>{item.quotationNumber}</Text>
              <Muted>
                {item.customer.companyName} · max discount {item.maxDiscountPercent}%
              </Muted>
              <Muted>
                {formatMoney(item.currency, item.totalAmount)} · {item.createdBy.firstName} {item.createdBy.lastName}
              </Muted>
            </Pressable>
            <Field
              label="Comment"
              value={comments[item.id] ?? ""}
              onChangeText={(value) => setComments((current) => ({ ...current, [item.id]: value }))}
            />
            <Button label="Approve" loading={busyId === item.id} onPress={() => void decide(item.id, "approve")} />
            <Button
              label="Reject"
              variant="secondary"
              loading={busyId === item.id}
              onPress={() => void decide(item.id, "reject-approval")}
            />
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
    gap: 8,
  },
  name: { fontSize: 16, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
