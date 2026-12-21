import React, { memo, useCallback, useMemo, useState } from "react";
import { Linking, ScrollView, StyleSheet, Text, useWindowDimensions, View } from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import { useIsFocused } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import { StatusBar } from "expo-status-bar";
import Animated, {
  Extrapolation,
  FadeInDown,
  interpolate,
  SharedValue,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { rangeLabel, useProduct } from "../api/catalogue";
import { Product } from "../api/client";
import { CatalogueImage } from "../components/CatalogueImage";
import { ActionButton } from "../design/ActionButton";
import { Collapsible } from "../design/Collapsible";
import { CollapsingTopBar, TOP_BAR_HEIGHT } from "../design/CollapsingTopBar";
import { haptic } from "../design/haptics";
import { Icon } from "../design/Icon";
import { GUTTER } from "../design/layout";
import { PressableScale } from "../design/PressableScale";
import { Skeleton } from "../design/Skeleton";
import { useTabBarInset } from "../navigation/FloatingTabBar";
import { CatalogueStackParamList } from "../navigation/types";
import { motion, palette, radius, shadow, spacing, type } from "../theme";

type Props = NativeStackScreenProps<CatalogueStackParamList, "ProductDetail">;
type ProductImage = Product["images"][number];

/** Content column cap so tablets read like a document rather than a stretched phone layout. */
const MAX_CONTENT_WIDTH = 760;
const SCRIM = ["rgba(11,12,14,0.5)", "rgba(11,12,14,0)", "rgba(11,12,14,0)", "rgba(11,12,14,0.45)"] as const;
const FOOTER_HEIGHT = 64;

/** Website "hero" shots are application photos; the rest are cross-section drawings that must not be cropped. */
function isPhoto(image: ProductImage) {
  return /-hero\./i.test(image.url);
}

export function ProductDetailScreen({ route, navigation }: Props) {
  const { width, height } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const tabBarInset = useTabBarInset();
  const focused = useIsFocused();
  const query = useProduct(route.params.productId);
  const product = query.data ?? null;
  const partial = query.isPlaceholderData;

  const compact = height < 520;
  const heroHeight = Math.round(insets.top + (compact ? height * 0.62 : Math.min(Math.max(width * 0.82, 280), 460)));
  const contentWidth = Math.min(width - insets.left - insets.right, MAX_CONTENT_WIDTH) - GUTTER * 2;

  const scrollY = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    scrollY.value = event.contentOffset.y;
  });
  const parallaxStyle = useAnimatedStyle(() => {
    const y = scrollY.value;
    return {
      transform: [{ translateY: y < 0 ? y / 2 : y * 0.4 }, { scale: y < 0 ? 1 + -y / heroHeight : 1 }],
    };
  });

  const goBack = useCallback(() => {
    if (navigation.canGoBack()) navigation.goBack();
    else navigation.navigate("ProductList");
  }, [navigation]);
  const requestQuote = useCallback(() => {
    if (!product) return;
    navigation.navigate("EnquiryForm", { productId: product.id, productName: product.name });
  }, [navigation, product]);

  const title = product?.name ?? route.params.productName ?? "Product";

  if (query.error && !product) {
    return (
      <View style={[styles.screen, styles.center]}>
        <Icon name="box" size={30} color={palette.steel300} />
        <Text style={styles.errorTitle}>Couldn’t load this construction</Text>
        <Text style={styles.errorCopy}>{query.error.message}</Text>
        <ActionButton label="Try again" variant="secondary" onPress={() => void query.refetch()} />
        <CollapsingTopBar scrollY={scrollY} fadeAt={1} title={title} onBack={goBack} />
      </View>
    );
  }

  return (
    <View style={styles.screen}>
      {focused ? <StatusBar style="light" /> : null}
      <Animated.ScrollView
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: tabBarInset + (compact ? 0 : FOOTER_HEIGHT) + spacing.lg }}
      >
        <View style={[styles.hero, { height: heroHeight }]}>
          <Animated.View style={[StyleSheet.absoluteFill, parallaxStyle]}>
            {product ? (
              <Gallery images={product.images} width={width} height={heroHeight} />
            ) : (
              <Skeleton style={StyleSheet.absoluteFill} />
            )}
          </Animated.View>
          <LinearGradient pointerEvents="none" colors={SCRIM} locations={[0, 0.3, 0.7, 1]} style={StyleSheet.absoluteFill} />
        </View>

        <View style={[styles.sheet, { paddingLeft: insets.left, paddingRight: insets.right }]}>
          <View style={[styles.column, { width: contentWidth }]}>
            <View style={styles.titleBlock}>
              {product?.category ? <Text style={styles.overline}>{product.category.name}</Text> : null}
              <Text style={styles.name}>{title}</Text>
              {product ? (
                <Text style={styles.code} selectable>
                  {product.constructionCode || product.construction}
                </Text>
              ) : null}
            </View>

            {product ? (
              <View style={styles.pills}>
                <Pill icon="layers" label={`⌀ ${rangeLabel(product)}`} strong />
                {!partial && product.grade ? <Pill label={product.grade} /> : null}
                {!partial && product.coreType ? <Pill label={product.coreType} /> : null}
              </View>
            ) : null}

            {compact ? (
              <ActionButton label="Request quote" icon="arrowRight" onPress={requestQuote} disabled={!product} />
            ) : null}

            {!product || partial ? (
              <DetailSkeleton />
            ) : (
              <Animated.View entering={FadeInDown.duration(motion.enter)} style={styles.sections}>
                {product.description ? <Description text={product.description} /> : null}
                <Facts product={product} width={contentWidth} />
                <TechnicalChart product={product} />
                {product.features?.length ? (
                  <Collapsible title="Features" icon="check" meta={`${product.features.length} points`}>
                    {product.features.map((feature) => (
                      <Note key={feature.title} title={feature.title} body={feature.body} />
                    ))}
                  </Collapsible>
                ) : null}
                {product.applications?.length ? (
                  <Collapsible title="Applications" icon="target" meta={`${product.applications.length} uses`}>
                    {product.applications.map((item) => (
                      <Note key={item.title} title={item.title} body={item.body} />
                    ))}
                  </Collapsible>
                ) : null}
                {product.datasheets.length ? (
                  <Collapsible title="Datasheets" icon="document" meta={`${product.datasheets.length} files`}>
                    {product.datasheets.map((sheet) => (
                      <ActionButton
                        key={sheet.id}
                        label={sheet.title}
                        variant="secondary"
                        icon="arrowRight"
                        onPress={() => void Linking.openURL(sheet.fileUrl)}
                      />
                    ))}
                  </Collapsible>
                ) : null}
              </Animated.View>
            )}
          </View>
        </View>
      </Animated.ScrollView>

      <CollapsingTopBar scrollY={scrollY} fadeAt={heroHeight - insets.top - TOP_BAR_HEIGHT} title={title} onBack={goBack} />

      {compact ? null : (
        <View style={[styles.footerWrap, { bottom: tabBarInset - spacing.xs, paddingLeft: insets.left, paddingRight: insets.right }]}>
          <View style={[styles.footer, { width: contentWidth + spacing.sm * 2 }]}>
            <View style={styles.footerCopy}>
              <Text style={styles.footerLabel}>Price on enquiry</Text>
              <Text style={styles.footerValue} numberOfLines={1}>
                {product ? `⌀ ${rangeLabel(product)}` : " "}
              </Text>
            </View>
            <ActionButton
              label="Request quote"
              icon="arrowRight"
              onPress={requestQuote}
              disabled={!product}
              style={styles.footerButton}
            />
          </View>
        </View>
      )}
    </View>
  );
}

