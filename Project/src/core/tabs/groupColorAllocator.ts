export type TabGroupColor =
  | "red"
  | "blue"
  | "green"
  | "amber"
  | "purple"
  | "cyan"
  | "magenta"
  | "lime"
  | "orange"
  | "indigo";

export interface GroupColorSpec {
  id: TabGroupColor;
  label: string;
  /** 浅色主题强调色（用于胶囊圆点、底线、文字对比） */
  light: string;
  /** 暗色主题强调色 */
  dark: string;
  /** 用于感知距离与色相角计算的基准色（高饱和代表色） */
  referenceHex: string;
  /** 是否进入首发高反差候选集 */
  primaryStarter?: boolean;
}

/**
 * 10 色高区分度语义色板：
 * 严格排除同色系浅/深相近色（如不会同时出现红与浅红/粉红）。
 */
export const TAB_GROUP_COLORS: GroupColorSpec[] = [
  { id: "red", label: "鲜红", light: "#dc2626", dark: "#f87171", referenceHex: "#e11d48", primaryStarter: true },
  { id: "blue", label: "钴蓝", light: "#2563eb", dark: "#60a5fa", referenceHex: "#2563eb", primaryStarter: true },
  { id: "green", label: "翠绿", light: "#16a34a", dark: "#4ade80", referenceHex: "#16a34a", primaryStarter: true },
  { id: "amber", label: "琥珀", light: "#d97706", dark: "#fbbf24", referenceHex: "#eab308", primaryStarter: true },
  { id: "purple", label: "紫罗兰", light: "#9333ea", dark: "#c084fc", referenceHex: "#9333ea", primaryStarter: true },
  { id: "cyan", label: "青蓝", light: "#0891b2", dark: "#22d3ee", referenceHex: "#06b6d4", primaryStarter: true },
  { id: "magenta", label: "品红", light: "#db2777", dark: "#f472b6", referenceHex: "#ec4899" },
  { id: "lime", label: "酸橙", light: "#65a30d", dark: "#a3e635", referenceHex: "#84cc16" },
  { id: "orange", label: "亮橙", light: "#ea580c", dark: "#fb923c", referenceHex: "#f97316" },
  { id: "indigo", label: "靛蓝", light: "#4f46e5", dark: "#818cf8", referenceHex: "#4f46e5" },
];

const COLOR_MAP: Record<TabGroupColor, GroupColorSpec> = TAB_GROUP_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<TabGroupColor, GroupColorSpec>
);

export function isValidTabGroupColor(value: unknown): value is TabGroupColor {
  return typeof value === "string" && value in COLOR_MAP;
}

export function getGroupColorSpec(color: TabGroupColor): GroupColorSpec {
  return COLOR_MAP[color] ?? COLOR_MAP.blue;
}

export function getGroupColorHex(
  color: TabGroupColor,
  appearance: "light" | "dark"
): string {
  const spec = getGroupColorSpec(color);
  return appearance === "dark" ? spec.dark : spec.light;
}

interface OklabColor {
  L: number;
  a: number;
  b: number;
  hueDeg: number;
}

function srgbChannelToLinear(c: number): number {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToOklab(hex: string): OklabColor {
  const clean = hex.replace("#", "");
  const r = srgbChannelToLinear(parseInt(clean.slice(0, 2), 16) / 255);
  const g = srgbChannelToLinear(parseInt(clean.slice(2, 4), 16) / 255);
  const b = srgbChannelToLinear(parseInt(clean.slice(4, 6), 16) / 255);

  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);

  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const bVal = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;

  let hueDeg = (Math.atan2(bVal, a) * 180) / Math.PI;
  if (hueDeg < 0) hueDeg += 360;

  return { L, a, b: bVal, hueDeg };
}

const OKLAB_CACHE: Record<TabGroupColor, OklabColor> = TAB_GROUP_COLORS.reduce(
  (acc, item) => {
    acc[item.id] = hexToOklab(item.referenceHex);
    return acc;
  },
  {} as Record<TabGroupColor, OklabColor>
);

