import React, { useEffect, useMemo } from "react";
import { StyleProp, ViewStyle } from "react-native";
import Svg, { Defs, LinearGradient, Path, Stop } from "react-native-svg";
import Animated, { Easing, useAnimatedProps, useSharedValue, withDelay, withTiming } from "react-native-reanimated";
import { palette } from "../theme";

const AnimatedPath = Animated.createAnimatedComponent(Path);

const VIEW_W = 420;
const VIEW_H = 160;
const STRANDS = 3;
const LAY_LENGTH = 74;
const AMPLITUDE = 9;

type Strand = { d: string; length: number };

/** A laid wire rope: strands twisted around a gently sagging centre line. */
function buildStrands(): Strand[] {
  const strands: Strand[] = [];
  for (let s = 0; s < STRANDS; s += 1) {
    const phase = (s * 2 * Math.PI) / STRANDS;
    let d = "";
    let length = 0;
    let px = 0;
    let py = 0;
    for (let x = -20; x <= VIEW_W + 20; x += 4) {
      const centre = 112 - 46 * Math.sin((x / VIEW_W) * Math.PI * 0.9) + x * 0.06;
      const y = centre + AMPLITUDE * Math.sin((x / LAY_LENGTH) * 2 * Math.PI + phase);
      if (d) {
        d += ` L${x.toFixed(1)} ${y.toFixed(1)}`;
        length += Math.hypot(x - px, y - py);
      } else {
        d = `M${x.toFixed(1)} ${y.toFixed(1)}`;
      }
      px = x;
      py = y;
    }
    strands.push({ d, length });
  }
  return strands;
}

function StrandPath({
  strand,
  index,
  stroke,
  width,
  opacity,
}: {
  strand: Strand;
  index: number;
  stroke: string;
  width: number;
  opacity: number;
}) {
  const progress = useSharedValue(0);

  useEffect(() => {
    progress.value = withDelay(
      180 + index * 140,
      withTiming(1, { duration: 1500, easing: Easing.out(Easing.cubic) }),
    );
  }, [index, progress]);

  const animatedProps = useAnimatedProps(() => ({
    strokeDashoffset: strand.length * (1 - progress.value),
  }));

  return (
    <AnimatedPath
      d={strand.d}
      stroke={stroke}
      strokeWidth={width}
      strokeLinecap="round"
      fill="none"
      opacity={opacity}
      strokeDasharray={`${strand.length} ${strand.length}`}
      animatedProps={animatedProps}
    />
  );
}

export function CableMotif({ style }: { style?: StyleProp<ViewStyle> }) {
  const strands = useMemo(() => buildStrands(), []);

  return (
    <Svg
      style={style}
      viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
      preserveAspectRatio="xMidYMid slice"
      pointerEvents="none"
    >
      <Defs>
        <LinearGradient id="strandWarm" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={palette.orange500} stopOpacity="0" />
          <Stop offset="0.45" stopColor={palette.orange500} stopOpacity="0.9" />
          <Stop offset="1" stopColor={palette.orange400} stopOpacity="0.2" />
        </LinearGradient>
        <LinearGradient id="strandCool" x1="0" y1="0" x2="1" y2="0">
          <Stop offset="0" stopColor={palette.steel300} stopOpacity="0" />
          <Stop offset="0.5" stopColor={palette.steel300} stopOpacity="0.55" />
          <Stop offset="1" stopColor={palette.steel300} stopOpacity="0.1" />
        </LinearGradient>
      </Defs>
      {strands.map((strand, index) => (
        <StrandPath
          key={index}
          strand={strand}
          index={index}
          stroke={index === 0 ? "url(#strandWarm)" : "url(#strandCool)"}
          width={index === 0 ? 3.2 : 2.4}
          opacity={index === 0 ? 0.85 : 0.45}
        />
      ))}
    </Svg>
  );
}
