import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { CustomerRecord, LeadRecord } from "../../api/crm";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "EnquiryConvert">;

export function EnquiryConvertScreen({ route, navigation }: Props) {
  const [companyName, setCompanyName] = useState(route.params.companyName ?? "");
  const [customerId, setCustomerId] = useState<string | undefined>();
  const [customers, setCustomers] = useState<CustomerRecord[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api<CustomerRecord[]>("/api/customers")
      .then(setCustomers)
      .catch(() => setCustomers([]));
  }, []);

  async function convert() {
    setSaving(true);
    setError(null);
    try {
      const lead = await api<LeadRecord>(`/api/enquiries/${route.params.enquiryId}/convert`, {
        method: "POST",
        body: JSON.stringify(customerId ? { customerId } : { companyName }),
      });
      navigation.replace("LeadDetail", { leadId: lead.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to convert enquiry");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.title}>Convert enquiry</Text>
        <Muted>Create a customer, or link this enquiry to an existing company, then open the lead.</Muted>
        <Field label="New customer company" value={companyName} onChangeText={setCompanyName} />
        <Button label="Create customer and lead" onPress={() => void convert()} loading={saving} disabled={Boolean(customerId) ? false : !companyName.trim()} />
        <Text style={styles.section}>Or link an existing customer</Text>
        {customers.slice(0, 12).map((customer) => (
          <Button
            key={customer.id}
            label={customer.companyName}
            variant={customerId === customer.id ? "primary" : "secondary"}
            onPress={() => setCustomerId(customer.id)}
          />
        ))}
        {customerId ? <Button label="Link selected customer" onPress={() => void convert()} loading={saving} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  section: { marginTop: 8, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
