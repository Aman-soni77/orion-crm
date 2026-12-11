import React, { useEffect, useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { CustomerRecord } from "../../api/crm";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "CustomerForm">;

export function CustomerFormScreen({ route, navigation }: Props) {
  const customerId = route.params.customerId;
  const [companyName, setCompanyName] = useState("");
  const [type, setType] = useState<"CUSTOMER" | "DEALER">("CUSTOMER");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [city, setCity] = useState("");
  const [requirementNotes, setRequirementNotes] = useState("");
  const [contactName, setContactName] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!customerId) return;
    api<CustomerRecord>(`/api/customers/${customerId}`)
      .then((customer) => {
        setCompanyName(customer.companyName);
        setType(customer.type);
        setPhone(customer.phone ?? "");
        setEmail(customer.email ?? "");
        setCity(customer.city ?? "");
        setRequirementNotes(customer.requirementNotes ?? "");
        const primary = customer.contacts.find((contact) => contact.isPrimary) ?? customer.contacts[0];
        setContactName(primary?.name ?? "");
        setContactPhone(primary?.phone ?? "");
      })
      .catch((err: Error) => setError(err.message));
  }, [customerId]);

  async function save() {
    setSaving(true);
    setError(null);
    const payload = {
      companyName,
      type,
      phone: phone || null,
      email: email || null,
      city: city || null,
      requirementNotes: requirementNotes || null,
      contacts: contactName ? [{ name: contactName, phone: contactPhone || null, isPrimary: true }] : [],
    };
    try {
      const saved = customerId
        ? await api<CustomerRecord>(`/api/customers/${customerId}`, { method: "PATCH", body: JSON.stringify(payload) })
        : await api<CustomerRecord>("/api/customers", { method: "POST", body: JSON.stringify(payload) });
      navigation.replace("CustomerDetail", { customerId: saved.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save customer");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>{customerId ? "Edit customer" : "New customer"}</Text>
        <Field label="Company name" value={companyName} onChangeText={setCompanyName} />
        <Muted>Type: {type}</Muted>
        <Button label={type === "CUSTOMER" ? "Switch to dealer" : "Switch to customer"} variant="secondary" onPress={() => setType(type === "CUSTOMER" ? "DEALER" : "CUSTOMER")} />
        <Field label="Phone" value={phone} onChangeText={setPhone} keyboardType="phone-pad" />
        <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" />
        <Field label="City" value={city} onChangeText={setCity} />
        <Field label="Requirement notes" value={requirementNotes} onChangeText={setRequirementNotes} multiline />
        <Field label="Primary contact" value={contactName} onChangeText={setContactName} />
        <Field label="Contact phone" value={contactPhone} onChangeText={setContactPhone} keyboardType="phone-pad" />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Save customer" onPress={() => void save()} loading={saving} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
