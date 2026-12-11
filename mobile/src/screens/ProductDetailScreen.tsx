import React, { useEffect, useState } from "react";
import { ActivityIndicator, Image, Linking, ScrollView, StyleSheet, Text, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { api, Product } from "../api/client";
import { Body, Button, Muted, Screen } from "../components/ui";
import { colors, spacing } from "../theme";
import { CatalogueStackParamList } from "../navigation/types";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductDetail">;

function Spec({ label, value }: { label: string; value: string | number | null | undefined }) {
  if (value == null || value === "") return null;
  return (
    <View style={styles.spec}>
      <Muted>{label}</Muted>
      <Text style={styles.specValue}>{String(value)}</Text>
    </View>
  );
}

export function ProductDetailScreen({ route, navigation }: Props) {
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    api<Product>(`/api/products/${route.params.productId}`)
      .then((data) => {
        if (!cancelled) setProduct(data);
      })
      .catch((err: Error) => {
        if (!cancelled) setError(err.message);
      });
    return () => {
      cancelled = true;
    };
  }, [route.params.productId]);

  if (error) {
    return (
      <Screen style={styles.center}>
        <Text style={{ color: colors.danger }}>{error}</Text>
      </Screen>
    );
  }

  if (!product) {
    return (
      <Screen style={styles.center}>
        <ActivityIndicator color={colors.navy} />
      </Screen>
    );
  }

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        {product.images[0] ? <Image source={{ uri: product.images[0].url }} style={styles.image} /> : null}
        <Text style={styles.name}>{product.name}</Text>
        <Muted>
          {product.sku} · {product.category.name}
        </Muted>
        <Body>{product.description}</Body>
        <View style={styles.grid}>
          <Spec label="Segment" value={product.segment} />
          <Spec label="Diameter" value={`${product.diameterMm} mm`} />
          <Spec label="Construction" value={product.construction} />
          <Spec label="Grade" value={product.grade} />
          <Spec label="Coating" value={product.coating} />
          <Spec label="Core" value={product.coreType} />
          <Spec label="Lay" value={product.layDirection} />
          <Spec label="Breaking load" value={`${product.breakingLoadKn} kN`} />
          <Spec label="Tensile strength" value={product.tensileStrengthMpa ? `${product.tensileStrengthMpa} MPa` : null} />
          <Spec label="Weight" value={product.weightPerMeterKg ? `${product.weightPerMeterKg} kg/m` : null} />
          <Spec label="Standard" value={product.standard} />
          <Spec label="Minimum order" value={product.minOrderQty ? `${product.minOrderQty} ${product.unit}` : null} />
        </View>
        {product.datasheets.map((sheet) => (
          <Button key={sheet.id} label={sheet.title} variant="secondary" onPress={() => void Linking.openURL(sheet.fileUrl)} />
        ))}
        <Button
          label="Send enquiry"
          onPress={() => navigation.navigate("EnquiryForm", { productId: product.id, productName: product.name })}
        />
        <Muted>Prices are issued only on a quotation for your account.</Muted>
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: "center", justifyContent: "center" },
  content: { padding: spacing.md, gap: spacing.sm, paddingBottom: 40 },
  image: { width: "100%", height: 220, borderRadius: 14, backgroundColor: "#E4E9EC" },
  name: { fontSize: 24, fontWeight: "700", color: colors.ink, marginTop: 8 },
  grid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 8 },
  spec: {
    width: "47%",
    backgroundColor: colors.card,
    borderRadius: 10,
    padding: 10,
    borderWidth: 1,
    borderColor: colors.line,
  },
  specValue: { color: colors.ink, fontWeight: "600", marginTop: 2 },
});
