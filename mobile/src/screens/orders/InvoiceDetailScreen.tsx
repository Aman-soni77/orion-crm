import React, { useCallback, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { InvoiceRecord, label, money } from "../../api/orders";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "InvoiceDetail">;

export function InvoiceDetailScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const [invoice, setInvoice] = useState<InvoiceRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canPay = user?.role === "ACCOUNTS_TEAM" || user?.role === "DIRECTOR_MANAGEMENT" || user?.role === "SUPER_ADMIN";

  const load = useCallback(async () => {
    try {
      setInvoice(await api<InvoiceRecord>(`/api/invoices/${route.params.invoiceId}`));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load invoice");
    }
  }, [route.params.invoiceId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  if (error && !invoice) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }
  if (!invoice) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{invoice.invoiceNumber}</Text>
        <Muted>
          {invoice.customerName ?? "Customer"} · {label(invoice.paymentStatus)}
        </Muted>
        <Text style={styles.total}>{money(invoice.currency, invoice.totalAmount)}</Text>
        <Muted>
          Paid {money(invoice.currency, invoice.amountPaid)} · due {money(invoice.currency, invoice.amountDue)}
        </Muted>
        {invoice.lines.map((line) => (
          <View key={line.id} style={styles.card}>
            <Text style={styles.name}>{line.productName ?? "Line"}</Text>
            <Muted>
              {line.quantity} × {line.unitPrice.toFixed(2)} · {money(invoice.currency, line.lineTotal)}
            </Muted>
          </View>
        ))}
        {invoice.payments.map((payment) => (
          <View key={payment.id} style={styles.card}>
            <Text style={styles.name}>
              {money(invoice.currency, payment.amount)} · {label(payment.method)}
            </Text>
            <Muted>
              {payment.reference ?? "No reference"}
              {payment.paidAt ? ` · ${new Date(payment.paidAt).toLocaleDateString()}` : ""}
            </Muted>
          </View>
        ))}
        <Button
          label="Generate invoice PDF"
          onPress={async () => {
            try {
              const next = await api<InvoiceRecord>(`/api/invoices/${invoice.id}/pdf`, { method: "POST", body: "{}" });
              setInvoice(next);
              if (next.pdfUrl) await Linking.openURL(next.pdfUrl);
            } catch (err) {
              setError(err instanceof Error ? err.message : "Unable to generate PDF");
            }
          }}
        />
        {invoice.pdfUrl ? <Button label="Download invoice" variant="secondary" onPress={() => void Linking.openURL(invoice.pdfUrl!)} /> : null}
        {canPay && invoice.amountDue > 0 ? (
          <Button label="Record payment" onPress={() => navigation.navigate("RecordPayment", { invoiceId: invoice.id })} />
        ) : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  center: { alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  total: { fontSize: 20, fontWeight: "700", color: colors.navy },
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
