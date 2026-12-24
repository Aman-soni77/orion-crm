import React from "react";
import { Platform, Pressable, StyleSheet, Text, View } from "react-native";
import { EnquiryRecord } from "../../api/crm";

const MONO = Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" });

function statusTone(status: string) {
  if (status === "CONVERTED") return { bg: "#E7F6EC", fg: "#1D8A4E" };
  if (status === "SPAM") return { bg: "#FDECEC", fg: "#C4453B" };
  if (status === "NEW" || status === "IN_REVIEW") return { bg: "#FFF2E0", fg: "#CC7A3E" };
  return { bg: "#F0F0EF", fg: "#6B6B6E" };
}

function noteValue(notes: string, label: string) {
  const match = notes.match(new RegExp(`${label}:\\s*([^\\n]+)`, "i"));
  return match?.[1]?.trim() ?? null;
}

export function enquiryChips(enquiry: EnquiryRecord) {
  const chips: string[] = [];
  for (const line of enquiry.products ?? []) {
    const notes = line.notes ?? "";
    const diameter = noteValue(notes, "Diameter");
    const grade = noteValue(notes, "Grade");
    const core = noteValue(notes, "Core");
    if (diameter) chips.push(diameter.toUpperCase());
    if (line.product?.sku) chips.push(line.product.sku);
    if (grade) chips.push(grade.toUpperCase());
    if (core) chips.push(core.toUpperCase());
  }
  return [...new Set(chips)].slice(0, 5);
}

export function enquiryParty(enquiry: EnquiryRecord) {
  return enquiry.customer?.companyName ?? enquiry.guest?.company ?? enquiry.guest?.name ?? "Guest enquiry";
}

export function EnquiryCard({ enquiry, onPress }: { enquiry: EnquiryRecord; onPress: () => void }) {
  const tone = statusTone(enquiry.status);
  const chips = enquiryChips(enquiry);

  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.card, pressed && styles.pressed]}>
      <View style={styles.top}>
        <Text style={styles.code}>{enquiry.enquiryNumber}</Text>
        <View style={[styles.pill, { backgroundColor: tone.bg }]}>
          <Text style={[styles.pillText, { color: tone.fg }]}>{enquiry.status.replaceAll("_", " ")}</Text>
        </View>
      </View>
      <Text style={styles.party}>{enquiryParty(enquiry)}</Text>
      {chips.length ? (
        <View style={styles.chips}>
          {chips.map((chip) => (
            <View key={chip} style={styles.chip}>
              <Text style={styles.chipText}>{chip}</Text>
            </View>
          ))}
        </View>
      ) : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: "#ECEAE7",
    gap: 4,
  },
  pressed: { opacity: 0.8 },
  top: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  code: { fontFamily: MONO, fontSize: 13, fontWeight: "700", color: "#17181B", flexShrink: 1 },
  party: { fontSize: 13, color: "#6B6B6E" },
  pill: { borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  pillText: { fontSize: 10, fontWeight: "800", letterSpacing: 0.4 },
  chips: { flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 },
  chip: { backgroundColor: "#F0F0EF", borderRadius: 999, paddingHorizontal: 8, paddingVertical: 4 },
  chipText: { fontSize: 10, fontWeight: "700", color: "#6B6B6E", letterSpacing: 0.3 },
});