const Gallery = memo(function Gallery({
  images,
  width,
  height,
}: {
  images: Product["images"];
  width: number;
  height: number;
}) {
  const x = useSharedValue(0);
  const onScroll = useAnimatedScrollHandler((event) => {
    x.value = event.contentOffset.x;
  });
  const pages = images.length ? images : [];

  if (pages.length <= 1) {
    return <CatalogueImage images={images} width={width} priority="high" style={{ width, height }} />;
  }

  return (
    <View style={{ width, height }}>
      <Animated.ScrollView
        horizontal
        pagingEnabled
        onScroll={onScroll}
        scrollEventThrottle={16}
        showsHorizontalScrollIndicator={false}
        accessibilityLabel={`Product photos, ${pages.length} images`}
      >
        {pages.map((image, index) => {
          const photo = isPhoto(image);
          return (
            <View key={image.id} style={[{ width, height }, !photo && styles.drawingPage]}>
              <CatalogueImage
                images={[image]}
                width={width}
                priority={index === 0 ? "high" : "low"}
                contentFit={photo ? "cover" : "contain"}
                style={photo ? { width, height } : [styles.drawing, { width: width * 0.78, height: height * 0.62 }]}
              />
            </View>
          );
        })}
      </Animated.ScrollView>
      <View pointerEvents="none" style={styles.dotsRow}>
        <View style={styles.dots}>
          {pages.map((image, index) => (
            <Dot key={image.id} index={index} x={x} width={width} />
          ))}
        </View>
      </View>
    </View>
  );
});

