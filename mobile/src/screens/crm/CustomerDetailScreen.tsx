import React, { useCallback, useState } from "react";
import { ActivityIndicator, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useFocusEffect } from "@react-navigation/native";
import { api } from "../../api/client";
import { CustomerHistory, CustomerRecord } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "CustomerDetail">;

export function CustomerDetailScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [history, setHistory] = useState<CustomerHistory | null>(null);
  const [error, setError] = useState<string | null>(null);
  const canWrite = user?.role === "SALES_EXECUTIVE" || user?.role === "REGIONAL_SALES_MANAGER" || user?.role === "SALES_HEAD" || user?.role === "SUPER_ADMIN";
  const canVisit = user?.role === "SALES_EXECUTIVE" || user?.role === "REGIONAL_SALES_MANAGER";

  useFocusEffect(
    useCallback(() => {
      let active = true;
      (async () => {
        try {
          const [profile, timeline] = await Promise.all([
            api<CustomerRecord>(`/api/customers/${route.params.customerId}`),
            api<CustomerHistory>(`/api/customers/${route.params.customerId}/history`),
          ]);
          if (active) {
            setCustomer(profile);
            setHistory(timeline);
          }
        } catch (err) {
          if (active) setError(err instanceof Error ? err.message : "Unable to load customer");
        }
      })();
      return () => {
        active = false;
      };
    }, [route.params.customerId]),
  );

  if (error) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.error}>{error}</Text>
      </Screen>
    );
  }

  if (!customer || !history) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>{customer.companyName}</Text>
        <Muted>
          {customer.type} · {customer.territory?.name ?? "No territory"}
        </Muted>
        <Text style={styles.body}>{customer.requirementNotes ?? "No requirement notes."}</Text>
        <Muted>
          {customer.city ?? ""} {customer.phone ?? ""} {customer.email ?? ""}
        </Muted>
        <Muted>
          Assigned to{" "}
          {customer.assignedSalesperson
            ? `${customer.assignedSalesperson.firstName} ${customer.assignedSalesperson.lastName}`
            : "nobody"}
        </Muted>
        {customer.contacts.map((contact) => (
          <View key={contact.id} style={styles.card}>
            <Text style={styles.item}>{contact.name}</Text>
            <Muted>
              {contact.designation ?? "Contact"} · {contact.phone ?? contact.email ?? ""}
            </Muted>
          </View>
        ))}
        {canWrite ? (
          <Button label="Edit customer" variant="secondary" onPress={() => navigation.navigate("CustomerForm", { customerId: customer.id })} />
        ) : null}
        {canWrite ? (
          <Button
            label="Create quotation"
            variant="secondary"
            onPress={() => navigation.navigate("CreateQuotation", { customerId: customer.id })}
          />
        ) : null}
        {canVisit ? (
          <Button
            label="Start visit"
            onPress={() => navigation.navigate("StartVisit", { customerId: customer.id, customerName: customer.companyName })}
          />
        ) : null}

        <Text style={styles.section}>Enquiry history</Text>
        {history.enquiries.length === 0 ? <Muted>No enquiries yet.</Muted> : null}
        {history.enquiries.map((enquiry) => (
          <View key={enquiry.id} style={styles.card}>
            <Text style={styles.item}>{enquiry.enquiryNumber}</Text>
            <Muted>
              {enquiry.status} · {enquiry.source}
            </Muted>
            <Text style={styles.body}>{enquiry.message}</Text>
          </View>
        ))}

        <Text style={styles.section}>Linked leads</Text>
        {history.leads.length === 0 ? <Muted>No leads yet.</Muted> : null}
        {history.leads.map((lead) => (
          <Button
            key={lead.id}
            label={`${lead.leadNumber} · ${lead.status}`}
            variant="secondary"
            onPress={() => navigation.navigate("LeadDetail", { leadId: lead.id })}
          />
        ))}

        <Text style={styles.section}>Visit history</Text>
        {history.visits.length === 0 ? <Muted>No visits yet.</Muted> : null}
        {history.visits.map((visit) => (
          <View key={visit.id} style={styles.card}>
            <Text style={styles.item}>{visit.status}</Text>
            <Muted>
              {visit.salesperson.firstName} {visit.salesperson.lastName}
              {visit.checkInAt ? ` · ${new Date(visit.checkInAt).toLocaleString()}` : ""}
            </Muted>
            {visit.outcome ? <Muted>{visit.outcome}</Muted> : null}
            {visit.meetingReportNotes ? <Text style={styles.body}>{visit.meetingReportNotes}</Text> : null}
          </View>
        ))}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  center: { alignItems: "center", justifyContent: "center" },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { marginTop: 12, fontSize: 18, fontWeight: "700", color: colors.ink },
  body: { color: colors.steel, lineHeight: 20 },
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
