import React, { useLayoutEffect, useMemo } from "react";
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useAuth } from "../auth/AuthContext";
import { RoleBadge } from "../components/dashboard/RoleBadge";
import { MenuTile } from "../components/menu/MenuTile";
import { Button, Muted, Screen } from "../components/ui";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { colors, palette, spacing } from "../theme";
import { RootStackParamList } from "../navigation/types";
import { workHubItems, WorkHubRoute } from "./crm/workHubModel";
import { accountDisplayName, accountRoleBadge, accountScreenTitle } from "./accountDashboard";

const GAP = 10;

export function AccountScreen() {
  const { user, logout, loading } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const tabBarInset = useTabBarInset();
  const { width } = useWindowDimensions();
  const title = accountScreenTitle(user);
  const tileWidth = Math.floor((width - spacing.lg * 2 - GAP * 2) / 3);

  useLayoutEffect(() => {
    navigation.setOptions({ title });
  }, [navigation, title]);

  const staffItems = useMemo(() => {
    if (!user || user.role === "CUSTOMER_DEALER") return [];
    return workHubItems(user.role);
  }, [user]);

  function openRoute(route: WorkHubRoute) {
    switch (route.name) {
      case "CreateQuotation":
        navigation.navigate("CreateQuotation", route.params);
        return;
      case "InvoiceList":
        navigation.navigate("InvoiceList", route.params);
        return;
      case "LeadList":
        navigation.navigate("LeadList", route.params);
        return;
      default:
        navigation.navigate(route.name);
    }
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.lg }]}>
        <Text style={styles.kicker}>Orion Ropes</Text>
        <Text style={styles.title}>{title}</Text>
        {loading ? <Muted>Checking session…</Muted> : null}

        {user ? (
          <>
            <View style={styles.welcome}>
              <Text style={styles.welcomeTitle}>Welcome back, {accountDisplayName(user)}</Text>
              <Muted>{user.email}</Muted>
              {user.customer?.companyName ? <Muted>{user.customer.companyName}</Muted> : null}
              <RoleBadge role={user.role} label={accountRoleBadge(user)} />
            </View>

            {user.role === "CUSTOMER_DEALER" ? (
              <View style={styles.card}>
                <Text style={styles.section}>Your workspace</Text>
                <Button label="My quotations" onPress={() => navigation.navigate("QuotationList")} />
                <Button label="My orders" variant="secondary" onPress={() => navigation.navigate("OrderList")} />
                <Button label="My enquiries" variant="secondary" onPress={() => navigation.navigate("EnquiryInbox")} />
                <Button label="Notifications" variant="secondary" onPress={() => navigation.navigate("Notifications")} />
              </View>
            ) : (
              <View style={styles.actions}>
                <Text style={styles.section}>Authorized actions</Text>
                <View style={styles.grid}>
                  {staffItems.map((item) => (
                    <MenuTile
                      key={item.key}
                      label={item.label}
                      icon={item.icon}
                      tone={item.tone}
                      width={tileWidth}
                      onPress={() => openRoute(item.route)}
                    />
                  ))}
                </View>
              </View>
            )}

            <Button label="Sign out" variant="secondary" onPress={() => void logout()} />
          </>
        ) : (
          <View style={styles.card}>
            <Muted>You are browsing as a guest. Sign in to attach enquiries to your company.</Muted>
            <Button label="Sign in" onPress={() => navigation.navigate("Auth")} />
          </View>
        )}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.lg, gap: spacing.md },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  welcome: {
    backgroundColor: palette.surface,
    borderRadius: 16,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  welcomeTitle: { fontSize: 20, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.line,
  },
  actions: { gap: spacing.sm },
  section: { fontSize: 16, fontWeight: "700", color: colors.ink },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
});