function Dot({ index, x, width }: { index: number; x: SharedValue<number>; width: number }) {
  const style = useAnimatedStyle(() => {
    const distance = Math.abs(x.value / width - index);
    return {
      width: interpolate(distance, [0, 1], [20, 7], Extrapolation.CLAMP),
      opacity: interpolate(distance, [0, 1], [1, 0.5], Extrapolation.CLAMP),
    };
  });
  return <Animated.View style={[styles.dot, style]} />;
}

function Pill({ label, icon, strong }: { label: string; icon?: "layers"; strong?: boolean }) {
  return (
    <View style={[styles.pill, strong && styles.pillStrong]}>
      {icon ? <Icon name={icon} size={13} color={strong ? palette.white : palette.inkSoft} /> : null}
      <Text style={[styles.pillText, strong && styles.pillTextStrong]} numberOfLines={1}>
        {label}
      </Text>
    </View>
  );
}

function Facts({ product, width }: { product: Product; width: number }) {
  const facts = [
    ["Construction", product.constructionCode || product.construction],
    ["Diameter range", rangeLabel(product)],
    ["Grades", product.grade],
    ["Core types", product.coreType],
    ["Finish", product.finish],
    ["Lay", product.layDirection],
  ].filter((fact): fact is [string, string] => Boolean(fact[1]));
  const columns = width >= 520 ? 3 : 2;
  const gap = spacing.sm;
  const cell = Math.floor((width - gap * (columns - 1)) / columns);

  return (
    <View style={[styles.facts, { gap }]}>
      {facts.map(([label, value]) => (
        <View key={label} style={[styles.fact, { width: cell }]}>
          <Text style={styles.factLabel} numberOfLines={1}>
            {label}
          </Text>
          <Text style={styles.factValue} numberOfLines={3}>
            {value}
          </Text>
        </View>
      ))}
    </View>
  );
}

