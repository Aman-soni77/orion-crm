import React, { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { CustomerRecord, LeadRecord } from "../../api/crm";
import { PriceSuggestion, QuotationRecord } from "../../api/quotations";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "CreateQuotation">;

interface DraftLine {
  productId: string;
  name: string;
  quantity: string;
  unitPrice: string;
  discountPercent: string;
}

function defaultValidity() {
  const date = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  return date.toISOString().slice(0, 10);
}

export function CreateQuotationScreen({ navigation, route }: Props) {
  const [step, setStep] = useState(route.params.customerId ? 2 : 1);
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [leads, setLeads] = useState<LeadRecord[]>([]);
  const [products, setProducts] = useState<PriceSuggestion[]>([]);
  const [customerId, setCustomerId] = useState(route.params.customerId ?? "");
  const [leadId, setLeadId] = useState(route.params.leadId ?? "");
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [discountPercent, setDiscountPercent] = useState("0");
  const [validUntil, setValidUntil] = useState(defaultValidity());
  const [paymentTerms, setPaymentTerms] = useState("50% advance, balance against delivery");
  const [deliveryTerms, setDeliveryTerms] = useState("Ex-works, 2–3 weeks");
  const [notes, setNotes] = useState("");
  const [threshold, setThreshold] = useState(10);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const customer = customers.find((item) => item.id === customerId);

  useEffect(() => {
    void (async () => {
      try {
        const [customerRows, leadRows, productRows, rule] = await Promise.all([
          api<CustomerRecord[]>("/api/customers"),
          api<LeadRecord[]>("/api/leads"),
          api<PriceSuggestion[]>("/api/quotations/price-suggestions"),
          api<{ thresholdPercent: number }>("/api/quotations/approval-rule"),
        ]);
        setCustomers(customerRows);
        setLeads(leadRows);
        setProducts(productRows);
        setThreshold(rule.thresholdPercent);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Unable to start quotation");
      }
    })();
  }, []);

  const customerLeads = useMemo(
    () => leads.filter((lead) => !customerId || lead.customer?.id === customerId),
    [leads, customerId],
  );

  const needsApproval = useMemo(() => {
    const overall = Number(discountPercent) || 0;
    const lineOver = lines.some((line) => (Number(line.discountPercent) || 0) > threshold);
    return lineOver || overall > threshold;
  }, [discountPercent, lines, threshold]);

  function addProduct(product: PriceSuggestion) {
    setLines((current) => [
      ...current,
      {
        productId: product.id,
        name: product.name,
        quantity: String(product.minOrderQty ?? 50),
        unitPrice: String(product.suggestedUnitPrice ?? 0),
        discountPercent: "0",
      },
    ]);
  }

  function updateLine(index: number, patch: Partial<DraftLine>) {
    setLines((current) => current.map((line, lineIndex) => (lineIndex === index ? { ...line, ...patch } : line)));
  }

  async function saveDraft(then: "detail" | "approval" | "send") {
    setSaving(true);
    setError(null);
    try {
      const created = await api<QuotationRecord>("/api/quotations", {
        method: "POST",
        body: JSON.stringify({
          customerId,
          leadId: leadId || null,
          validUntil,
          paymentTerms,
          deliveryTerms,
          notes: notes || null,
          discountPercent: Number(discountPercent) || 0,
          lineItems: lines.map((line) => ({
            productId: line.productId,
            quantity: Number(line.quantity),
            unitPrice: Number(line.unitPrice),
            discountPercent: Number(line.discountPercent) || 0,
          })),
        }),
      });

      let next = created;
      if (then === "approval" || (then === "send" && created.requiresApproval && !created.approvedAt)) {
        next = await api<QuotationRecord>(`/api/quotations/${created.id}/submit-approval`, { method: "POST", body: "{}" });
      } else if (then === "send") {
        next = await api<QuotationRecord>(`/api/quotations/${created.id}/send`, { method: "POST", body: "{}" });
      }
      navigation.replace("QuotationDetail", { quotationId: next.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save quotation");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Create quotation</Text>
        <Muted>Step {step} of 4 · saved as a draft before it is sent</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}

        {step === 1 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Pick customer</Text>
            {customers.map((item) => (
              <Pressable
                key={item.id}
                style={[styles.card, customerId === item.id && styles.selected]}
                onPress={() => {
                  setCustomerId(item.id);
                  setLeadId("");
                }}
              >
                <Text style={styles.item}>{item.companyName}</Text>
                <Muted>{item.city ?? "City not set"}</Muted>
              </Pressable>
            ))}
            <Button label="Continue" disabled={!customerId} onPress={() => setStep(2)} />
          </View>
        ) : null}

        {step === 2 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Add products</Text>
            <Muted>{customer ? customer.companyName : "Selected customer"}</Muted>
            {customerLeads.length ? <Muted>Optional lead</Muted> : null}
            {customerLeads.map((lead) => (
              <Pressable
                key={lead.id}
                style={[styles.card, leadId === lead.id && styles.selected]}
                onPress={() => setLeadId(leadId === lead.id ? "" : lead.id)}
              >
                <Text style={styles.item}>{lead.title ?? lead.leadNumber}</Text>
                <Muted>{lead.leadNumber}</Muted>
              </Pressable>
            ))}
            {products.map((product) => (
              <Pressable key={product.id} style={styles.card} onPress={() => addProduct(product)}>
                <Text style={styles.item}>{product.name}</Text>
                <Muted>
                  {product.sku} · {product.spec}
                  {product.suggestedUnitPrice != null ? ` · suggested ${product.suggestedUnitPrice.toFixed(2)}` : ""}
                </Muted>
              </Pressable>
            ))}
            {lines.map((line, index) => (
              <View key={`${line.productId}-${index}`} style={styles.card}>
                <Text style={styles.item}>{line.name}</Text>
                <Field label="Quantity" value={line.quantity} onChangeText={(value) => updateLine(index, { quantity: value })} keyboardType="decimal-pad" />
                <Field label="Unit price" value={line.unitPrice} onChangeText={(value) => updateLine(index, { unitPrice: value })} keyboardType="decimal-pad" />
                <Field
                  label="Discount %"
                  value={line.discountPercent}
                  onChangeText={(value) => updateLine(index, { discountPercent: value })}
                  keyboardType="decimal-pad"
                />
                <Button label="Remove" variant="ghost" onPress={() => setLines((current) => current.filter((_, lineIndex) => lineIndex !== index))} />
              </View>
            ))}
            <Button label="Back" variant="secondary" onPress={() => setStep(1)} />
            <Button label="Continue" disabled={!lines.length} onPress={() => setStep(3)} />
          </View>
        ) : null}

        {step === 3 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Terms</Text>
            <Field label="Overall discount %" value={discountPercent} onChangeText={setDiscountPercent} keyboardType="decimal-pad" />
            <Field label="Valid until (YYYY-MM-DD)" value={validUntil} onChangeText={setValidUntil} />
            <Field label="Payment terms" value={paymentTerms} onChangeText={setPaymentTerms} />
            <Field label="Delivery terms" value={deliveryTerms} onChangeText={setDeliveryTerms} />
            <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
            <Button label="Back" variant="secondary" onPress={() => setStep(2)} />
            <Button label="Review" onPress={() => setStep(4)} />
          </View>
        ) : null}

        {step === 4 ? (
          <View style={styles.block}>
            <Text style={styles.section}>Review</Text>
            <Muted>{customer?.companyName ?? customerId}</Muted>
            {lines.map((line, index) => (
              <View key={`${line.productId}-review-${index}`} style={styles.card}>
                <Text style={styles.item}>{line.name}</Text>
                <Muted>
                  {line.quantity} × {line.unitPrice} · discount {line.discountPercent || "0"}%
                </Muted>
              </View>
            ))}
            <Muted>Overall discount {discountPercent || "0"}%</Muted>
            <Muted>Valid until {validUntil}</Muted>
            <Muted>{paymentTerms}</Muted>
            <Muted>{deliveryTerms}</Muted>
            {needsApproval ? (
              <Muted>A line or overall discount is above {threshold}%. A Sales Head or Director must approve before this can be sent.</Muted>
            ) : (
              <Muted>Discount is within the approval threshold.</Muted>
            )}
            <Button label="Back" variant="secondary" onPress={() => setStep(3)} />
            <Button label="Save draft" loading={saving} onPress={() => void saveDraft("detail")} />
            {needsApproval ? (
              <Button label="Submit for approval" variant="secondary" loading={saving} onPress={() => void saveDraft("approval")} />
            ) : (
              <Button label="Save and send" variant="secondary" loading={saving} onPress={() => void saveDraft("send")} />
            )}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 48 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { fontSize: 18, fontWeight: "700", color: colors.ink },
  block: { gap: spacing.sm },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  selected: { borderColor: colors.navy },
  item: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
