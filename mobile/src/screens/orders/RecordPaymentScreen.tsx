import React, { useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { InvoiceRecord } from "../../api/orders";
import { Button, Chip, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "RecordPayment">;

const METHODS = [
  { id: "BANK_TRANSFER", label: "Bank transfer" },
  { id: "CHEQUE", label: "Cheque" },
  { id: "UPI", label: "UPI" },
];

export function RecordPaymentScreen({ route, navigation }: Props) {
  const [amount, setAmount] = useState("");
  const [method, setMethod] = useState("BANK_TRANSFER");
  const [reference, setReference] = useState("");
  const [paidAt, setPaidAt] = useState(new Date().toISOString().slice(0, 10));
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const invoice = await api<InvoiceRecord>(`/api/invoices/${route.params.invoiceId}/payments`, {
        method: "POST",
        body: JSON.stringify({
          amount: Number(amount),
          method,
          reference: reference || undefined,
          paidAt,
          notes: notes || undefined,
        }),
      });
      navigation.replace("InvoiceDetail", { invoiceId: invoice.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record payment");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Record payment</Text>
        <Muted>Partial payments reduce the running balance due.</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Field label="Amount received" value={amount} onChangeText={setAmount} keyboardType="decimal-pad" />
        <Field label="Date (YYYY-MM-DD)" value={paidAt} onChangeText={setPaidAt} />
        <View style={styles.row}>
          {METHODS.map((item) => (
            <Chip key={item.id} label={item.label} selected={method === item.id} onPress={() => setMethod(item.id)} />
          ))}
        </View>
        <Field label="Reference number" value={reference} onChangeText={setReference} />
        <Field label="Notes" value={notes} onChangeText={setNotes} />
        <Button label="Save payment" loading={saving} disabled={!amount} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  error: { color: colors.danger },
});
