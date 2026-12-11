import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { LeadRecord } from "../../api/crm";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "LeadForm">;

export function LeadFormScreen({ navigation }: Props) {
  const [prospectCompany, setProspectCompany] = useState("");
  const [prospectName, setProspectName] = useState("");
  const [prospectPhone, setProspectPhone] = useState("");
  const [prospectEmail, setProspectEmail] = useState("");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      const lead = await api<LeadRecord>("/api/leads", {
        method: "POST",
        body: JSON.stringify({
          prospectCompany,
          prospectName,
          prospectPhone,
          prospectEmail: prospectEmail || undefined,
          notes,
          title: prospectCompany,
          createCustomer: true,
        }),
      });
      navigation.replace("LeadDetail", { leadId: lead.id });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to create lead");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Field lead</Text>
        <Muted>Creates a customer record and assigns the lead to you when you are a sales executive.</Muted>
        <Field label="Company" value={prospectCompany} onChangeText={setProspectCompany} />
        <Field label="Contact name" value={prospectName} onChangeText={setProspectName} />
        <Field label="Phone" value={prospectPhone} onChangeText={setProspectPhone} keyboardType="phone-pad" />
        <Field label="Email" value={prospectEmail} onChangeText={setProspectEmail} autoCapitalize="none" />
        <Field label="Notes" value={notes} onChangeText={setNotes} multiline />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Create lead" onPress={() => void save()} loading={saving} disabled={!prospectCompany.trim()} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
