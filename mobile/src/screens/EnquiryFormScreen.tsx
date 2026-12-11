import React, { useState } from "react";
import { Alert, ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { CatalogueStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CatalogueStackParamList, "EnquiryForm">;

export function EnquiryFormScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const isCustomer = user?.role === "CUSTOMER_DEALER";
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCompany, setGuestCompany] = useState("");
  const [quantity, setQuantity] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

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
              quantity: quantity ? Number(quantity) : undefined,
              unit: "metre",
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
        <Muted>Our sales team will follow up with specifications and a quotation.</Muted>
        <Button label="Back to catalogue" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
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
        <Field label="Quantity in metres" value={quantity} onChangeText={setQuantity} keyboardType="numeric" />
        <Field
          label="Requirement notes"
          value={message}
          onChangeText={setMessage}
          multiline
          style={{ minHeight: 110, textAlignVertical: "top" }}
        />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Submit enquiry" onPress={() => void submit()} loading={submitting} />
        {!user ? (
          <Button
            label="Sign in to link this enquiry to your account"
            variant="ghost"
            onPress={() => Alert.alert("Guest enquiry", "You can submit without an account. Sign in from the Account tab to link future enquiries.")}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  title: { fontSize: 24, fontWeight: "700", color: colors.ink },
  reference: { fontSize: 18, fontWeight: "700", color: colors.navy },
  error: { color: colors.danger },
});