function hueAngularDistance(deg1: number, deg2: number): number {
  const diff = Math.abs(deg1 - deg2) % 360;
  return diff > 180 ? 360 - diff : diff;
}

/**
 * 计算两个分组色标的综合感知差异度：
 * - OKLab 欧氏距离衡量亮度与色度综合差异；
 * - 色相角距离小于 35° 时施加严格惩罚，防止红与橙红/品红等相近色连续随机出现。
 */
export function perceptualColorDistance(
  c1: TabGroupColor,
  c2: TabGroupColor
): number {
  if (c1 === c2) return 0;
  const o1 = OKLAB_CACHE[c1];
  const o2 = OKLAB_CACHE[c2];

  const dL = o1.L - o2.L;
  const da = o1.a - o2.a;
  const db = o1.b - o2.b;
  const okDist = Math.sqrt(dL * dL + da * da + db * db);

  const hueDist = hueAngularDistance(o1.hueDeg, o2.hueDeg);
  const huePenalty = hueDist < 35 ? 0.35 : hueDist < 55 ? 0.75 : 1.0;

  // 结合 OKLab 距离与归一化色相角距离
  return (okDist + (hueDist / 180) * 0.25) * huePenalty;
}

/**
 * 基于 Max-Min 感知色差的高区分度随机选色器：
 * 1. 无已有分组时，从高反差首发集合随机抽取；
 * 2. 存在未使用颜色时，对每个未使用色计算与所有已有色的最小感知色差 d_min，
 *    取 d_min >= 0.85 * max(d_min) 的高分候选池并随机抽取一个；
 * 3. 所有 10 色均已使用后，优先从使用频次最低且相对相邻颜色色差最大的候选中随机抽取。
 */
export function pickDistinctRandomGroupColor(
  existingColors: TabGroupColor[],
  options?: {
    excludeCurrent?: TabGroupColor;
    adjacentColors?: TabGroupColor[];
    rng?: () => number;
  }
): TabGroupColor {
  const rng = options?.rng ?? Math.random;
  const allIds = TAB_GROUP_COLORS.map((c) => c.id);

  const referenceColors: TabGroupColor[] = [...existingColors];
  if (options?.excludeCurrent && !referenceColors.includes(options.excludeCurrent)) {
    referenceColors.push(options.excludeCurrent);
  }

  if (referenceColors.length === 0) {
    const starters = TAB_GROUP_COLORS.filter((c) => c.primaryStarter).map((c) => c.id);
    const pool = starters.length > 0 ? starters : allIds;
    return pool[Math.floor(rng() * pool.length)];
  }

  const usedSet = new Set(referenceColors);
  const unused = allIds.filter((c) => !usedSet.has(c));

  let candidatePool: TabGroupColor[];
  let distanceTargets: TabGroupColor[];

  if (unused.length > 0) {
    candidatePool = unused;
    distanceTargets = referenceColors;
  } else {
    // 超过 10 个分组：挑使用频次最少的颜色，且排除当前色（如手动随机换色）
    const freq = new Map<TabGroupColor, number>();
    for (const c of allIds) freq.set(c, 0);
    for (const c of existingColors) freq.set(c, (freq.get(c) ?? 0) + 1);

    const allowed = allIds.filter((c) => c !== options?.excludeCurrent);
    const minFreq = Math.min(...allowed.map((c) => freq.get(c) ?? 0));
    candidatePool = allowed.filter((c) => (freq.get(c) ?? 0) === minFreq);
    distanceTargets =
      options?.adjacentColors && options.adjacentColors.length > 0
        ? options.adjacentColors
        : referenceColors;
  }

  const scored = candidatePool.map((candidate) => {
    const minDist = Math.min(
      ...distanceTargets.map((target) => perceptualColorDistance(candidate, target))
    );
    return { color: candidate, minDist };
  });

  const maxMinDist = Math.max(...scored.map((s) => s.minDist));
  const threshold = maxMinDist * 0.85;
  const topCandidates = scored.filter((s) => s.minDist >= threshold);
  const finalPool = topCandidates.length > 0 ? topCandidates : scored;

  return finalPool[Math.floor(rng() * finalPool.length)].color;
}
