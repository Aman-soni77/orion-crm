import React, { useCallback, useState } from "react";
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { InvoiceRecord, label, money } from "../../api/orders";
import { Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "InvoiceList">;

export function InvoiceListScreen({ navigation, route }: Props) {
  const outstanding = route.params?.outstanding === true;
  const [rows, setRows] = useState<InvoiceRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setRows(await api<InvoiceRecord[]>(outstanding ? "/api/invoices/outstanding" : "/api/invoices"));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoices");
    } finally {
      setLoading(false);
    }
  }, [outstanding]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{outstanding ? "Outstanding balances" : "Invoices"}</Text>
        {loading ? <ActivityIndicator color={colors.navy} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {!loading && rows.length === 0 ? <Muted>No invoices to show.</Muted> : null}
        {rows.map((invoice) => (
          <Pressable key={invoice.id} style={styles.card} onPress={() => navigation.navigate("InvoiceDetail", { invoiceId: invoice.id })}>
            <Text style={styles.name}>{invoice.invoiceNumber}</Text>
            <Muted>
              {invoice.customerName ?? invoice.orderNumber} · {label(invoice.paymentStatus)}
            </Muted>
            <Muted>
              {money(invoice.currency, invoice.totalAmount)} · due {money(invoice.currency, invoice.amountDue)}
            </Muted>
          </Pressable>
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
