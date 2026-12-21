import React, { useEffect, useState } from "react";
import { Platform, StyleProp, Text, TextInput, TextStyle } from "react-native";
import Animated, { Easing, useAnimatedProps, useSharedValue, withTiming } from "react-native-reanimated";
import { motion } from "../theme";

export type NumberFormat = "integer" | "inrCompact" | "percent";

function group(value: number): string {
  "worklet";
  const digits = Math.round(Math.abs(value)).toString();
  let out = "";
  for (let i = 0; i < digits.length; i += 1) {
    if (i > 0 && (digits.length - i) % 3 === 0) out += ",";
    out += digits[i];
  }
  return value < 0 ? `-${out}` : out;
}

/** Indian compact notation: thousand (K), lakh (L), crore (Cr). */
export function formatNumber(value: number, format: NumberFormat): string {
  "worklet";
  if (format === "percent") return `${(Math.round(value * 10) / 10).toFixed(1)}%`;
  if (format === "integer") return group(value);
  const abs = Math.abs(value);
  if (abs >= 10000000) return `₹${(value / 10000000).toFixed(2)}Cr`;
  if (abs >= 100000) return `₹${(value / 100000).toFixed(2)}L`;
  if (abs >= 1000) return `₹${(value / 1000).toFixed(1)}K`;
  return `₹${Math.round(value)}`;
}

const AnimatedTextInput = Animated.createAnimatedComponent(TextInput);

/**
 * Counts up from zero on the UI thread. A read-only TextInput is used on native because its `text`
 * prop can be updated from a worklet without a React render per frame.
 */
export function AnimatedNumber({
  value,
  format = "integer",
  style,
  duration = motion.countUp,
}: {
  value: number;
  format?: NumberFormat;
  style?: StyleProp<TextStyle>;
  duration?: number;
}) {
  if (Platform.OS === "web") return <WebNumber value={value} format={format} style={style} duration={duration} />;
  return <NativeNumber value={value} format={format} style={style} duration={duration} />;
}

function NativeNumber({
  value,
  format,
  style,
  duration,
}: {
  value: number;
  format: NumberFormat;
  style?: StyleProp<TextStyle>;
  duration: number;
}) {
  const current = useSharedValue(0);

  useEffect(() => {
    current.value = withTiming(value, { duration, easing: Easing.out(Easing.cubic) });
  }, [current, duration, value]);

  const animatedProps = useAnimatedProps(() => {
    const text = formatNumber(current.value, format);
    return { text, defaultValue: text } as never;
  });

  return (
    <AnimatedTextInput
      editable={false}
      underlineColorAndroid="transparent"
      accessibilityLabel={formatNumber(value, format)}
      defaultValue={formatNumber(0, format)}
      animatedProps={animatedProps}
      style={[{ padding: 0, margin: 0 }, style]}
    />
  );
}

function WebNumber({
  value,
  format,
  style,
  duration,
}: {
  value: number;
  format: NumberFormat;
  style?: StyleProp<TextStyle>;
  duration: number;
}) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let frame = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      setDisplay(value * (1 - Math.pow(1 - t, 3)));
      if (t < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [duration, value]);

  return <Text style={style}>{formatNumber(display, format)}</Text>;
}
