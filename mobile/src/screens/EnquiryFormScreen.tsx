import React, { useMemo, useState } from "react";
import { useProduct } from "../api/catalogue";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { CatalogueStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CatalogueStackParamList, "EnquiryForm">;

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  if (!options.length) return null;
  return (
    <View style={styles.choice}>
      <Text style={styles.choiceLabel}>{label}</Text>
      <View style={styles.choiceRow}>
        {options.map((option) => (
          <Pressable key={option} onPress={() => onChange(option)} style={[styles.pill, value === option && styles.pillOn]}>
            <Text style={[styles.pillText, value === option && styles.pillTextOn]}>{option}</Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

export function EnquiryFormScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const isCustomer = user?.role === "CUSTOMER_DEALER";
  const { data: product } = useProduct(route.params.productId);
  const tabBarInset = useTabBarInset();
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCompany, setGuestCompany] = useState("");
  const [diameter, setDiameter] = useState("");
  const [grade, setGrade] = useState("");
  const [core, setCore] = useState("");
  const [length, setLength] = useState("");
  const [pieces, setPieces] = useState("");
  const [application, setApplication] = useState("");
  const [delivery, setDelivery] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  const diameters = useMemo(
    () => (product?.specRows ?? []).map((row) => String(row.diameterMm)),
    [product],
  );
  const grades = useMemo(
    () => [...new Set((product?.specColumns ?? []).flatMap((column) => (column.grade ? [column.grade] : [])))],
    [product],
  );
  const cores = useMemo(
    () => [...new Set((product?.specColumns ?? []).flatMap((column) => (column.core ? [column.core] : [])))],
    [product],
  );
  const applications = product?.applications?.map((item) => item.title) ?? [];

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const enquiry = await api<{ enquiryNumber: string }>("/api/enquiries", {
        method: "POST",
        body: JSON.stringify({
          message,
          guestName: isCustomer ? undefined : guestName,
          guestEmail: isCustomer ? undefined : guestEmail || undefined,
          guestPhone: isCustomer ? undefined : guestPhone,
          guestCompany: isCustomer ? undefined : guestCompany || undefined,
          products: [
            {
              productId: route.params.productId,
              diameterMm: diameter ? Number(diameter) : undefined,
              grade: grade || undefined,
              coreType: core || undefined,
              quantity: length ? Number(length) : undefined,
              unit: "metre",
              pieces: pieces ? Number(pieces) : undefined,
              application: application || undefined,
              delivery: delivery || undefined,
            },
          ],
        }),
      });
      setReference(enquiry.enquiryNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit enquiry");
    } finally {
      setSubmitting(false);
    }
  }

  if (reference) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.title}>Enquiry received</Text>
        <Text style={styles.reference}>{reference}</Text>
        <Muted>The sales team will price this requirement. There is no public price and no checkout.</Muted>
        <Button label="Back to categories" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.title}>Request a quotation</Text>
        <Muted>{route.params.productName}</Muted>
        {!isCustomer ? (
          <>
            <Field label="Your name" value={guestName} onChangeText={setGuestName} />
            <Field label="Company" value={guestCompany} onChangeText={setGuestCompany} />
            <Field label="Phone" value={guestPhone} onChangeText={setGuestPhone} keyboardType="phone-pad" />
            <Field label="Email" value={guestEmail} onChangeText={setGuestEmail} keyboardType="email-address" autoCapitalize="none" />
          </>
        ) : (
          <Muted>This enquiry will be filed against your company account.</Muted>
        )}
        <Choice label="Diameter (mm)" options={diameters} value={diameter} onChange={setDiameter} />
        <Choice label="Tensile grade" options={grades} value={grade} onChange={setGrade} />
        <Choice label="Core type" options={cores} value={core} onChange={setCore} />
        <Choice label="Application" options={applications} value={application} onChange={setApplication} />
        <Field label="Length in metres" value={length} onChangeText={setLength} keyboardType="decimal-pad" />
        <Field label="Quantity" value={pieces} onChangeText={setPieces} keyboardType="number-pad" />
        <Field label="Delivery requirements" value={delivery} onChangeText={setDelivery} />
        <Field label="Notes" value={message} onChangeText={setMessage} multiline style={{ minHeight: 90, textAlignVertical: "top" }} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Submit enquiry" onPress={() => void submit()} loading={submitting} />
        {!user ? (
          <Button
            label="Continue without an account"
            variant="ghost"
            onPress={() => Alert.alert("Guest enquiry", "A name and phone number are enough. Sign in from Account only if you want the enquiry linked to a company.")}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 48 },
  title: { fontSize: 26, fontWeight: "800", color: colors.ink },
  reference: { fontSize: 18, fontWeight: "700", color: colors.copper },
  error: { color: colors.danger },
  choice: { gap: 8 },
  choiceLabel: { color: colors.steel, fontWeight: "700" },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: { borderRadius: 999, borderWidth: 1, borderColor: colors.line, backgroundColor: colors.card, paddingHorizontal: 12, paddingVertical: 8 },
  pillOn: { backgroundColor: colors.navy, borderColor: colors.navy },
  pillText: { color: colors.ink, fontWeight: "700" },
  pillTextOn: { color: "#fff" },
});
