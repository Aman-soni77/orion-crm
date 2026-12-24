import React, { useCallback, useLayoutEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { useAuth } from "../../auth/AuthContext";
import { AlertPanel } from "../../components/dashboard/AlertPanel";
import { EnquiryCard } from "../../components/dashboard/EnquiryCard";
import { LeaderboardPanel } from "../../components/dashboard/LeaderboardPanel";
import { QuickActionButton } from "../../components/dashboard/QuickActionButton";
import { RoleBadge } from "../../components/dashboard/RoleBadge";
import { StatCard } from "../../components/dashboard/StatCard";
import { Icon } from "../../design/Icon";
import { RootStackParamList } from "../../navigation/types";
import {
  adminStats,
  alertItems,
  dashboardLayout,
  leaderboardRows,
  loadDashboard,
  LoadedDashboard,
  salesStats,
} from "./dashboardModel";

export function DashboardScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const wide = width >= 900;
  const [data, setData] = useState<LoadedDashboard | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!user) {
        setLoading(false);
        setError("Sign in to view the dashboard.");
        return;
      }
      let active = true;
      setLoading(true);
      setError(null);
      loadDashboard(user)
        .then((result) => {
          if (!active) return;
          setData(result);
          if (!result.dashboard && result.errors.length) setError(result.errors[0]);
        })
        .catch((err) => {
          if (active) setError(err instanceof Error ? err.message : "Unable to load dashboard");
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }, [user]),
  );

  if (!user) {
    return (
      <View style={[styles.page, { paddingTop: insets.top + 16 }]}>
        <Text style={styles.title}>Dashboard</Text>
        <Text style={styles.muted}>Sign in to view the dashboard.</Text>
      </View>
    );
  }

  const layout = dashboardLayout(user.role);
  const admin = layout === "admin" && data ? adminStats(data) : null;
  const sales = layout === "sales" && data ? salesStats(data) : null;
  const recent = (data?.enquiries ?? []).slice(0, 4);
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();
  const showLeaderboard = user.role === "SALES_HEAD";

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12, paddingBottom: insets.bottom + 28 }]}>
        <View style={styles.header}>
          <View style={styles.headerLeft}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Back"
              onPress={() => navigation.goBack()}
              style={styles.back}
            >
              <Icon name="chevronLeft" size={20} color="#17181B" />
            </Pressable>
            <Text style={styles.title}>Dashboard</Text>
          </View>
          <View style={styles.headerRight}>
            <RoleBadge role={user.role} />
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Search catalogue"
              onPress={() => navigation.navigate("Main", { screen: "Products", params: { screen: "ProductList" } })}
              style={styles.iconButton}
            >
              <Icon name="search" size={18} color="#17181B" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account"
              onPress={() => navigation.navigate("Main", { screen: "Account" })}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.eyebrow}>ORION ROPES</Text>
        <Text style={styles.welcome}>Welcome back, {user.firstName}</Text>

        {loading ? <ActivityIndicator color="#E8792F" style={styles.loader} /> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
        {notice ? <Text style={styles.notice}>{notice}</Text> : null}

        <View style={[styles.stats, wide && styles.statsWide]}>
          {loading && !data ? <Text style={styles.muted}>Loading figures…</Text> : null}
          {layout === "admin" && admin ? (
            <>
              <StatCard label="Total enquiries" value={admin.totalEnquiries} icon="chat" />
              <StatCard label="Active orders" value={admin.activeOrders} icon="box" />
              <StatCard
                label="Low stock items"
                value={admin.lowStock}
                icon="layers"
                warning
                caption="No low-stock threshold is configured"
              />
              <StatCard label="Registered dealers" value={admin.dealers} icon="users" />
            </>
          ) : null}
          {layout === "sales" && sales ? (
            <>
              <StatCard label="My open enquiries" value={sales.openEnquiries} icon="chat" />
              <StatCard label="Quotations sent" value={sales.quotationsSent} icon="document" />
              <StatCard
                label="Converted this month"
                value={sales.convertedThisMonth}
                icon="check"
                caption="Converted enquiries created this month"
              />
              <StatCard
                label="Monthly target"
                value={sales.monthlyTarget}
                icon="trend"
                caption="No monthly target is configured"
              />
            </>
          ) : null}
        </View>

        <View style={styles.actions}>
          {layout === "admin" ? (
            <>
              <QuickActionButton
                label="Manage Users"
                icon="users"
                onPress={() => setNotice("User management is not available in the app yet.")}
              />
              <QuickActionButton
                label="Product Catalogue"
                icon="layers"
                onPress={() => navigation.navigate("Main", { screen: "Products", params: { screen: "ProductList" } })}
              />
              <QuickActionButton label="Reports" icon="chart" onPress={() => navigation.navigate("Reports")} />
              {user.role === "SUPER_ADMIN" ? (
                <QuickActionButton
                  label="System Settings"
                  icon="settings"
                  badge="SUPER ADMIN ONLY"
                  onPress={() => setNotice("System settings are not available in the app yet.")}
                />
              ) : null}
            </>
          ) : (
            <>
              <QuickActionButton
                label="New Enquiry"
                icon="plus"
                onPress={() => navigation.navigate("Main", { screen: "Products", params: { screen: "ProductList" } })}
              />
              <QuickActionButton label="My Customers" icon="users" onPress={() => navigation.navigate("CustomerList")} />
              <QuickActionButton label="My Quotations" icon="document" onPress={() => navigation.navigate("QuotationList")} />
              {user.role === "SALES_HEAD" ? (
                <QuickActionButton
                  label="Team Overview"
                  icon="chart"
                  badge="SALES HEAD ONLY"
                  onPress={() => navigation.navigate("Performance")}
                />
              ) : null}
            </>
          )}
        </View>

        <View style={[styles.lower, wide && styles.lowerWide]}>
          <View style={[styles.enquiries, wide && styles.enquiriesWide]}>
            <View style={styles.sectionHead}>
              <Text style={styles.sectionTitle}>{layout === "sales" ? "My Recent Enquiries" : "Recent Enquiries"}</Text>
              <Pressable onPress={() => navigation.navigate("EnquiryInbox")}>
                <Text style={styles.viewAll}>View all →</Text>
              </Pressable>
            </View>
            {recent.length ? (
              recent.map((enquiry) => (
                <EnquiryCard key={enquiry.id} enquiry={enquiry} onPress={() => navigation.navigate("EnquiryInbox")} />
              ))
            ) : !loading ? (
              <Text style={styles.muted}>No enquiries yet.</Text>
            ) : null}
          </View>

          {layout === "admin" ? (
            <View style={wide ? styles.sideWide : undefined}>
              <AlertPanel items={alertItems(data?.notices ?? [])} />
            </View>
          ) : null}
          {showLeaderboard ? (
            <View style={wide ? styles.sideWide : undefined}>
              <LeaderboardPanel rows={leaderboardRows(data?.dashboard ?? null)} />
            </View>
          ) : null}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FAFAF9" },
  content: { paddingHorizontal: 16, gap: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 8 },
  headerLeft: { flexDirection: "row", alignItems: "center", gap: 4, flexShrink: 1 },
  headerRight: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1, flexWrap: "wrap", justifyContent: "flex-end" },
  back: { width: 32, height: 32, alignItems: "center", justifyContent: "center" },
  title: { fontSize: 22, fontWeight: "800", color: "#17181B" },
  iconButton: { width: 34, height: 34, alignItems: "center", justifyContent: "center" },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: "#1D1E21",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 11, fontWeight: "800" },
  eyebrow: { color: "#E8792F", fontSize: 11, fontWeight: "800", letterSpacing: 1.2, marginTop: 8 },
  welcome: { fontSize: 26, lineHeight: 32, fontWeight: "800", color: "#17181B" },
  loader: { marginTop: 8 },
  stats: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  statsWide: { flexWrap: "nowrap" },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 16,
    padding: 10,
  },
  lower: { gap: 12 },
  lowerWide: { flexDirection: "row", alignItems: "stretch" },
  enquiries: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 6,
  },
  enquiriesWide: { flex: 1.6 },
  sideWide: { flex: 1 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 4 },
  sectionTitle: { fontSize: 16, fontWeight: "800", color: "#17181B" },
  viewAll: { color: "#E8792F", fontSize: 13, fontWeight: "700" },
  muted: { color: "#6B6B6E", fontSize: 13, paddingVertical: 12 },
  error: { color: "#C4453B", fontSize: 13 },
  notice: { color: "#CC7A3E", fontSize: 13 },
});
