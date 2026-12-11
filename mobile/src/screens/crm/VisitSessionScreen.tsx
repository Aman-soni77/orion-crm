import React, { useCallback, useState } from "react";
import { ActivityIndicator, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { VisitRecord } from "../../api/crm";
import { readDeviceLocation } from "../../lib/location";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "VisitSession">;

export function VisitSessionScreen({ route, navigation }: Props) {
  const [visit, setVisit] = useState<VisitRecord | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    try {
      setVisit(await api<VisitRecord>(`/api/visits/${route.params.visitId}`));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load visit");
    }
  }, [route.params.visitId]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function checkOut() {
    setLoading(true);
    setError(null);
    try {
      if (!visit?.checkInAt) {
        throw new Error("Check-out is blocked because this visit has no check-in.");
      }
      const location = await readDeviceLocation();
      setVisit(
        await api<VisitRecord>(`/api/visits/${route.params.visitId}/check-out`, {
          method: "POST",
          body: JSON.stringify(location),
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to check out");
    } finally {
      setLoading(false);
    }
  }

  if (!visit && !error) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  return (
    <Screen style={styles.content}>
      <Text style={styles.title}>{visit?.customer.companyName ?? "Visit"}</Text>
      <Muted>Status: {visit?.status ?? "Unknown"}</Muted>
      {visit?.checkInAt ? (
        <Muted>
          Checked in {new Date(visit.checkInAt).toLocaleString()}
          {visit.checkInLat != null ? ` · ${visit.checkInLat.toFixed(5)}, ${visit.checkInLng?.toFixed(5)}` : ""}
        </Muted>
      ) : (
        <Muted>This visit has not been checked in.</Muted>
      )}
      {visit?.checkOutAt ? <Muted>Checked out {new Date(visit.checkOutAt).toLocaleString()}</Muted> : null}
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {visit && !visit.checkOutAt ? (
        <Button label="Check out" onPress={() => void checkOut()} loading={loading} disabled={!visit.checkInAt} />
      ) : null}
      {visit?.checkInAt ? (
        <Button label="Meeting report" variant="secondary" onPress={() => navigation.navigate("VisitReport", { visitId: visit.id })} />
      ) : null}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm },
  center: { alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
