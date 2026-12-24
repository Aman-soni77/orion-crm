import React, { useCallback, useLayoutEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { useFocusEffect, useNavigation } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { api } from "../../api/client";
import { FollowUpRecord } from "../../api/crm";
import { QuotationRecord } from "../../api/quotations";
import { useAuth } from "../../auth/AuthContext";
import { RoleBadge } from "../../components/dashboard/RoleBadge";
import { MenuTile } from "../../components/menu/MenuTile";
import { Muted, Screen } from "../../components/ui";
import { Icon } from "../../design/Icon";
import { RootStackParamList } from "../../navigation/types";
import {
  canSeePendingApprovals,
  departmentLabel,
  primaryAction,
  WorkHubRoute,
  workHubItems,
} from "./workHubModel";

const GAP = 10;
const PAD = 16;

export function WorkHubScreen() {
  const { user } = useAuth();
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [followUps, setFollowUps] = useState<FollowUpRecord[]>([]);
  const [unread, setUnread] = useState(0);
  const [pendingApprovals, setPendingApprovals] = useState(0);

  useLayoutEffect(() => {
    navigation.setOptions({ headerShown: false });
  }, [navigation]);

  useFocusEffect(
    useCallback(() => {
      if (!user || user.role === "CUSTOMER_DEALER") return;
      api<FollowUpRecord[]>("/api/follow-ups?mine=true")
        .then(setFollowUps)
        .catch(() => setFollowUps([]));
      api<{ unread: number }>("/api/notifications")
        .then((result) => setUnread(result.unread ?? 0))
        .catch(() => setUnread(0));
      if (canSeePendingApprovals(user.role)) {
        api<QuotationRecord[]>("/api/quotations/pending-approvals")
          .then((rows) => setPendingApprovals(rows.length))
          .catch(() => setPendingApprovals(0));
      } else {
        setPendingApprovals(0);
      }
    }, [user]),
  );

  const items = useMemo(() => (user ? workHubItems(user.role) : []), [user]);
  const tileWidth = Math.floor((width - PAD * 2 - GAP * 2) / 3);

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

  if (!user) {
    return (
      <Screen style={styles.guest}>
        <Text style={styles.guestTitle}>Sales workspace</Text>
        <Muted>Sign in with a staff account to manage customers, leads, and visits.</Muted>
      </Screen>
    );
  }

  const cta = primaryAction(user.role);
  const initials = `${user.firstName.charAt(0)}${user.lastName.charAt(0)}`.toUpperCase();

  return (
    <View style={styles.page}>
      <ScrollView contentContainerStyle={[styles.content, { paddingTop: insets.top + 12 }]}>
        <View style={styles.header}>
          <View style={styles.headerCopy}>
            <Text style={styles.eyebrow}>{departmentLabel(user.role)}</Text>
            <Text style={styles.greeting}>Hello, {user.firstName}</Text>
            <RoleBadge role={user.role} />
          </View>
          <View style={styles.headerActions}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
              onPress={() => navigation.navigate("Notifications")}
              style={styles.bell}
            >
              <Icon name="bell" size={18} color="#17181B" />
              {unread > 0 ? <View style={styles.bellDot} /> : null}
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Account"
              onPress={() => navigation.getParent()?.navigate("Account" as never)}
              style={styles.avatar}
            >
              <Text style={styles.avatarText}>{initials}</Text>
            </Pressable>
          </View>
        </View>

        <Text style={styles.sectionLabel}>QUICK ACTION</Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={cta.label}
          onPress={() => openRoute(cta.route)}
          style={({ pressed }) => [styles.cta, pressed && styles.pressed]}
        >
          <View style={styles.ctaIcon}>
            <Icon name="plus" size={20} color="#FFFFFF" />
          </View>
          <View style={styles.ctaCopy}>
            <Text style={styles.ctaTitle}>{cta.label}</Text>
            <Text style={styles.ctaCaption}>{cta.caption}</Text>
          </View>
          <Icon name="chevronRight" size={18} color="#FFFFFF" />
        </Pressable>

        <Text style={styles.sectionLabel}>MENU</Text>
        <View style={styles.grid}>
          {items.map((item) => (
            <MenuTile
              key={item.key}
              label={item.label}
              icon={item.icon}
              tone={item.tone}
              width={tileWidth}
              badge={item.badge === "notifications" ? unread : item.badge === "approvals" ? pendingApprovals : undefined}
              onPress={() => openRoute(item.route)}
            />
          ))}
        </View>

        {followUps.length ? (
          <View style={styles.followCard}>
            <Text style={styles.followTitle}>Upcoming follow-ups</Text>
            {followUps.slice(0, 4).map((item) => (
              <Pressable key={item.id} onPress={() => navigation.navigate("FollowUpList")}>
                <Text style={styles.followItem}>{item.note}</Text>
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
    </View>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: "#FAFAF9" },
  content: { paddingHorizontal: PAD, paddingBottom: 28, gap: 12 },
  guest: { padding: 16, gap: 12, backgroundColor: "#FAFAF9" },
  guestTitle: { fontSize: 28, fontWeight: "800", color: "#17181B" },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", gap: 12 },
  headerCopy: { flex: 1, gap: 8 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8, paddingTop: 4 },
  eyebrow: { color: "#E8792F", fontSize: 11, fontWeight: "800", letterSpacing: 1.2 },
  greeting: { fontSize: 28, lineHeight: 34, fontWeight: "800", color: "#17181B" },
  bell: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    alignItems: "center",
    justifyContent: "center",
  },
  bellDot: {
    position: "absolute",
    top: 8,
    right: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: "#C4453B",
  },
  avatar: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: "#1D1E21",
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: "#FFFFFF", fontSize: 12, fontWeight: "800" },
  sectionLabel: { color: "#8E8C86", fontSize: 11, fontWeight: "800", letterSpacing: 1.1, marginTop: 6 },
  cta: {
    backgroundColor: "#E8792F",
    borderRadius: 16,
    padding: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  pressed: { opacity: 0.88 },
  ctaIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "rgba(255,255,255,0.22)",
    alignItems: "center",
    justifyContent: "center",
  },
  ctaCopy: { flex: 1, gap: 2 },
  ctaTitle: { color: "#FFFFFF", fontSize: 16, fontWeight: "800" },
  ctaCaption: { color: "#FCEBDD", fontSize: 12 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: GAP },
  followCard: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#ECEAE7",
    borderRadius: 16,
    padding: 16,
    gap: 8,
    marginTop: 4,
  },
  followTitle: { fontWeight: "800", color: "#17181B" },
  followItem: { color: "#17181B", fontWeight: "600", marginTop: 6 },
});
