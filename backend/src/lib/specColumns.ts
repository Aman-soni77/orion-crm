export interface SpecColumn {
  key: string;
  label: string;
  unit: string | null;
  role: "diameter" | "mass" | "breakingForce";
  grade?: string;
  core?: string;
}

const CORE_PREFIX: Record<string, string> = {
  fc: "FC",
  cwr: "CWR",
};

export function buildSpecColumns(
  sample: Record<string, unknown>,
  options: { massUnit: string | null; forceUnit: string | null },
): SpecColumn[] {
  const columns: SpecColumn[] = [
    { key: "dia", label: "Nominal rope diameter", unit: "mm", role: "diameter" },
  ];

  for (const key of Object.keys(sample)) {
    if (key === "dia") continue;
    if (key === "mass" || key === "massFc" || key === "massCwr") {
      const label = key === "massFc" ? "FC mass" : key === "massCwr" ? "CWR mass" : "Approximate mass";
      columns.push({ key, label, unit: options.massUnit, role: "mass" });
      continue;
    }
    const prefixed = key.match(/^(fc|cwr)(\d{3,4})$/i);
    if (prefixed) {
      const core = CORE_PREFIX[prefixed[1].toLowerCase()];
      const grade = prefixed[2];
      columns.push({
        key,
        label: `${grade} ${core}`,
        unit: options.forceUnit,
        role: "breakingForce",
        grade,
        core,
      });
      continue;
    }
    const force = key.match(/^bf(\d{3,4})$/i);
    if (force) {
      columns.push({
        key,
        label: force[1],
        unit: options.forceUnit,
        role: "breakingForce",
        grade: force[1],
      });
    }
  }

  return columns;
}

export function gradesFromColumns(columns: SpecColumn[]): string[] {
  return [...new Set(columns.flatMap((column) => (column.grade ? [column.grade] : [])))];
}

export function coresFromColumns(columns: SpecColumn[]): string[] {
  return [...new Set(columns.flatMap((column) => (column.core ? [column.core] : [])))];
}

export function breakingForceKey(columns: SpecColumn[], grade: string, core?: string | null): string | null {
  const match = columns.find(
    (column) =>
      column.role === "breakingForce" &&
      column.grade === grade &&
      (column.core ?? null) === (core ?? null),
  );
  return match?.key ?? null;
}
