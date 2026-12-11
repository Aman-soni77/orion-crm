import React, { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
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
      <Text style={styles.title}>Sign in</Text>
      <Muted>Customers, dealers, and the sales team use the same sign-in.</Muted>
      <Field label="Email" value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
      <Field label="Password" value={password} onChangeText={setPassword} secureTextEntry />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button label="Sign in" onPress={() => void onSubmit()} loading={loading} />
      <Pressable onPress={() => navigation.navigate("Register")}>
        <Text style={styles.link}>Create a customer account</Text>
      </Pressable>
      <View>
        <Muted>Guests can browse the catalogue and send enquiries without signing in.</Muted>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, justifyContent: "center" },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
  link: { color: colors.navy, fontWeight: "700", marginTop: 4 },
});
