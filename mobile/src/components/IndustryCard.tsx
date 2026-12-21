import React, { memo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { Image } from "expo-image";
import { LinearGradient } from "expo-linear-gradient";
import Svg, { Circle, Path, Rect } from "react-native-svg";
import { industryPhotoUrl } from "../api/media";
import { Icon } from "../design/Icon";
import { PressableScale } from "../design/PressableScale";
import { palette, radius, shadow, spacing, type } from "../theme";

type IndustryIconName = "gear" | "hook" | "elevator" | "marine" | "truck" | "pickaxe" | "rope";

const INDUSTRY_ICONS: Record<string, IndustryIconName> = {
  crane: "hook",
  mining: "pickaxe",
  elevator: "elevator",
  "fishing-and-shipping": "marine",
  haulage: "truck",
  "general-engineering": "gear",
};

export function industryIcon(slug: string): IndustryIconName {
  return INDUSTRY_ICONS[slug] ?? INDUSTRY_ICONS[slug.replace(/-ropes$/, "")] ?? "rope";
}

/** Shown under the photo while it loads and if it fails, so the card never flashes white. */
const SCRIM = ["rgba(11,12,14,0)", "rgba(11,12,14,0.35)", "rgba(11,12,14,0.92)"] as const;

export const IndustryCard = memo(function IndustryCard({
  slug,
  title,
  count,
  width,
  height,
  onPress,
  onPressIn,
}: {
  slug: string;
  title: string;
  count: number;
  width: number;
  height: number;
  onPress: () => void;
  onPressIn?: () => void;
}) {
  const photo = industryPhotoUrl(slug, width);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${count} products`}
      onPress={onPress}
      onPressIn={onPressIn}
      style={[styles.card, { width, height }]}
    >
      {photo ? (
        <Image
          source={{ uri: photo }}
          style={StyleSheet.absoluteFill}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={220}
          recyclingKey={photo}
        />
      ) : null}
      <LinearGradient colors={SCRIM} locations={[0.2, 0.5, 1]} style={StyleSheet.absoluteFill} />
      <View style={styles.badge}>
        <IndustryIcon name={industryIcon(slug)} color={palette.white} size={18} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title} numberOfLines={2}>
          {title}
        </Text>
        <View style={styles.meta}>
          <Text style={styles.count} numberOfLines={1}>
            {count} {count === 1 ? "product" : "products"}
          </Text>
          <View style={styles.arrow}>
            <Icon name="arrowRight" size={13} color={palette.white} strokeWidth={2.4} />
          </View>
        </View>
      </View>
    </PressableScale>
  );
});

export function IndustryIcon({ name, color, size }: { name: IndustryIconName; color: string; size: number }) {
  const stroke = 1.7;
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      {name === "gear" ? (
        <>
          <Circle cx={12} cy={12} r={3} stroke={color} strokeWidth={stroke} />
          <Path
            d="M10.2 3.4h3.6l.4 2.1 1.8.8 1.8-1.2 2.5 2.5-1.2 1.8.8 1.8 2.1.4v3.6l-2.1.4-.8 1.8 1.2 1.8-2.5 2.5-1.8-1.2-1.8.8-.4 2.1h-3.6l-.4-2.1-1.8-.8-1.8 1.2-2.5-2.5 1.2-1.8-.8-1.8-2.1-.4V10.2l2.1-.4.8-1.8-1.2-1.8 2.5-2.5 1.8 1.2 1.8-.8.4-2.1Z"
            stroke={color}
            strokeWidth={stroke}
            strokeLinejoin="round"
          />
        </>
      ) : null}
      {name === "hook" ? (
        <Path
          d="M12 3.2v6.4M8.4 5.4h7.2M12 9.6c0 2.2.2 3.4-1.4 4.8-1.8 1.6-1.6 4.4.6 5.2 2 .7 3.8-.6 3.8-2.5"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {name === "elevator" ? (
        <>
          <Rect x={6.6} y={3.2} width={10.8} height={17.6} rx={2.2} stroke={color} strokeWidth={stroke} />
          <Path d="m12 7.1-2.3 2.5h4.6L12 7.1Z" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
          <Path d="m12 16.9 2.3-2.5H9.7L12 16.9Z" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
        </>
      ) : null}
      {name === "marine" ? (
        <>
          <Path d="M3.6 15.8c2.4 2.2 5 3.3 8.4 3.3s6-1.1 8.4-3.3" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
          <Path d="M6.4 15.4c.6-3.8 2.6-6.8 5.6-8.6 3 1.8 5 4.8 5.6 8.6" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
          <Circle cx={12} cy={11.4} r={1.7} stroke={color} strokeWidth={stroke} />
          <Path d="M12 13.2v3.2M10.4 15.2h3.2" stroke={color} strokeWidth={stroke} strokeLinecap="round" />
        </>
      ) : null}
      {name === "truck" ? (
        <>
          <Path d="M3.2 15.2V8.6h9.4v6.6" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
          <Path d="M12.6 10.6h4.3l2.9 3.2v1.4h-7.2" stroke={color} strokeWidth={stroke} strokeLinejoin="round" />
          <Circle cx={7.1} cy={16.5} r={1.6} stroke={color} strokeWidth={stroke} />
          <Circle cx={16.6} cy={16.5} r={1.6} stroke={color} strokeWidth={stroke} />
        </>
      ) : null}
      {name === "pickaxe" ? (
        <Path
          d="M4.6 19.2 13.4 10M12.2 5.2c2.8.2 5.1 1.6 6.6 3.8-2.6.1-4.6 1.1-6 3.2-1-2.4-2.6-4.1-4.8-5.2 1.2-1.1 2.6-1.7 4.2-1.8Z"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ) : null}
      {name === "rope" ? (
        <>
          <Circle cx={12} cy={12} r={7.2} stroke={color} strokeWidth={stroke} />
          <Circle cx={12} cy={12} r={3.2} stroke={color} strokeWidth={stroke} />
        </>
      ) : null}
    </Svg>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: radius.lg,
    padding: spacing.md - 2,
    overflow: "hidden",
    justifyContent: "space-between",
    backgroundColor: palette.graphite800,
    ...shadow.md,
  },
  badge: {
    width: 36,
    height: 36,
    borderRadius: radius.sm,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(11,12,14,0.45)",
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: "rgba(255,255,255,0.25)",
  },
  copy: { gap: spacing.xxs },
  title: { ...type.subheading, color: palette.white },
  meta: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: spacing.xs },
  count: { ...type.caption, color: palette.steel300, flexShrink: 1 },
  arrow: {
    width: 24,
    height: 24,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: palette.orange500,
  },
});
