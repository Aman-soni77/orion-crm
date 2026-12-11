import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { Button, Field, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

type Props = NativeStackScreenProps<RootStackParamList, "VisitReport">;

export function VisitReportScreen({ route, navigation }: Props) {
  const [meetingReportNotes, setMeetingReportNotes] = useState("");
  const [outcome, setOutcome] = useState("");
  const [nextAction, setNextAction] = useState("");
  const [followUpAt, setFollowUpAt] = useState("");
  const [followUpNote, setFollowUpNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function save() {
    setSaving(true);
    setError(null);
    try {
      await api(`/api/visits/${route.params.visitId}/report`, {
        method: "PATCH",
        body: JSON.stringify({
          meetingReportNotes,
          outcome: outcome || undefined,
          nextAction: nextAction || undefined,
          followUpAt: followUpAt ? new Date(followUpAt).toISOString() : undefined,
          followUpNote: followUpNote || undefined,
        }),
      });
      navigation.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to save report");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Meeting report</Text>
        <Field label="Notes" value={meetingReportNotes} onChangeText={setMeetingReportNotes} multiline />
        <Field label="Outcome" value={outcome} onChangeText={setOutcome} placeholder="Interested, quoted, no decision" />
        <Field label="Next action" value={nextAction} onChangeText={setNextAction} />
        <Muted>Optional follow-up reminder. Use a date such as 2026-12-18.</Muted>
        <Field label="Follow-up date" value={followUpAt} onChangeText={setFollowUpAt} placeholder="YYYY-MM-DD" />
        <Field label="Follow-up note" value={followUpNote} onChangeText={setFollowUpNote} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Save report" onPress={() => void save()} loading={saving} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
