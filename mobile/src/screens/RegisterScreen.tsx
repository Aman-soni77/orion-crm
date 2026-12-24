import React, { useState } from "react";
import { ScrollView, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { AuthStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "Register">;

export function RegisterScreen({ navigation }: Props) {
  const { register } = useAuth();
  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    companyName: "",
    email: "",
    phone: "",
    password: "",
  });
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  function set<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function onSubmit() {
    const firstName = form.firstName.trim();
    const lastName = form.lastName.trim();
    const companyName = form.companyName.trim();
    const email = form.email.trim();
    const phone = form.phone.trim();
    const password = form.password;

    if (!firstName) {
      setError("First name is required");
      return;
    }
    if (!lastName) {
      setError("Last name is required");
      return;
    }
    if (companyName.length < 2) {
      setError("Company name must be at least 2 characters");
      return;
    }
    if (!email.includes("@")) {
      setError("Enter a valid email address");
      return;
    }
    if (phone && phone.length < 6) {
      setError("Phone must be at least 6 characters");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters");
      return;
    }

    setLoading(true);
    setError(null);
    try {
      await register({
        firstName,
        lastName,
        companyName,
        email,
        password,
        phone: phone || undefined,
      });
      navigation.getParent()?.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to register");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={styles.title}>Create account</Text>
        <Muted>Registration creates a customer account. Dealer accounts are set up by the sales team.</Muted>
        <Field label="First name" value={form.firstName} onChangeText={(value) => set("firstName", value)} />
        <Field label="Last name" value={form.lastName} onChangeText={(value) => set("lastName", value)} />
        <Field label="Company" value={form.companyName} onChangeText={(value) => set("companyName", value)} />
        <Field label="Email" value={form.email} onChangeText={(value) => set("email", value)} autoCapitalize="none" keyboardType="email-address" />
        <Field label="Phone" value={form.phone} onChangeText={(value) => set("phone", value)} keyboardType="phone-pad" />
        <Field label="Password" value={form.password} onChangeText={(value) => set("password", value)} secureTextEntry />
        <Muted>Password must be at least 8 characters.</Muted>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Create account" onPress={() => void onSubmit()} loading={loading} />
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
});
