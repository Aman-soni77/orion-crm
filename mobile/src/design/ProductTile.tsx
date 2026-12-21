import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { rangeLabel } from "../api/catalogue";
import { ProductCard } from "../api/client";
import { CatalogueImage } from "../components/CatalogueImage";
import { palette, radius, shadow, spacing, type } from "../theme";
import { Icon } from "./Icon";
import { PressableScale } from "./PressableScale";
import { Skeleton } from "./Skeleton";

const IMAGE_RATIO = 0.78;

export const ProductTile = memo(function ProductTile({
  product,
  width,
  onOpen,
  onWarm,
}: {
  product: ProductCard;
  width: number;
  onOpen: (product: ProductCard) => void;
  onWarm?: (product: ProductCard) => void;
}) {
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${product.name}, ${product.constructionCode || product.construction}`}
      onPress={() => onOpen(product)}
      onPressIn={onWarm ? () => onWarm(product) : undefined}
      style={[styles.card, { width }]}
    >
      <CatalogueImage images={product.images} width={width} style={[styles.image, { height: width * IMAGE_RATIO }]} />
      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={2}>
          {product.name}
        </Text>
        <Text style={styles.code} numberOfLines={1}>
          {product.constructionCode || product.construction}
        </Text>
        <View style={styles.footer}>
          <View style={styles.range}>
            <Text style={styles.rangeText} numberOfLines={1}>
              ⌀ {rangeLabel(product)}
            </Text>
          </View>
          <View style={styles.arrow}>
            <Icon name="chevronRight" size={14} color={palette.orange600} strokeWidth={2.4} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

export function ProductTileSkeleton({ width }: { width: number }) {
  return (
    <View style={[styles.card, { width }]}>
      <Skeleton style={{ height: width * IMAGE_RATIO, borderRadius: 0 }} />
      <View style={styles.body}>
        <Skeleton style={styles.skelName} />
        <Skeleton style={styles.skelCode} />
        <Skeleton style={styles.skelRange} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: palette.surface,
    borderRadius: radius.lg,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    ...shadow.sm,
  },
  image: { width: "100%" },
  body: { padding: spacing.sm + 2, gap: spacing.xxs, flexGrow: 1 },
  name: { ...type.label, fontSize: 15, lineHeight: 19, fontWeight: "800", color: palette.ink, minHeight: 38 },
  code: { ...type.caption, color: palette.steel500 },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: spacing.xs, gap: spacing.xs },
  range: {
    flexShrink: 1,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 3,
    borderRadius: radius.pill,
    backgroundColor: palette.steel100,
  },
  rangeText: { ...type.caption, color: palette.inkSoft, fontWeight: "700" },
  arrow: {
    width: 26,
    height: 26,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.orange100,
  },
  skelName: { height: 14, width: "85%", marginBottom: 4 },
  skelCode: { height: 11, width: "60%", marginBottom: 6 },
  skelRange: { height: 18, width: "50%", borderRadius: radius.pill },
});
