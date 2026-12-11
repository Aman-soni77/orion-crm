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
    setLoading(true);
    setError(null);
    try {
      await register({
        ...form,
        phone: form.phone || undefined,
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
