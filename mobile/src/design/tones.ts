import { palette } from "../theme";

export type Tone = "orange" | "blue" | "green" | "amber" | "neutral";

export const toneColors: Record<Tone, { fg: string; bg: string; accent: readonly [string, string] }> = {
  orange: { fg: palette.orange600, bg: palette.orange100, accent: [palette.orange400, palette.orange600] },
  blue: { fg: palette.blue500, bg: palette.blue100, accent: ["#7FA6C9", palette.blue500] },
  green: { fg: palette.success600, bg: palette.success100, accent: ["#4ADE80", palette.success600] },
  amber: { fg: palette.warning600, bg: palette.warning100, accent: ["#FBBF24", palette.warning600] },
  neutral: { fg: palette.inkSoft, bg: palette.steel100, accent: [palette.steel300, palette.steel500] },
};
