import type { LevelData, LevelManifestEntry, ProgressionManifest } from "./types";
import { difficultyFromCells } from "./constants";

const ONBOARDING = ["OG_Level0_1.json", "OG_Level4.json", "OG_Level6.json"];

export async function loadProgression(): Promise<ProgressionManifest> {
  const res = await fetch("./levels/manifest.json");
  if (!res.ok) {
    throw new Error(`Failed to load level manifest: ${res.status}`);
  }
  return res.json() as Promise<ProgressionManifest>;
}

export async function loadLevelData(file: string): Promise<LevelData> {
  const res = await fetch(`./levels/${encodeURIComponent(file)}`);
  if (!res.ok) {
    throw new Error(`Failed to load level ${file}: ${res.status}`);
  }
  return res.json() as Promise<LevelData>;
}

export function getLevelEntry(
  progression: ProgressionManifest,
  index: number
): LevelManifestEntry | null {
  if (index < 0 || index >= progression.levels.length) return null;
  return progression.levels[index];
}

export { ONBOARDING };

export function buildManifestEntry(
  id: number,
  file: string,
  level: LevelData
): LevelManifestEntry {
  const cellCount = level.XSize * level.YSize;
  return {
    id,
    file,
    xSize: level.XSize,
    ySize: level.YSize,
    arrowCount: level.Arrows.length,
    difficulty: difficultyFromCells(cellCount),
  };
}
