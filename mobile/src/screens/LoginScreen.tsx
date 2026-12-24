import React, { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { Button, Field, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { AuthStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "Login">;

export function LoginScreen({ navigation }: Props) {
  const { login } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function onSubmit() {
    setLoading(true);
    setError(null);
    try {
      await login(email.trim(), password);
      navigation.getParent()?.goBack();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to sign in");
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen style={styles.content}>
      <Text style={styles.kicker}>Orion Ropes</Text>
      <Text style={styles.title}>Welcome back</Text>
      <Muted>Sign in with your company account. Guests can browse the catalogue without an account.</Muted>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
      <Pressable onPress={() => navigation.navigate("ForgotPassword")}>
        <Text style={styles.forgot}>Forgot password?</Text>
      </Pressable>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Sign in" onPress={() => void onSubmit()} loading={loading} />
      <Pressable onPress={() => navigation.navigate("Register")}>
        <Text style={styles.link}>Create a customer account</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, justifyContent: "center" },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
  forgot: { color: colors.copper, fontWeight: "700", alignSelf: "flex-end" },
  link: { color: colors.copper, fontWeight: "700", marginTop: 4 },
});
