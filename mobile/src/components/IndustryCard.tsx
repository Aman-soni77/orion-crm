import React from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from "react-native-svg";
import { industrial as palette } from "../theme";

type IndustryStyle = {
  gradient: [string, string];
  accent: string;
  accentSoft: string;
  glyph: string;
  icon: IndustryIconName;
};

type IndustryIconName = "gear" | "hook" | "elevator" | "marine" | "truck" | "pickaxe" | "rope";

const INDUSTRY_STYLES: Record<string, IndustryStyle> = {
  crane: {
    gradient: ["#3A2E22", "#191512"],
    accent: "#E8792F",
    accentSoft: "#F2A868",
    glyph: "#E8792F",
    icon: "hook",
  },
  mining: {
    gradient: ["#3A2420", "#1A1210"],
    accent: "#D08A6A",
    accentSoft: "#E6B59E",
    glyph: "#D08A6A",
    icon: "pickaxe",
  },
  elevator: {
    gradient: ["#1E3A3A", "#0F1C1C"],
    accent: "#6FC9C0",
    accentSoft: "#9BDED6",
    glyph: "#6FC9C0",
    icon: "elevator",
  },
  "fishing-and-shipping": {
    gradient: ["#1C2E42", "#0E1620"],
    accent: "#6FA8C9",
    accentSoft: "#A8CBE0",
    glyph: "#6FA8C9",
    icon: "marine",
  },
  haulage: {
    gradient: ["#3A2A1C", "#1A130D"],
    accent: "#D99A52",
    accentSoft: "#E8BD8E",
    glyph: "#D99A52",
    icon: "truck",
  },
  "general-engineering": {
    gradient: ["#3B4048", "#1C1F24"],
    accent: "#E8A876",
    accentSoft: "#F4F1EC",
    glyph: "#F4F1EC",
    icon: "gear",
  },
};

const FALLBACK_STYLE: IndustryStyle = {
  gradient: [palette.hero, palette.heroDeep],
  accent: palette.orange,
  accentSoft: palette.orangeSoft,
  glyph: palette.orange,
  icon: "rope",
};

function industryKey(slug: string): string {
  return slug.replace(/-ropes$/, "");
}

export function industryStyle(slug: string): IndustryStyle {
  return INDUSTRY_STYLES[slug] ?? INDUSTRY_STYLES[industryKey(slug)] ?? FALLBACK_STYLE;
}

function tint(hex: string, alpha: number): string {
  const value = hex.replace("#", "");
  const r = parseInt(value.slice(0, 2), 16);
  const g = parseInt(value.slice(2, 4), 16);
  const b = parseInt(value.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function IndustryCard({
  id,
  slug,
  title,
  count,
  width,
  onPress,
}: {
  id: string;
  slug: string;
  title: string;
  count: number;
  width: number;
  onPress: () => void;
}) {
  const style = industryStyle(slug);
  const gradientId = `industry-${id}`;

  return (
    <Pressable style={[styles.card, { width }]} onPress={onPress}>
      <Svg style={StyleSheet.absoluteFill} width="100%" height="100%">
        <Defs>
          <LinearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <Stop offset="0" stopColor={style.gradient[0]} />
            <Stop offset="1" stopColor={style.gradient[1]} />
          </LinearGradient>
        </Defs>
        <Rect x="0" y="0" width="100%" height="100%" rx="18" fill={`url(#${gradientId})`} />
      </Svg>
      <View pointerEvents="none" style={styles.glyph}>
        <IndustryIcon name={style.icon} color={style.glyph} size={150} />
      </View>
      <View style={[styles.badge, { backgroundColor: tint(style.accent, 0.2) }]}>
        <IndustryIcon name={style.icon} color={style.accentSoft} size={22} />
      </View>
      <View style={styles.copy}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.count}>{count} products</Text>
      </View>
    </Pressable>
  );
}

function IndustryIcon({ name, color, size }: { name: IndustryIconName; color: string; size: number }) {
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
    height: 290,
    borderRadius: 18,
    padding: 16,
    overflow: "hidden",
    justifyContent: "space-between",
  },
  glyph: {
    position: "absolute",
    top: -18,
    right: -28,
    opacity: 0.28,
  },
  badge: {
    width: 42,
    height: 42,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
  },
  copy: {
    gap: 4,
  },
  title: { color: palette.white, fontWeight: "800", fontSize: 16 },
  count: { color: palette.muted, fontSize: 12 },
});
