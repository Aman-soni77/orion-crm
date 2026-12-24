import React, { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { Button, Field, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { AuthStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<AuthStackParamList, "ForgotPassword">;

export function ForgotPasswordScreen({ navigation }: Props) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitted, setSubmitted] = useState(false);

  function onSubmit() {
    const value = email.trim();
    if (!value.includes("@")) {
      setError("Enter a valid email address");
      setSubmitted(false);
      return;
    }
    setError(null);
    setSubmitted(true);
  }

  return (
    <Screen style={styles.content}>
      <Text style={styles.kicker}>Orion Ropes</Text>
      <Text style={styles.title}>Forgot password</Text>
      <Muted>
        Password reset is handled by the Orion sales team. Enter the email on your account and they can restore access.
      </Muted>
      <Field
        label="Email"
        value={email}
        onChangeText={(value) => {
          setEmail(value);
          setSubmitted(false);
        }}
        autoCapitalize="none"
        keyboardType="email-address"
      />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {submitted ? (
        <Text style={styles.success}>
          Contact your Orion sales representative with {email.trim()} to reset this password.
        </Text>
      ) : null}
      <Button label="Request password reset" onPress={onSubmit} />
      <Pressable onPress={() => navigation.navigate("Login")}>
        <Text style={styles.link}>Back to sign in</Text>
      </Pressable>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.sm, justifyContent: "center" },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  error: { color: colors.danger },
  success: { color: colors.ink, fontWeight: "600" },
  link: { color: colors.copper, fontWeight: "700", marginTop: 4 },
});
