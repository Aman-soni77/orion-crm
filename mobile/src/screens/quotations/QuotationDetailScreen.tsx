import React, { useCallback, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { OrderRecord } from "../../api/orders";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { formatMoney, QuotationRecord, statusLabel } from "../../api/quotations";
import { useAuth } from "../../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "QuotationDetail">;

export function QuotationDetailScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const [quotation, setQuotation] = useState<QuotationRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [comment, setComment] = useState("");
  const [overallTotal, setOverallTotal] = useState("");
  const [linePrices, setLinePrices] = useState<Record<string, string>>({});
  const [lineDiscounts, setLineDiscounts] = useState<Record<string, string>>({});

  const load = useCallback(async () => {
    try {
      const row = await api<QuotationRecord>(`/api/quotations/${route.params.quotationId}`);
      setQuotation(row);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load quotation");
    }
  }, [route.params.quotationId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function act(path: string, body: unknown = {}) {
    if (!quotation) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api<QuotationRecord>(path, { method: "POST", body: JSON.stringify(body) });
      setQuotation(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  async function generatePdf(share: boolean) {
    if (!quotation) return;
    setBusy(true);
    setError(null);
    try {
      const next = await api<QuotationRecord>(`/api/quotations/${quotation.id}/pdf`, { method: "POST", body: "{}" });
      setQuotation(next);
      if (share && next.pdfUrl) await Linking.openURL(next.pdfUrl);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to generate PDF");
    } finally {
      setBusy(false);
    }
  }

  async function submitCounter() {
    if (!quotation) return;
    const lines = quotation.lineItems
      .map((line) => ({
        lineItemId: line.id,
        proposedUnitPrice: linePrices[line.id] ? Number(linePrices[line.id]) : undefined,
        proposedDiscountPercent: lineDiscounts[line.id] ? Number(lineDiscounts[line.id]) : undefined,
      }))
      .filter((line) => line.proposedUnitPrice != null || line.proposedDiscountPercent != null);
    await act(`/api/quotations/${quotation.id}/counter-offers`, {
      note: comment || undefined,
      onBehalfOfCustomer: user?.role !== "CUSTOMER_DEALER",
      overallProposedTotal: overallTotal ? Number(overallTotal) : undefined,
      lines: lines.length ? lines : undefined,
    });
  }

  if (error && !quotation) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  if (!quotation) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  const staff =
    user?.role === "SALES_EXECUTIVE" ||
    user?.role === "SALES_HEAD" ||
    user?.role === "REGIONAL_SALES_MANAGER" ||
    user?.role === "SUPER_ADMIN";
  const approver = user?.role === "SALES_HEAD" || user?.role === "DIRECTOR_MANAGEMENT" || user?.role === "SUPER_ADMIN";
  const canNegotiate = ["SENT", "NEGOTIATING", "APPROVED"].includes(quotation.status);
  const approvalReady =
    !quotation.requiresApproval ||
    (quotation.approvedAt != null &&
      quotation.approvedDiscountPercent != null &&
      quotation.maxDiscountPercent <= quotation.approvedDiscountPercent + 0.001);

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{quotation.quotationNumber}</Text>
        <Muted>
          {quotation.customer.companyName} · {statusLabel(quotation.status)} · version {quotation.currentVersion}
        </Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.total}>{formatMoney(quotation.currency, quotation.totalAmount)}</Text>
        <Muted>
          Subtotal {formatMoney(quotation.currency, quotation.subtotal)} · discount {quotation.discountPercent}% · max discount{" "}
          {quotation.maxDiscountPercent}%
        </Muted>
        {quotation.requiresApproval ? (
          <Muted>
            Discount approval {approvalReady ? "recorded" : "required"}
            {quotation.approvedDiscountPercent != null ? ` at ${quotation.approvedDiscountPercent}%` : ""}
          </Muted>
        ) : null}
        {quotation.approvalComment ? <Muted>Approval comment: {quotation.approvalComment}</Muted> : null}
        <Muted>Valid until {quotation.validUntil ? quotation.validUntil.slice(0, 10) : "not set"}</Muted>
        <Muted>Payment: {quotation.paymentTerms ?? "As agreed"}</Muted>
        <Muted>Delivery: {quotation.deliveryTerms ?? "As agreed"}</Muted>
        {quotation.notes ? <Text style={styles.body}>{quotation.notes}</Text> : null}
        {quotation.lead ? <Muted>Lead {quotation.lead.leadNumber}</Muted> : null}

        <Text style={styles.section}>Line items</Text>
        {quotation.lineItems.map((line) => (
          <View key={line.id} style={styles.card}>
            <Text style={styles.item}>{line.product.name}</Text>
            <Muted>
              {line.product.sku} · {line.product.spec}
            </Muted>
            <Muted>
              {line.quantity} {line.product.unit} × {line.unitPrice.toFixed(2)} · discount {line.discountPercent}% ·{" "}
              {formatMoney(quotation.currency, line.lineTotal)}
            </Muted>
          </View>
        ))}

        <Text style={styles.section}>Revision history</Text>
        {quotation.revisions.length === 0 ? <Muted>No price revisions yet.</Muted> : null}
        {quotation.revisions.map((revision) => (
          <View key={revision.id} style={styles.card}>
            <Text style={styles.item}>
              {revision.fieldName}: {revision.oldValue ?? "—"} → {revision.newValue ?? "—"}
            </Text>
            <Muted>
              {revision.changedBy.firstName} {revision.changedBy.lastName} · {new Date(revision.changedAt).toLocaleString()}
            </Muted>
            {revision.reason ? <Muted>{revision.reason}</Muted> : null}
          </View>
        ))}

        {quotation.approvals.length ? <Text style={styles.section}>Approval log</Text> : null}
        {quotation.approvals.map((approval) => (
          <View key={approval.id} style={styles.card}>
            <Text style={styles.item}>
              {approval.decision} by {approval.actor.firstName} {approval.actor.lastName}
            </Text>
            <Muted>
              Discount {approval.discountPercent}% · max line {approval.maxLineDiscountPercent}% · threshold {approval.thresholdPercent}%
            </Muted>
            <Muted>{new Date(approval.createdAt).toLocaleString()}</Muted>
            {approval.comment ? <Muted>{approval.comment}</Muted> : null}
          </View>
        ))}

        {quotation.counterOffers.length ? <Text style={styles.section}>Counter-offers</Text> : null}
        {quotation.counterOffers.map((offer) => (
          <View key={offer.id} style={styles.card}>
            <Text style={styles.item}>
              {offer.submittedBy.firstName} {offer.submittedBy.lastName}
            </Text>
            <Muted>{new Date(offer.createdAt).toLocaleString()}</Muted>
            {offer.overallProposedTotal != null ? <Muted>Proposed total {offer.overallProposedTotal}</Muted> : null}
            {offer.note ? <Muted>{offer.note}</Muted> : null}
          </View>
        ))}

        {quotation.order ? (
          <Button label={`Open order ${quotation.order.orderNumber}`} onPress={() => navigation.navigate("OrderDetail", { orderId: quotation.order!.id })} />
        ) : null}
        {staff && quotation.status === "ACCEPTED" && !quotation.order ? (
          <Button
            label="Convert to order"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              setError(null);
              try {
                const order = await api<OrderRecord>(`/api/orders/from-quotation/${quotation.id}`, { method: "POST", body: "{}" });
                navigation.navigate("OrderDetail", { orderId: order.id });
              } catch (err) {
                setError(err instanceof Error ? err.message : "Unable to convert quotation");
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}

        <Button label="Generate PDF" loading={busy} onPress={() => void generatePdf(false)} />
        <Button label="Share PDF" variant="secondary" loading={busy} onPress={() => void generatePdf(true)} />
        {quotation.pdfUrl ? (
          <Button label="Open stored PDF" variant="ghost" onPress={() => void Linking.openURL(quotation.pdfUrl!)} />
        ) : null}

        {staff && quotation.status === "DRAFT" && quotation.requiresApproval && !approvalReady ? (
          <Button
            label="Submit for approval"
            loading={busy}
            onPress={() => void act(`/api/quotations/${quotation.id}/submit-approval`)}
          />
        ) : null}
        {staff && quotation.status === "DRAFT" && approvalReady ? (
          <Button label="Send quotation" loading={busy} onPress={() => void act(`/api/quotations/${quotation.id}/send`)} />
        ) : null}
        {staff && quotation.status === "NEGOTIATING" && quotation.requiresApproval && !approvalReady ? (
          <Button
            label="Submit revised discount for approval"
            loading={busy}
            onPress={() => void act(`/api/quotations/${quotation.id}/submit-approval`)}
          />
        ) : null}
        {staff && quotation.status === "NEGOTIATING" && approvalReady ? (
          <Button label="Mark negotiated terms approved" loading={busy} onPress={() => void act(`/api/quotations/${quotation.id}/mark-approved`)} />
        ) : null}

        {approver && quotation.status === "PENDING_APPROVAL" ? (
          <View style={styles.card}>
            <Field label="Approval comment" value={comment} onChangeText={setComment} />
            <Button label="Approve discount" loading={busy} onPress={() => void act(`/api/quotations/${quotation.id}/approve`, { comment })} />
            <Button
              label="Reject discount"
              variant="secondary"
              loading={busy}
              onPress={() => void act(`/api/quotations/${quotation.id}/reject-approval`, { comment })}
            />
          </View>
        ) : null}

        {canNegotiate ? (
          <View style={styles.card}>
            <Text style={styles.section}>{user?.role === "CUSTOMER_DEALER" ? "Submit a counter-offer" : "Record customer counter-offer"}</Text>
            {quotation.lineItems.map((line) => (
              <View key={`offer-${line.id}`} style={{ gap: 6 }}>
                <Muted>{line.product.name}</Muted>
                <Field
                  label="Proposed unit price"
                  value={linePrices[line.id] ?? ""}
                  onChangeText={(value) => setLinePrices((current) => ({ ...current, [line.id]: value }))}
                  keyboardType="decimal-pad"
                />
                <Field
                  label="Proposed discount %"
                  value={lineDiscounts[line.id] ?? ""}
                  onChangeText={(value) => setLineDiscounts((current) => ({ ...current, [line.id]: value }))}
                  keyboardType="decimal-pad"
                />
              </View>
            ))}
            <Field label="Or overall proposed total" value={overallTotal} onChangeText={setOverallTotal} keyboardType="decimal-pad" />
            <Field label="Note" value={comment} onChangeText={setComment} />
            <Button label="Submit counter-offer" loading={busy} onPress={() => void submitCounter()} />
            <Button label="Accept quotation" variant="secondary" loading={busy} onPress={() => void act(`/api/quotations/${quotation.id}/accept`)} />
            <Button label="Reject quotation" variant="ghost" loading={busy} onPress={() => void act(`/api/quotations/${quotation.id}/reject`, { reason: comment })} />
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 48 },
  center: { alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  total: { fontSize: 20, fontWeight: "700", color: colors.navy },
  section: { fontSize: 16, fontWeight: "700", color: colors.ink, marginTop: 8 },
  body: { color: colors.steel, lineHeight: 20 },
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 6,
  },
  item: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
