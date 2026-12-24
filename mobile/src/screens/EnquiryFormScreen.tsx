import React, { useMemo, useRef, useState } from "react";
import { useProduct } from "../api/catalogue";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import {
  Alert,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { api } from "../api/client";
import { useAuth } from "../auth/AuthContext";
import { Button, Muted, Screen } from "../components/ui";
import { palette, spacing } from "../theme";
import { CatalogueStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CatalogueStackParamList, "EnquiryForm">;

const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

type DeliveryMode = "road" | "courier" | "pickup" | "rail" | "sea";

const DELIVERY_OPTIONS: { id: DeliveryMode; label: string; detail: string }[] = [
  { id: "road", label: "By Road", detail: "Transport / Freight" },
  { id: "courier", label: "Courier", detail: "Small / sample orders" },
  { id: "pickup", label: "Self Pickup", detail: "From Indore facility" },
  { id: "rail", label: "By Rail", detail: "Wagon / rake movement" },
  { id: "sea", label: "Sea", detail: "Export freight" },
];

function Choice({
  label,
  options,
  value,
  onChange,
}: {
  label: string;
  options: string[];
  value: string;
  onChange: (value: string) => void;
}) {
  if (!options.length) return null;
  return (
    <View style={styles.choice}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.choiceRow}>
        {options.map((option) => {
          const selected = value === option;
          return (
            <Pressable key={option} onPress={() => onChange(option)} style={[styles.pill, selected && styles.pillOn]}>
              <Text style={[styles.pillText, selected && styles.pillTextOn]}>{option}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function FormField({
  label,
  value,
  onChangeText,
  placeholder,
  keyboardType,
  autoCapitalize,
  onBlur,
  onEndEditing,
  mono,
  error,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  keyboardType?: "default" | "phone-pad" | "email-address" | "decimal-pad" | "number-pad";
  autoCapitalize?: "none" | "characters";
  onBlur?: () => void;
  onEndEditing?: () => void;
  mono?: boolean;
  error?: string | null;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor={palette.steel400}
        keyboardType={keyboardType}
        autoCapitalize={autoCapitalize}
        onBlur={onBlur}
        onEndEditing={onEndEditing}
        style={[styles.input, mono && styles.mono, error ? styles.inputError : null]}
      />
      {error ? <Text style={styles.inlineError}>{error}</Text> : null}
    </View>
  );
}

function Section({
  icon,
  title,
  trailing,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  trailing?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.card}>
      <View style={styles.cardHead}>
        <View style={styles.cardTitleRow}>
          <View style={styles.iconBadge}>{icon}</View>
          <Text style={styles.cardTitle}>{title}</Text>
        </View>
        {trailing}
      </View>
      {children}
    </View>
  );
}

function DeliveryIcon({ mode, color }: { mode: DeliveryMode; color: string }) {
  if (mode === "road") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d="M3.5 15.2V8.8h9.2v6.4" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
        <Path d="M12.7 11h4.2l2.6 3v1.2h-6.8" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
        <Circle cx={7.2} cy={16.4} r={1.5} stroke={color} strokeWidth={1.7} />
        <Circle cx={16.5} cy={16.4} r={1.5} stroke={color} strokeWidth={1.7} />
      </Svg>
    );
  }
  if (mode === "courier") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x={4} y={7} width={16} height={11} rx={1.6} stroke={color} strokeWidth={1.7} />
        <Path d="M4 11h16M12 7v11" stroke={color} strokeWidth={1.7} />
      </Svg>
    );
  }
  if (mode === "pickup") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Path d="M6 10.5 12 5l6 5.5V19H6v-8.5Z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
        <Path d="M10 19v-5h4v5" stroke={color} strokeWidth={1.7} />
      </Svg>
    );
  }
  if (mode === "rail") {
    return (
      <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
        <Rect x={6} y={4} width={12} height={12} rx={2} stroke={color} strokeWidth={1.7} />
        <Path d="M8 19h8M9 16.5 7.5 20M15 16.5 16.5 20" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
        <Circle cx={9.2} cy={12.2} r={1} fill={color} />
        <Circle cx={14.8} cy={12.2} r={1} fill={color} />
      </Svg>
    );
  }
  return (
    <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
      <Path d="M4 15.5c2.2 2 4.6 3 8 3s5.8-1 8-3" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M7 15.2c.5-3.2 2.3-5.8 5-7.4 2.7 1.6 4.5 4.2 5 7.4" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M12 4.5v3.2" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

export function EnquiryFormScreen({ route, navigation }: Props) {
  const { user } = useAuth();
  const isCustomer = user?.role === "CUSTOMER_DEALER";
  const { data: product } = useProduct(route.params.productId);
  const tabBarInset = useTabBarInset();
  const { width } = useWindowDimensions();
  const twoColumn = width >= 700;
  const [guestName, setGuestName] = useState("");
  const [guestEmail, setGuestEmail] = useState("");
  const [guestPhone, setGuestPhone] = useState("");
  const [guestCompany, setGuestCompany] = useState("");
  const [diameter, setDiameter] = useState("");
  const [grade, setGrade] = useState("");
  const [core, setCore] = useState("");
  const [length, setLength] = useState("");
  const [pieces, setPieces] = useState("");
  const [application, setApplication] = useState("");
  const [delivery, setDelivery] = useState("");
  const [message, setMessage] = useState("");
  const [expectedDate, setExpectedDate] = useState("");
  const [gstRegistered, setGstRegistered] = useState(false);
  const [gstin, setGstin] = useState("");
  const gstinRef = useRef("");
  const [billingName, setBillingName] = useState("");
  const [gstinError, setGstinError] = useState<string | null>(null);
  const [deliveryMode, setDeliveryMode] = useState<DeliveryMode | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [reference, setReference] = useState<string | null>(null);

  const diameters = useMemo(
    () => (product?.specRows ?? []).map((row) => String(row.diameterMm)),
    [product],
  );
  const grades = useMemo(
    () => [...new Set((product?.specColumns ?? []).flatMap((column) => (column.grade ? [column.grade] : [])))],
    [product],
  );
  const cores = useMemo(
    () => [...new Set((product?.specColumns ?? []).flatMap((column) => (column.core ? [column.core] : [])))],
    [product],
  );
  const applications = product?.applications?.map((item) => item.title) ?? [];
  const productName = product?.name ?? route.params.productName;
  const construction = product?.constructionCode || product?.construction;

  function validateGstin() {
    const value = gstinRef.current.trim().toUpperCase();
    if (!gstRegistered || !value) {
      setGstinError(null);
      return;
    }
    setGstinError(GSTIN_PATTERN.test(value) ? null : "Enter a valid 15-character GSTIN");
  }

  async function submit() {
    setError(null);
    setSubmitting(true);
    try {
      const enquiry = await api<{ enquiryNumber: string }>("/api/enquiries", {
        method: "POST",
        body: JSON.stringify({
          message,
          guestName: isCustomer ? undefined : guestName,
          guestEmail: isCustomer ? undefined : guestEmail || undefined,
          guestPhone: isCustomer ? undefined : guestPhone,
          guestCompany: isCustomer ? undefined : guestCompany || undefined,
          products: [
            {
              productId: route.params.productId,
              diameterMm: diameter ? Number(diameter) : undefined,
              grade: grade || undefined,
              coreType: core || undefined,
              quantity: length ? Number(length) : undefined,
              unit: "metre",
              pieces: pieces ? Number(pieces) : undefined,
              application: application || undefined,
              delivery: delivery || undefined,
            },
          ],
        }),
      });
      setReference(enquiry.enquiryNumber);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to submit enquiry");
    } finally {
      setSubmitting(false);
    }
  }

  if (reference) {
    return (
      <Screen style={styles.success}>
        <Text style={styles.successTitle}>Enquiry received</Text>
        <Text style={styles.reference}>{reference}</Text>
        <Muted>The sales team will price this requirement. There is no public price and no checkout.</Muted>
        <Button label="Back to categories" onPress={() => navigation.popToTop()} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: tabBarInset + spacing.lg }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.productCard}>
          <Text style={styles.kicker}>REQUEST A QUOTATION</Text>
          <Text style={styles.productName}>{productName}</Text>
          {construction ? <Text style={styles.construction}>Construction: {construction}</Text> : null}
        </View>

        <Section
          title="Contact Details"
          icon={
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Circle cx={12} cy={8} r={3} stroke={palette.orange500} strokeWidth={1.8} />
              <Path d="M5.5 19c1.2-3 3.4-4.5 6.5-4.5s5.3 1.5 6.5 4.5" stroke={palette.orange500} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          }
        >
          {!isCustomer ? (
            <>
              <View style={[styles.grid, twoColumn && styles.gridWide]}>
                <View style={styles.gridItem}>
                  <FormField label="Your name" value={guestName} onChangeText={setGuestName} placeholder="e.g. Rohan Mehta" />
                </View>
                <View style={styles.gridItem}>
                  <FormField label="Company" value={guestCompany} onChangeText={setGuestCompany} placeholder="e.g. Mehta Engineering Pvt. Ltd." />
                </View>
              </View>
              <View style={[styles.grid, twoColumn && styles.gridWide]}>
                <View style={styles.gridItem}>
                  <FormField label="Phone" value={guestPhone} onChangeText={setGuestPhone} placeholder="+91 98XXX XXXXX" keyboardType="phone-pad" />
                </View>
                <View style={styles.gridItem}>
                  <FormField
                    label="Email"
                    value={guestEmail}
                    onChangeText={setGuestEmail}
                    placeholder="name@company.com"
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>
            </>
          ) : (
            <Muted>This enquiry will be filed against your company account.</Muted>
          )}
        </Section>

        <Section
          title="Product Specification"
          icon={
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path d="M5 7h14M5 12h14M5 17h9" stroke={palette.orange500} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          }
        >
          <Choice label="Diameter (mm)" options={diameters} value={diameter} onChange={setDiameter} />
          <Choice label="Tensile grade" options={grades} value={grade} onChange={setGrade} />
          <Choice label="Core type" options={cores} value={core} onChange={setCore} />
          <Choice label="Application" options={applications} value={application} onChange={setApplication} />
          <View style={[styles.grid, twoColumn && styles.gridWide]}>
            <View style={styles.gridItem}>
              <FormField
                label="Quantity required (meters)"
                value={length}
                onChangeText={setLength}
                placeholder="e.g. 500"
                keyboardType="decimal-pad"
              />
            </View>
            <View style={styles.gridItem}>
              <FormField
                label="Expected delivery date"
                value={expectedDate}
                onChangeText={setExpectedDate}
                placeholder="DD / MM / YYYY"
              />
            </View>
          </View>
          <FormField label="Quantity" value={pieces} onChangeText={setPieces} placeholder="Number of pieces" keyboardType="number-pad" />
          <FormField label="Notes" value={message} onChangeText={setMessage} placeholder="Any other requirement" />
        </Section>

        <Section
          title="Billing Details"
          icon={
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Rect x={5} y={4} width={14} height={16} rx={2} stroke={palette.orange500} strokeWidth={1.8} />
              <Path d="M8 9h8M8 13h5" stroke={palette.orange500} strokeWidth={1.8} strokeLinecap="round" />
            </Svg>
          }
          trailing={
            <View style={styles.toggleRow}>
              <Text style={styles.toggleLabel}>GST Registered</Text>
              <Switch
                value={gstRegistered}
                onValueChange={(value) => {
                  setGstRegistered(value);
                  if (!value) setGstinError(null);
                }}
                trackColor={{ false: palette.steel200, true: palette.orange500 }}
                thumbColor={palette.white}
              />
            </View>
          }
        >
          {gstRegistered ? (
            <View style={[styles.grid, twoColumn && styles.gridWide]}>
              <View style={styles.gridItem}>
                <FormField
                  label="GSTIN"
                  value={gstin}
                  onChangeText={(value) => {
                    const next = value.toUpperCase();
                    gstinRef.current = next;
                    setGstin(next);
                    if (gstinError) setGstinError(null);
                  }}
                  placeholder="22AAAAA0000A1Z5"
                  autoCapitalize="characters"
                  mono
                  onBlur={validateGstin}
                  onEndEditing={validateGstin}
                  error={gstinError}
                />
              </View>
              <View style={styles.gridItem}>
                <FormField
                  label="Billing company name"
                  value={billingName}
                  onChangeText={setBillingName}
                  placeholder="Same as company name, or enter GST-registered name"
                />
              </View>
            </View>
          ) : (
            <Text style={styles.helper}>Leave blank if this is a non-GST / individual enquiry</Text>
          )}
        </Section>

        <Section
          title="Mode of Delivery"
          icon={
            <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
              <Path d="M3.5 15V9h9v6" stroke={palette.orange500} strokeWidth={1.8} strokeLinejoin="round" />
              <Path d="M12.5 11h4l2.5 2.8V15h-6.5" stroke={palette.orange500} strokeWidth={1.8} strokeLinejoin="round" />
              <Circle cx={7} cy={16.2} r={1.4} stroke={palette.orange500} strokeWidth={1.8} />
              <Circle cx={16.2} cy={16.2} r={1.4} stroke={palette.orange500} strokeWidth={1.8} />
            </Svg>
          }
        >
          <View style={[styles.deliveryRow, !twoColumn && styles.deliveryStack]}>
            {DELIVERY_OPTIONS.map((option) => {
              const selected = deliveryMode === option.id;
              return (
                <Pressable
                  key={option.id}
                  onPress={() => setDeliveryMode(option.id)}
                  style={[styles.deliveryCard, selected && styles.deliveryCardOn]}
                >
                  <DeliveryIcon mode={option.id} color={selected ? palette.orange500 : palette.steel500} />
                  <Text style={styles.deliveryLabel}>{option.label}</Text>
                  <Text style={styles.deliveryDetail}>{option.detail}</Text>
                </Pressable>
              );
            })}
          </View>
          <FormField
            label="Delivery requirements"
            value={delivery}
            onChangeText={setDelivery}
            placeholder="Optional delivery note"
          />
        </Section>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button label="Submit Enquiry" onPress={() => void submit()} loading={submitting} />
        <Text style={styles.responseNote}>Our team typically responds within 24 hours</Text>
        {!user ? (
          <Button
            label="Continue without an account"
            variant="ghost"
            onPress={() => Alert.alert("Guest enquiry", "A name and phone number are enough. Sign in from Account only if you want the enquiry linked to a company.")}
          />
        ) : null}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { padding: spacing.md, gap: 14, paddingBottom: 48, backgroundColor: palette.paper },
  success: { padding: spacing.md, gap: spacing.sm },
  successTitle: { fontSize: 26, fontWeight: "800", color: palette.ink },
  reference: { fontSize: 18, fontWeight: "700", color: palette.orange500 },
  productCard: {
    backgroundColor: palette.graphite850,
    borderRadius: 16,
    padding: 16,
    gap: 6,
    overflow: "hidden",
  },
  kicker: { color: palette.orange400, fontSize: 11, fontWeight: "800", letterSpacing: 0.8 },
  productName: { color: palette.white, fontSize: 20, fontWeight: "800", lineHeight: 26 },
  construction: { color: palette.steel300, fontSize: 13 },
  card: {
    backgroundColor: palette.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#EFEDE9",
    padding: 16,
    gap: 12,
  },
  cardHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
  cardTitleRow: { flexDirection: "row", alignItems: "center", gap: 8, flexShrink: 1 },
  iconBadge: {
    width: 28,
    height: 28,
    borderRadius: 8,
    backgroundColor: palette.orange100,
    alignItems: "center",
    justifyContent: "center",
  },
  cardTitle: { color: palette.ink, fontSize: 16, fontWeight: "800" },
  toggleRow: { flexDirection: "row", alignItems: "center", gap: 8 },
  toggleLabel: { color: palette.inkSoft, fontSize: 12, fontWeight: "700" },
  grid: { gap: 12 },
  gridWide: { flexDirection: "row" },
  gridItem: { flex: 1 },
  field: { gap: 6 },
  fieldLabel: { color: palette.inkSoft, fontSize: 13, fontWeight: "700" },
  input: {
    minHeight: 46,
    borderWidth: 1,
    borderColor: palette.steel200,
    borderRadius: 12,
    paddingHorizontal: 12,
    color: palette.ink,
    backgroundColor: palette.white,
  },
  mono: { fontFamily: Platform.select({ ios: "Menlo", android: "monospace", default: "monospace" }) },
  inputError: { borderColor: palette.danger600 },
  inlineError: { color: palette.danger600, fontSize: 12 },
  helper: { color: palette.steel500, fontSize: 13, lineHeight: 18 },
  choice: { gap: 8 },
  choiceRow: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    minWidth: 40,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: palette.steel200,
    backgroundColor: palette.white,
    paddingHorizontal: 12,
    paddingVertical: 8,
    alignItems: "center",
  },
  pillOn: { backgroundColor: palette.orange500, borderColor: palette.orange500 },
  pillText: { color: palette.ink, fontWeight: "700" },
  pillTextOn: { color: palette.graphite850 },
  deliveryRow: { flexDirection: "row", flexWrap: "wrap", gap: 10 },
  deliveryStack: { flexDirection: "column" },
  deliveryCard: {
    flexGrow: 1,
    flexBasis: 140,
    borderWidth: 1,
    borderColor: palette.steel200,
    borderRadius: 14,
    padding: 12,
    gap: 4,
    backgroundColor: palette.white,
  },
  deliveryCardOn: { borderColor: palette.orange500, backgroundColor: palette.orange100 },
  deliveryLabel: { color: palette.ink, fontWeight: "800", marginTop: 4 },
  deliveryDetail: { color: palette.steel500, fontSize: 12 },
  error: { color: palette.danger600 },
  responseNote: { color: palette.steel500, fontSize: 12, textAlign: "center" },
});
