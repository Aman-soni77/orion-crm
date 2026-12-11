import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { LeadRecord } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "LeadDetail">;

export function LeadDetailScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const [lead, setLead] = useState<LeadRecord | null>(null);
  const [salespeople, setSalespeople] = useState<{ id: string; firstName: string; lastName: string }[]>([]);
  const [error, setError] = useState<string | null>(null);
  const manager =
    user?.role === "SUPER_ADMIN" ||
    user?.role === "SALES_HEAD" ||
    user?.role === "REGIONAL_SALES_MANAGER" ||
    user?.role === "DIRECTOR_MANAGEMENT";

  const load = useCallback(async () => {
    try {
      const data = await api<LeadRecord>(`/api/leads/${route.params.leadId}`);
      setLead(data);
      if (manager) {
        setSalespeople(await api<{ id: string; firstName: string; lastName: string }[]>("/api/directory/salespeople"));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to load lead");
    }
  }, [route.params.leadId, manager]);

  useFocusEffect(
    useCallback(() => {
      void load();
    }, [load]),
  );

  async function setStatus(status: LeadRecord["status"], lostReason?: string) {
    setError(null);
    try {
      setLead(await api<LeadRecord>(`/api/leads/${route.params.leadId}`, { method: "PATCH", body: JSON.stringify({ status, lostReason }) }));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to update lead");
    }
  }

  async function assign(assignedSalespersonId: string) {
    setError(null);
    try {
      setLead(
        await api<LeadRecord>(`/api/leads/${route.params.leadId}/assign`, {
          method: "POST",
          body: JSON.stringify({ assignedSalespersonId }),
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to assign lead");
    }
  }

  if (!lead && !error) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  if (!lead) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{lead.title ?? lead.leadNumber}</Text>
        <Muted>
          {lead.leadNumber} · {lead.status.replaceAll("_", " ")} · {lead.source}
        </Muted>
        <Text style={styles.body}>{lead.notes ?? "No notes."}</Text>
        <Muted>
          {lead.assignedSalesperson
            ? `${lead.assignedSalesperson.firstName} ${lead.assignedSalesperson.lastName}`
            : "Unassigned"}
          {lead.territory ? ` · ${lead.territory.name}` : ""}
        </Muted>
        {lead.customer ? (
          <Button
            label={lead.customer.companyName}
            variant="secondary"
            onPress={() => navigation.navigate("CustomerDetail", { customerId: lead.customer!.id })}
          />
        ) : null}
        {lead.customer && (user?.role === "SALES_EXECUTIVE" || user?.role === "REGIONAL_SALES_MANAGER") ? (
          <Button
            label="Start visit"
            onPress={() =>
              navigation.navigate("StartVisit", {
                customerId: lead.customer!.id,
                customerName: lead.customer!.companyName,
                leadId: lead.id,
              })
            }
          />
        ) : null}
        {lead.status === "ASSIGNED" ? <Button label="Mark in progress" onPress={() => void setStatus("IN_PROGRESS")} /> : null}
        {lead.status === "IN_PROGRESS" ? <Button label="Mark converted" onPress={() => void setStatus("CONVERTED")} /> : null}
        {lead.status !== "CONVERTED" && lead.status !== "LOST" ? (
          <Button label="Mark lost" variant="secondary" onPress={() => void setStatus("LOST", "Closed from the field app")} />
        ) : null}
        {lead.status === "LOST" ? <Button label="Reopen" variant="secondary" onPress={() => void setStatus("IN_PROGRESS")} /> : null}
        {manager ? (
          <View style={styles.block}>
            <Text style={styles.section}>Assign salesperson</Text>
            {salespeople.map((person) => (
              <Button
                key={person.id}
                label={`${person.firstName} ${person.lastName}`}
                variant="secondary"
                onPress={() => void assign(person.id)}
              />
            ))}
          </View>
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
  body: { color: colors.steel, lineHeight: 20 },
  section: { fontWeight: "700", color: colors.ink },
  block: { gap: 8, marginTop: 8 },
  error: { color: colors.danger },
});
