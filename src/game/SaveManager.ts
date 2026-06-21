import type { SaveData } from "./types";

const STORAGE_KEY = "arrows-puzzle-save-v1";

const DEFAULT_SAVE: SaveData = {
  currentLevel: 0,
  completedLevels: [],
};

export function loadSave(): SaveData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { ...DEFAULT_SAVE };
    const parsed = JSON.parse(raw) as SaveData;
    return {
      currentLevel: parsed.currentLevel ?? 0,
      completedLevels: Array.isArray(parsed.completedLevels)
        ? parsed.completedLevels
        : [],
    };
  } catch {
    return { ...DEFAULT_SAVE };
  }
}

export function writeSave(data: SaveData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
}

export function markLevelComplete(save: SaveData, levelIndex: number): SaveData {
  const completed = new Set(save.completedLevels);
  completed.add(levelIndex);
  const next = {
    currentLevel: levelIndex + 1,
    completedLevels: [...completed].sort((a, b) => a - b),
  };
  writeSave(next);
  return next;
}

export function setCurrentLevel(save: SaveData, levelIndex: number): SaveData {
  const next = { ...save, currentLevel: levelIndex };
  writeSave(next);
  return next;
}

export function resetSave(): SaveData {
  writeSave(DEFAULT_SAVE);
  return { ...DEFAULT_SAVE };
}
