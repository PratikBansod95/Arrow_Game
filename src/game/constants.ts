import type { LevelDifficulty } from "./types";

export const MAX_LIVES = 5;

export const THEME = {
  background: "#ffffff",
  arrow: "#1c1c1c",
  arrowBlocked: "#ff4d4d",
  arrowHint: "#5872eb",
  guideline: "rgba(88, 114, 235, 0.25)",
  accent: "#5872eb",
  accentDark: "#3d56c9",
  text: "#5872eb",
  textDark: "#2a2a2a",
  heart: "#ff4d4d",
  heartEmpty: "#d8d8d8",
  footerGradient: "#e8edff",
  shadow: "rgba(88, 114, 235, 0.12)",
} as const;

export const DIFFICULTY_COLORS: Record<LevelDifficulty, string> = {
  Normal: "#5872eb",
  Hard: "#ffd369",
  "Super Hard": "#ff8c42",
  Nightmare: "#ff4d4d",
};

export function idxToXY(idx: number, xSize: number): { x: number; y: number } {
  return { x: idx % xSize, y: Math.floor(idx / xSize) };
}

export function xyToIdx(x: number, y: number, xSize: number): number {
  return y * xSize + x;
}

export function difficultyFromCells(cellCount: number): LevelDifficulty {
  if (cellCount >= 1200) return "Nightmare";
  if (cellCount >= 800) return "Super Hard";
  if (cellCount >= 400) return "Hard";
  return "Normal";
}

export function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

export function easeOutCubic(t: number): number {
  return 1 - Math.pow(1 - t, 3);
}

export function lineThickness(cellSize: number, gridMax: number): number {
  const ratio =
    gridMax <= 8 ? 0.48 : gridMax <= 14 ? 0.4 : gridMax <= 22 ? 0.34 : gridMax <= 32 ? 0.28 : 0.22;
  return clamp(cellSize * ratio, 4, cellSize * 0.52);
}

export function headSize(lineWidth: number): number {
  return lineWidth * 1.15;
}
