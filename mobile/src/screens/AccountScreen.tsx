import React from "react";
import { StyleSheet, Text, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { Button, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { RootStackParamList } from "../navigation/types";

export function AccountScreen() {
  const { user, logout, loading } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();

  return (
    <Screen style={styles.content}>
      <Text style={styles.kicker}>Orion Ropes</Text>
      <Text style={styles.title}>Account</Text>
      {loading ? <Muted>Checking session…</Muted> : null}
      {user ? (
        <View style={styles.card}>
          <Text style={styles.name}>
            {user.firstName} {user.lastName}
          </Text>
          <Muted>{user.email}</Muted>
          <Muted>{user.role.replaceAll("_", " ")}</Muted>
          {user.role === "CUSTOMER_DEALER" ? (
            <Button label="My quotations" onPress={() => navigation.navigate("QuotationList")} />
          ) : null}
          {user.role === "CUSTOMER_DEALER" ? (
            <Button label="My orders" variant="secondary" onPress={() => navigation.navigate("OrderList")} />
          ) : null}
          <Button label="Notifications" variant="secondary" onPress={() => navigation.navigate("Notifications")} />
          <Button label="Sign out" variant="secondary" onPress={() => void logout()} />
        </View>
      ) : (
        <View style={styles.card}>
          <Muted>You are browsing as a guest. Sign in to attach enquiries to your company.</Muted>
          <Button label="Sign in" onPress={() => navigation.navigate("Auth")} />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  name: { fontSize: 18, fontWeight: "700", color: colors.ink },
});
