import React, { useState } from "react";
import { StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { VisitRecord } from "../../api/crm";
import { readDeviceLocation } from "../../lib/location";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "StartVisit">;

export function StartVisitScreen({ route, navigation }: Props) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function checkIn() {
    setLoading(true);
    setError(null);
    try {
      const location = await readDeviceLocation();
      const visit = await api<VisitRecord>("/api/visits/check-in", {
        method: "POST",
        body: JSON.stringify({
          customerId: route.params.customerId,
          leadId: route.params.leadId,
          latitude: location.latitude,
          longitude: location.longitude,
        }),
      });
      navigation.replace("VisitSession", { visitId: visit.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to check in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen style={styles.content}>
      <Text style={styles.title}>Start visit</Text>
      <Muted>{route.params.customerName ?? "Customer visit"}</Muted>
      <Muted>Check-in stores the current GPS position and the time of arrival.</Muted>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Check in with GPS" onPress={() => void checkIn()} loading={loading} />
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
