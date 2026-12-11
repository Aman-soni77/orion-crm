import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { OrderRecord } from "../../api/orders";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "DispatchForm">;

export function DispatchFormScreen({ route, navigation }: Props) {
  const [carrier, setCarrier] = useState("");
  const [trackingReference, setTrackingReference] = useState("");
  const [transportDetails, setTransportDetails] = useState("");
  const [dispatchedAt, setDispatchedAt] = useState(new Date().toISOString().slice(0, 10));
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function submit() {
    setSaving(true);
    setError(null);
    try {
      const order = await api<OrderRecord>(`/api/orders/${route.params.orderId}/dispatch`, {
        method: "POST",
        body: JSON.stringify({
          carrier,
          trackingReference: trackingReference || undefined,
          transportDetails: transportDetails || undefined,
          dispatchedAt,
        }),
      });
      navigation.replace("OrderDetail", { orderId: order.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to record dispatch");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Dispatch</Text>
        <Muted>Record carrier, transport details, and tracking reference.</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Field label="Dispatch date (YYYY-MM-DD)" value={dispatchedAt} onChangeText={setDispatchedAt} />
        <Field label="Carrier" value={carrier} onChangeText={setCarrier} />
        <Field label="Transport details" value={transportDetails} onChangeText={setTransportDetails} />
        <Field label="Tracking reference" value={trackingReference} onChangeText={setTrackingReference} />
        <Button label="Save dispatch" loading={saving} disabled={!carrier.trim()} onPress={() => void submit()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