function TechnicalChart({ product }: { product: Product }) {
  const [grade, setGrade] = useState("All");
  const rows = product.specRows ?? [];
  const grades = useMemo(() => {
    const values = product.specColumns?.flatMap((column) => (column.grade ? [column.grade] : [])) ?? [];
    return ["All", ...new Set(values)];
  }, [product]);
  const columns = useMemo(() => {
    const all = (product.specColumns ?? []).filter((column) => column.role !== "diameter");
    return grade === "All" ? all : all.filter((column) => !column.grade || column.grade === grade);
  }, [product, grade]);

  if (!rows.length || !columns.length) return null;

  return (
    <Collapsible
      title="Technical chart"
      icon="chart"
      meta={`${rows.length} diameters · ${columns.length} values each`}
      initiallyOpen
    >
      {grades.length > 2 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.gradeRow}>
          {grades.map((item) => {
            const active = grade === item;
            return (
              <PressableScale
                key={item}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                hapticFeedback={false}
                onPress={() => {
                  haptic.select();
                  setGrade(item);
                }}
                style={[styles.grade, active && styles.gradeActive]}
              >
                <Text style={[styles.gradeLabel, active && styles.gradeLabelActive]}>
                  {item === "All" ? "All grades" : item}
                </Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      ) : null}
      <View style={styles.table}>
        <View style={styles.frozenCol}>
          <Text style={[styles.cell, styles.head, styles.frozen]}>⌀ mm</Text>
          {rows.map((row, index) => (
            <Text key={row.diameterMm} style={[styles.cell, styles.frozen, styles.frozenValue, index % 2 === 1 && styles.alt]}>
              {row.diameterMm}
            </Text>
          ))}
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View>
            <View style={styles.tableRow}>
              {columns.map((column) => (
                <Text key={column.key} style={[styles.cell, styles.head, styles.metric]} numberOfLines={3}>
                  {column.label}
                  {column.unit ? `\n${column.unit}` : ""}
                </Text>
              ))}
            </View>
            {rows.map((row, index) => (
              <View key={row.diameterMm} style={styles.tableRow}>
                {columns.map((column) => (
                  <Text key={column.key} style={[styles.cell, styles.metric, index % 2 === 1 && styles.alt]}>
                    {row.values[column.key] ?? "—"}
                  </Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      </View>
      <Text style={styles.hint}>Swipe the table sideways for more values.</Text>
      {product.specNote ? <Text style={styles.note}>{product.specNote}</Text> : null}
    </Collapsible>
  );
}

const DESCRIPTION_LINES = 4;

function Description({ text }: { text: string }) {
  const [expanded, setExpanded] = useState(false);
  const [paragraphs, lead] = useMemo(() => {
    const parts = text.split(/\n\s*\n/).map((part) => part.trim()).filter(Boolean);
    return parts.length > 1 && parts[0].length < 90 ? [parts.slice(1).join("\n\n"), parts[0]] : [text, null];
  }, [text]);
  const long = paragraphs.length > 220;

  return (
    <View style={styles.description}>
      {lead ? <Text style={styles.lead}>{lead}</Text> : null}
      <Text style={styles.body} numberOfLines={expanded || !long ? undefined : DESCRIPTION_LINES}>
        {paragraphs}
      </Text>
      {long ? (
        <PressableScale
          accessibilityRole="button"
          hapticFeedback={false}
          onPress={() => setExpanded((value) => !value)}
          hitSlop={8}
          style={styles.readMore}
        >
          <Text style={styles.readMoreText}>{expanded ? "Show less" : "Read more"}</Text>
        </PressableScale>
      ) : null}
    </View>
  );
}

function Note({ title, body }: { title: string; body: string | null }) {
  return (
    <View style={styles.noteRow}>
      <View style={styles.noteDot} />
      <View style={styles.noteCopy}>
        <Text style={styles.noteTitle}>{title}</Text>
        {body ? <Text style={styles.noteBody}>{body}</Text> : null}
      </View>
    </View>
  );
}

function DetailSkeleton() {
  return (
    <View style={styles.sections}>
      <Skeleton style={styles.skelLine} />
      <Skeleton style={[styles.skelLine, { width: "70%" }]} />
      <Skeleton style={styles.skelBlock} />
      <Skeleton style={styles.skelCard} />
      <Skeleton style={styles.skelCard} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: palette.paper },
  center: { alignItems: "center", justifyContent: "center", gap: spacing.sm, padding: spacing.xl },
  errorTitle: { ...type.heading, color: palette.ink, textAlign: "center" },
  errorCopy: { ...type.body, color: palette.steel500, textAlign: "center" },

  hero: { overflow: "hidden", backgroundColor: palette.graphite850 },
  drawingPage: { alignItems: "center", justifyContent: "center", backgroundColor: palette.surface },
  drawing: { backgroundColor: palette.surface },
  dotsRow: { position: "absolute", left: 0, right: 0, bottom: spacing.xl + spacing.xs, alignItems: "center" },
  dots: {
    flexDirection: "row",
    gap: 6,
    paddingHorizontal: spacing.xs + 2,
    paddingVertical: 5,
    borderRadius: radius.pill,
    backgroundColor: "rgba(11,12,14,0.45)",
  },
  dot: { height: 7, borderRadius: radius.pill, backgroundColor: palette.white },

  sheet: {
    marginTop: -spacing.lg,
    paddingTop: spacing.lg,
    alignItems: "center",
    backgroundColor: palette.paper,
    borderTopLeftRadius: radius.xl,
    borderTopRightRadius: radius.xl,
  },
  column: { gap: spacing.md },
  titleBlock: { gap: spacing.xxs },
  overline: { ...type.overline, color: palette.orange600 },
  name: { ...type.display, color: palette.ink },
  code: { ...type.body, color: palette.steel500, fontVariant: ["tabular-nums"] },
  pills: { flexDirection: "row", flexWrap: "wrap", gap: spacing.xs },
  pill: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.xxs,
    maxWidth: "100%",
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xxs + 1,
    borderRadius: radius.pill,
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
  },
  pillStrong: { backgroundColor: palette.graphite850, borderColor: palette.graphite850 },
  pillText: { ...type.label, color: palette.inkSoft, flexShrink: 1 },
  pillTextStrong: { color: palette.white, fontWeight: "800" },

  sections: { gap: spacing.md },
  body: { ...type.body, color: palette.inkSoft },
  description: { gap: spacing.xs },
  lead: { ...type.subheading, color: palette.ink },
  readMore: { alignSelf: "flex-start" },
  readMoreText: { ...type.label, color: palette.orange600, fontWeight: "800" },
  facts: { flexDirection: "row", flexWrap: "wrap" },
  fact: {
    padding: spacing.sm + 2,
    gap: spacing.xxs,
    borderRadius: radius.md,
    backgroundColor: palette.surface,
    ...shadow.sm,
  },
  factLabel: { ...type.caption, color: palette.steel500 },
  factValue: { ...type.label, color: palette.ink, fontWeight: "700" },

  gradeRow: { gap: spacing.xs },
  grade: {
    minHeight: 36,
    justifyContent: "center",
    paddingHorizontal: spacing.sm + 2,
    borderRadius: radius.pill,
    backgroundColor: palette.paper,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
  },
  gradeActive: { backgroundColor: palette.graphite850, borderColor: palette.graphite850 },
  gradeLabel: { ...type.label, color: palette.ink, fontWeight: "700" },
  gradeLabelActive: { color: palette.white },
  table: {
    flexDirection: "row",
    borderRadius: radius.md,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
  },
  frozenCol: { borderRightWidth: StyleSheet.hairlineWidth, borderRightColor: palette.steel200 },
  tableRow: { flexDirection: "row" },
  cell: {
    ...type.label,
    fontWeight: "500",
    minHeight: 40,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.sm,
    color: palette.ink,
    fontVariant: ["tabular-nums"],
    backgroundColor: palette.surface,
  },
  head: { ...type.caption, fontWeight: "800", color: palette.white, backgroundColor: palette.graphite850, minHeight: 56 },
  frozen: { width: 66 },
  frozenValue: { fontWeight: "800" },
  metric: { width: 104 },
  alt: { backgroundColor: palette.paper },
  hint: { ...type.caption, color: palette.steel400 },
  note: { ...type.caption, color: palette.steel500 },
  noteRow: { flexDirection: "row", gap: spacing.sm },
  noteDot: { width: 6, height: 6, borderRadius: 3, marginTop: 8, backgroundColor: palette.orange500 },
  noteCopy: { flex: 1, gap: 2 },
  noteTitle: { ...type.label, color: palette.ink, fontWeight: "700" },
  noteBody: { ...type.body, fontSize: 14, lineHeight: 20, color: palette.steel500 },

  footerWrap: { position: "absolute", left: 0, right: 0, alignItems: "center" },
  footer: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    padding: spacing.xs,
    paddingLeft: spacing.md,
    borderRadius: radius.lg,
    backgroundColor: palette.surface,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: palette.steel200,
    ...shadow.lg,
  },
  footerCopy: { flex: 1, minWidth: 0 },
  footerLabel: { ...type.caption, color: palette.steel500 },
  footerValue: { ...type.label, fontWeight: "800", color: palette.ink },
  footerButton: { minHeight: 46, paddingHorizontal: spacing.md },

  skelLine: { height: 16, width: "100%", borderRadius: radius.xs },
  skelBlock: { height: 132, width: "100%", borderRadius: radius.md },
  skelCard: { height: 60, width: "100%", borderRadius: radius.lg },
});
