export interface ArrowData {
  Dx: number;
  Dy: number;
  X: number;
  Y: number;
  Indices: number[];
  BendCount: number;
  ColorIdx: number;
}

export interface LevelData {
  XSize: number;
  YSize: number;
  Arrows: ArrowData[];
  Colors?: { r: number; g: number; b: number; a: number }[];
}

export interface LevelManifestEntry {
  id: number;
  file: string;
  xSize: number;
  ySize: number;
  arrowCount: number;
  difficulty: LevelDifficulty;
}

export type LevelDifficulty = "Normal" | "Hard" | "Super Hard" | "Nightmare";

export interface ProgressionManifest {
  levels: LevelManifestEntry[];
}

export interface SaveData {
  currentLevel: number;
  completedLevels: number[];
}

export interface ArrowModel {
  id: number;
  dx: number;
  dy: number;
  headX: number;
  headY: number;
  indices: number[];
  colorIdx: number;
  removed: boolean;
}

export interface SlideResult {
  success: boolean;
  steps: number;
  blockedBy: number | null;
}

export interface Point {
  x: number;
  y: number;
}

export type GamePhase = "idle" | "animating" | "won" | "lost";
