import { ArrowGrid } from "./ArrowGrid";
import { MAX_LIVES } from "./constants";
import { getLevelEntry, loadLevelData, loadProgression } from "./LevelLoader";
import { loadSave, markLevelComplete, resetSave, setCurrentLevel } from "./SaveManager";
import type {
  GamePhase,
  LevelData,
  LevelManifestEntry,
  ProgressionManifest,
  SaveData,
} from "./types";

export interface GameCallbacks {
  onStateChange: () => void;
  onWin: () => void;
  onLose: () => void;
  onBlocked: (arrowId: number) => void;
  onSlideStart: (arrowId: number, steps: number) => void;
  onSlideStep: () => void;
}

export class Game {
  progression: ProgressionManifest | null = null;
  levelIndex = 0;
  levelEntry: LevelManifestEntry | null = null;
  levelData: LevelData | null = null;
  grid: ArrowGrid | null = null;
  lives = MAX_LIVES;
  phase: GamePhase = "idle";
  save: SaveData = loadSave();
  hintArrowId: number | null = null;
  blockedArrowId: number | null = null;
  mistakenArrowIds = new Set<number>();

  constructor(private callbacks: GameCallbacks) {}

  async init(): Promise<void> {
    this.progression = await loadProgression();
    this.levelIndex = this.save.currentLevel;
    await this.loadCurrentLevel();
  }

  async loadCurrentLevel(): Promise<void> {
    if (!this.progression) return;
    const entry = getLevelEntry(this.progression, this.levelIndex);
    if (!entry) {
      this.levelIndex = 0;
      this.levelEntry = getLevelEntry(this.progression, 0);
    } else {
      this.levelEntry = entry;
    }
    if (!this.levelEntry) throw new Error("No levels in manifest");

    this.levelData = await loadLevelData(this.levelEntry.file);
    this.grid = ArrowGrid.fromLevel(this.levelData);
    this.lives = MAX_LIVES;
    this.phase = "idle";
    this.hintArrowId = null;
    this.blockedArrowId = null;
    this.mistakenArrowIds = new Set();
    this.callbacks.onStateChange();
  }

  get totalLevels(): number {
    return this.progression?.levels.length ?? 0;
  }

  setPhase(phase: GamePhase): void {
    this.phase = phase;
    this.callbacks.onStateChange();
  }

  setPreview(_arrowId: number | null): void {
    // reserved for future press-and-hold guideline
  }

  async tapCell(x: number, y: number): Promise<void> {
    if (this.phase !== "idle" || !this.grid) return;

    const arrow = this.grid.getArrowAt(x, y);
    if (!arrow) return;

    const result = this.grid.simulateSlide(arrow.id);
    if (result.success) {
      this.phase = "animating";
      this.hintArrowId = null;
      this.callbacks.onSlideStart(arrow.id, result.steps);
    } else {
      this.blockedArrowId = arrow.id;
      this.mistakenArrowIds.add(arrow.id);
      this.lives--;
      this.callbacks.onBlocked(arrow.id);
      this.callbacks.onStateChange();

      if (this.lives <= 0) {
        this.phase = "lost";
        this.callbacks.onLose();
      } else {
        setTimeout(() => {
          this.blockedArrowId = null;
          this.callbacks.onStateChange();
        }, 350);
      }
    }
  }

  commitSlide(arrowId: number): void {
    if (!this.grid) return;
    this.grid.applySlide(arrowId);
    this.callbacks.onSlideStep();

    if (this.grid.isComplete) {
      this.phase = "won";
      this.save = markLevelComplete(this.save, this.levelIndex);
      this.callbacks.onWin();
    } else {
      this.phase = "idle";
    }
    this.callbacks.onStateChange();
  }

  showHint(): void {
    if (this.phase !== "idle" || !this.grid) return;
    const movable = this.grid.findMovableArrow();
    this.hintArrowId = movable?.id ?? null;
    this.callbacks.onStateChange();
  }

  async restartLevel(): Promise<void> {
    await this.loadCurrentLevel();
  }

  async nextLevel(): Promise<void> {
    if (!this.progression) return;
    if (this.levelIndex + 1 >= this.progression.levels.length) {
      this.levelIndex = 0;
    } else {
      this.levelIndex++;
    }
    this.save = setCurrentLevel(this.save, this.levelIndex);
    await this.loadCurrentLevel();
  }

  async jumpToLevel(index: number): Promise<void> {
    if (!this.progression) return;
    this.levelIndex = Math.max(0, Math.min(index, this.progression.levels.length - 1));
    this.save = setCurrentLevel(this.save, this.levelIndex);
    await this.loadCurrentLevel();
  }

  resetProgress(): SaveData {
    this.save = resetSave();
    this.levelIndex = 0;
    return this.save;
  }
}
