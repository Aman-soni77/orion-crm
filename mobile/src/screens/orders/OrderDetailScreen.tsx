import React, { useCallback, useState } from "react";
import { ActivityIndicator, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { label, money, OrderRecord } from "../../api/orders";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "OrderDetail">;

export function OrderDetailScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    try {
      setOrder(await api<OrderRecord>(`/api/orders/${route.params.orderId}`));
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load order");
    }
  }, [route.params.orderId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function act(path: string, body: unknown = {}, method = "POST") {
    setBusy(true);
    setError(null);
    try {
      setOrder(await api<OrderRecord>(path, { method, body: JSON.stringify(body) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed");
    } finally {
      setBusy(false);
    }
  }

  if (error && !order) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  if (!order) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  const sales =
    user?.role === "SALES_EXECUTIVE" || user?.role === "SALES_HEAD" || user?.role === "SUPER_ADMIN" || user?.role === "REGIONAL_SALES_MANAGER";
  const accounts = user?.role === "ACCOUNTS_TEAM" || user?.role === "SUPER_ADMIN";
  const ops = user?.role === "OPERATIONS_TEAM" || user?.role === "SUPER_ADMIN";
  const canInvoice = user?.role === "ACCOUNTS_TEAM" || user?.role === "DIRECTOR_MANAGEMENT" || user?.role === "SUPER_ADMIN";
  const invoice = order.invoices[0];

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{order.orderNumber}</Text>
        <Muted>
          {order.customerSnapshot.name ?? order.customer.companyName} · {label(order.status)}
        </Muted>
        {order.salesOrder ? <Muted>Sales order {order.salesOrder.salesOrderNumber}</Muted> : null}
        <Muted>From quotation {order.quotationNumber}</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Text style={styles.total}>{money(order.currency, order.totalAmount)}</Text>
        <Muted>
          Payment {label(order.paymentStatus)} · delivery {label(order.dispatchStatus)}
        </Muted>
        <Muted>{order.customerSnapshot.address ?? "Address frozen at acceptance"}</Muted>
        <Muted>
          PO {order.poNumber ?? "not recorded"}
          {order.poVerifiedAt ? " · verified" : ""}
        </Muted>
        {order.poDocumentUrl ? (
          <Button label="Open PO document" variant="ghost" onPress={() => void Linking.openURL(order.poDocumentUrl!)} />
        ) : null}

        <Text style={styles.section}>Frozen line items</Text>
        {order.lineItems.map((line) => (
          <View key={line.id} style={styles.card}>
            <Text style={styles.item}>{line.productName}</Text>
            <Muted>
              {line.productSku} · {line.quantity} {line.unit} × {line.unitPrice.toFixed(2)} · discount {line.discountPercent}%
            </Muted>
            <Muted>{money(order.currency, line.lineTotal)}</Muted>
            <Muted>
              {line.fulfillmentType ? label(line.fulfillmentType) : "Fulfilment decided at confirmation"}
              {line.stockNote ? ` · ${line.stockNote}` : ""}
            </Muted>
            {line.productionJob ? <Muted>Job {line.productionJob.jobNumber} · {label(line.productionJob.status)}</Muted> : null}
          </View>
        ))}

        {order.dispatches.map((dispatch) => (
          <View key={dispatch.id} style={styles.card}>
            <Text style={styles.item}>{dispatch.carrier}</Text>
            <Muted>
              {label(dispatch.deliveryStatus)} · {new Date(dispatch.dispatchedAt).toLocaleString()}
            </Muted>
            {dispatch.trackingReference ? <Muted>Tracking {dispatch.trackingReference}</Muted> : null}
            {dispatch.transportDetails ? <Muted>{dispatch.transportDetails}</Muted> : null}
          </View>
        ))}

        {sales || accounts || ops ? (
          <Button label="Record purchase order" onPress={() => navigation.navigate("PoUpload", { orderId: order.id })} />
        ) : null}
        {accounts && order.poNumber && order.poDocumentUrl && !order.poVerifiedAt ? (
          <Button label="Verify purchase order" loading={busy} onPress={() => void act(`/api/orders/${order.id}/verify-po`)} />
        ) : null}
        {(sales || accounts || ops) && order.poVerifiedAt && order.status === "PO_VERIFIED" ? (
          <Button label="Confirm order" loading={busy} onPress={() => void act(`/api/orders/${order.id}/confirm`)} />
        ) : null}
        {ops && (order.status === "CONFIRMED" || order.status === "IN_PRODUCTION") ? (
          <Button label="Mark ready to dispatch" loading={busy} onPress={() => void act(`/api/orders/${order.id}/ready-to-dispatch`)} />
        ) : null}
        {ops && order.status === "READY_TO_DISPATCH" ? (
          <Button label="Record dispatch" onPress={() => navigation.navigate("DispatchForm", { orderId: order.id })} />
        ) : null}
        {ops && order.dispatchStatus === "DISPATCHED" ? (
          <Button
            label="Mark in transit"
            variant="secondary"
            loading={busy}
            onPress={() => void act(`/api/orders/${order.id}/delivery`, { deliveryStatus: "IN_TRANSIT" }, "PATCH")}
          />
        ) : null}
        {ops && (order.dispatchStatus === "IN_TRANSIT" || order.dispatchStatus === "DISPATCHED") ? (
          <Button
            label="Mark delivered"
            variant="secondary"
            loading={busy}
            onPress={() => void act(`/api/orders/${order.id}/delivery`, { deliveryStatus: "DELIVERED" }, "PATCH")}
          />
        ) : null}
        {canInvoice && !invoice ? (
          <Button
            label="Generate invoice"
            loading={busy}
            onPress={async () => {
              setBusy(true);
              try {
                await api(`/api/orders/${order.id}/invoice`, { method: "POST", body: "{}" });
                await load();
              } catch (err) {
                setError(err instanceof Error ? err.message : "Unable to generate invoice");
              } finally {
                setBusy(false);
              }
            }}
          />
        ) : null}
        {invoice ? (
          <Button label="View invoice" variant="secondary" onPress={() => navigation.navigate("InvoiceDetail", { invoiceId: invoice.id })} />
        ) : null}
        {invoice?.pdfUrl ? <Button label="Download invoice" variant="ghost" onPress={() => void Linking.openURL(invoice.pdfUrl!)} /> : null}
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
  card: {
    backgroundColor: colors.card,
    borderRadius: 12,
    padding: spacing.md,
    borderWidth: 1,
    borderColor: colors.line,
    gap: 4,
  },
  item: { fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
