import React, { useCallback, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { api } from "../../api/client";
import { FollowUpRecord } from "../../api/crm";
import { useAuth } from "../../auth/AuthContext";
import { Button, Muted, Screen } from "../../components/ui";
import { colors, spacing } from "../../theme";
import { RootStackParamList } from "../../navigation/types";

function isManager(role?: string) {
  return role === "SUPER_ADMIN" || role === "DIRECTOR_MANAGEMENT" || role === "SALES_HEAD" || role === "REGIONAL_SALES_MANAGER";
}

export function WorkHubScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);

  useFocusEffect(
    useCallback(() => {
      if (!user || user.role === "CUSTOMER_DEALER") return;
      api<FollowUpRecord[]>("/api/follow-ups?mine=true")
        .then(setFollowUps)
        .catch(() => setFollowUps([]));
    }, [user]),
  );

  if (!user) {
    return (
      <Screen style={styles.content}>
        <Text style={styles.title}>Sales workspace</Text>
        <Muted>Sign in with a staff account to manage customers, leads, and visits.</Muted>
      </Screen>
    );
  }

  const manager = isManager(user.role);
  const field = user.role === "SALES_EXECUTIVE" || user.role === "REGIONAL_SALES_MANAGER";

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={styles.kicker}>Sales</Text>
        <Text style={styles.title}>Hello, {user.firstName}</Text>
        <Muted>{user.role.replaceAll("_", " ")}</Muted>
        <Button label="Notifications" variant="secondary" onPress={() => navigation.navigate("Notifications")} />
        {user.role === "SUPER_ADMIN" ||
        user.role === "DIRECTOR_MANAGEMENT" ||
        user.role === "SALES_HEAD" ||
        user.role === "REGIONAL_SALES_MANAGER" ||
        user.role === "SALES_EXECUTIVE" ? (
          <Button label="Dashboard" onPress={() => navigation.navigate("Dashboard")} />
        ) : null}
        {user.role !== "TECHNICAL_TEAM" && user.role !== "CUSTOMER_DEALER" ? (
          <Button label="Reports" variant="secondary" onPress={() => navigation.navigate("Reports")} />
        ) : null}

        {user.role !== "CUSTOMER_DEALER" ? (
          <Button label="Customers" onPress={() => navigation.navigate("CustomerList")} />
        ) : null}

        {user.role === "SALES_EXECUTIVE" ||
        user.role === "SALES_HEAD" ||
        user.role === "REGIONAL_SALES_MANAGER" ||
        user.role === "SUPER_ADMIN" ||
        user.role === "DIRECTOR_MANAGEMENT" ||
        user.role === "TECHNICAL_TEAM" ||
        user.role === "ACCOUNTS_TEAM" ? (
          <Button label="Quotations" variant="secondary" onPress={() => navigation.navigate("QuotationList")} />
        ) : null}

        {user.role === "SALES_EXECUTIVE" || user.role === "SALES_HEAD" || user.role === "SUPER_ADMIN" ? (
          <Button label="Create quotation" onPress={() => navigation.navigate("CreateQuotation", {})} />
        ) : null}

        {user.role === "SALES_HEAD" || user.role === "DIRECTOR_MANAGEMENT" || user.role === "SUPER_ADMIN" ? (
          <Button label="Pending approvals" onPress={() => navigation.navigate("PendingApprovals")} />
        ) : null}

        {user.role !== "TECHNICAL_TEAM" ? (
          <Button label="Orders" variant="secondary" onPress={() => navigation.navigate("OrderList")} />
        ) : null}
        {user.role === "OPERATIONS_TEAM" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR_MANAGEMENT" ? (
          <Button label="Stock availability" variant="secondary" onPress={() => navigation.navigate("Inventory")} />
        ) : null}
        {user.role === "OPERATIONS_TEAM" || user.role === "SUPER_ADMIN" || user.role === "DIRECTOR_MANAGEMENT" ? (
          <Button label="Production jobs" variant="secondary" onPress={() => navigation.navigate("ProductionBoard")} />
        ) : null}
        {user.role === "ACCOUNTS_TEAM" || user.role === "DIRECTOR_MANAGEMENT" || user.role === "SUPER_ADMIN" ? (
          <Button label="Invoices" variant="secondary" onPress={() => navigation.navigate("InvoiceList", {})} />
        ) : null}
        {user.role === "ACCOUNTS_TEAM" || user.role === "DIRECTOR_MANAGEMENT" || user.role === "SUPER_ADMIN" ? (
          <Button label="Outstanding balances" variant="secondary" onPress={() => navigation.navigate("InvoiceList", { outstanding: true })} />
        ) : null}
        {user.role === "DIRECTOR_MANAGEMENT" || user.role === "SUPER_ADMIN" || user.role === "SALES_HEAD" ? (
          <Button label="Order pipeline" onPress={() => navigation.navigate("OrderPipeline")} />
        ) : null}

        {field || manager ? (
          <Button
            label={manager ? "Team leads" : "My leads"}
            variant="secondary"
            onPress={() => (manager ? navigation.navigate("TeamLeads") : navigation.navigate("LeadList", { mine: true }))}
          />
        ) : null}

        {user.role === "SALES_EXECUTIVE" ? (
          <Button label="My leads" variant="secondary" onPress={() => navigation.navigate("LeadList", { mine: true })} />
        ) : null}

        {field ? <Button label="New field lead" variant="secondary" onPress={() => navigation.navigate("LeadForm")} /> : null}
        {field || manager ? <Button label="My visits" variant="secondary" onPress={() => navigation.navigate("VisitHistory")} /> : null}
        {field ? <Button label="Follow-ups" variant="secondary" onPress={() => navigation.navigate("FollowUpList")} /> : null}
        {manager ? <Button label="Territory performance" onPress={() => navigation.navigate("Performance")} /> : null}
        {user.role === "SALES_EXECUTIVE" || manager ? (
          <Button label="Enquiry inbox" variant="secondary" onPress={() => navigation.navigate("EnquiryInbox")} />
        ) : null}

        {followUps.length ? (
          <View style={styles.card}>
            <Text style={styles.section}>Upcoming follow-ups</Text>
            {followUps.slice(0, 4).map((item) => (
              <Pressable key={item.id} onPress={() => navigation.navigate("FollowUpList")}>
                <Text style={styles.item}>{item.note}</Text>
                <Muted>
                  {new Date(item.dueAt).toLocaleDateString()}
                  {item.customer ? ` · ${item.customer.companyName}` : ""}
                  {item.overdue ? " · overdue" : ""}
                </Muted>
              </Pressable>
            ))}
          </View>
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  kicker: { color: colors.copper, fontWeight: "700", letterSpacing: 1.2, textTransform: "uppercase", fontSize: 12 },
  title: { fontSize: 28, fontWeight: "700", color: colors.ink },
  card: {
    backgroundColor: colors.card,
    borderRadius: 14,
    padding: spacing.md,
    gap: 8,
    borderWidth: 1,
    borderColor: colors.line,
    marginTop: 8,
  },
  section: { fontWeight: "700", color: colors.ink },
  item: { color: colors.ink, fontWeight: "600", marginTop: 6 },
});
