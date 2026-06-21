import { idxToXY, xyToIdx } from "./constants";
import type { ArrowData, ArrowModel, LevelData, Point, SlideResult } from "./types";

export class ArrowGrid {
  readonly xSize: number;
  readonly ySize: number;
  readonly arrows: ArrowModel[];
  private occupancy: (number | null)[][];

  constructor(level: LevelData) {
    this.xSize = level.XSize;
    this.ySize = level.YSize;
    this.arrows = level.Arrows.map((a, id) => arrowFromData(a, id));
    this.occupancy = this.buildOccupancy();
  }

  static fromLevel(level: LevelData): ArrowGrid {
    return new ArrowGrid(level);
  }

  clone(): ArrowGrid {
    const level = {
      XSize: this.xSize,
      YSize: this.ySize,
      Arrows: this.arrows.map((a) => ({
        Dx: a.dx,
        Dy: a.dy,
        X: a.headX,
        Y: a.headY,
        Indices: [...a.indices],
        BendCount: 0,
        ColorIdx: a.colorIdx,
      })),
    };
    const copy = new ArrowGrid(level);
    for (let i = 0; i < this.arrows.length; i++) {
      copy.arrows[i].removed = this.arrows[i].removed;
      copy.arrows[i].headX = this.arrows[i].headX;
      copy.arrows[i].headY = this.arrows[i].headY;
      copy.arrows[i].indices = [...this.arrows[i].indices];
    }
    copy.rebuildOccupancy();
    return copy;
  }

  get activeArrows(): ArrowModel[] {
    return this.arrows.filter((a) => !a.removed);
  }

  get isComplete(): boolean {
    return this.activeArrows.length === 0;
  }

  contains(x: number, y: number): boolean {
    return x >= 0 && x < this.xSize && y >= 0 && y < this.ySize;
  }

  getArrowAt(x: number, y: number): ArrowModel | null {
    if (!this.contains(x, y)) return null;
    const id = this.occupancy[y][x];
    if (id === null) return null;
    const arrow = this.arrows[id];
    return arrow.removed ? null : arrow;
  }

  getArrowAtIdx(idx: number): ArrowModel | null {
    const { x, y } = idxToXY(idx, this.xSize);
    return this.getArrowAt(x, y);
  }

  getArrowCells(arrow: ArrowModel): Point[] {
    return arrow.indices.map((idx) => idxToXY(idx, this.xSize));
  }

  isArrowFullyOffBoard(arrow: ArrowModel): boolean {
    return arrow.indices.every((idx) => {
      const { x, y } = idxToXY(idx, this.xSize);
      return !this.contains(x, y);
    });
  }

  simulateSlide(arrowId: number): SlideResult {
    const grid = this.clone();
    const arrow = grid.arrows[arrowId];
    if (!arrow || arrow.removed) {
      return { success: false, steps: 0, blockedBy: null };
    }

    let steps = 0;
    const maxSteps = (grid.xSize + grid.ySize) * arrow.indices.length + 10;

    while (steps < maxSteps) {
      if (grid.isArrowFullyOffBoard(arrow)) {
        return { success: true, steps, blockedBy: null };
      }

      if (!grid.canMoveOneStep(arrow)) {
        return { success: false, steps, blockedBy: grid.blockingArrowId(arrow) };
      }

      grid.moveOneStep(arrow);
      steps++;
    }

    return { success: false, steps, blockedBy: null };
  }

  applySlide(arrowId: number): SlideResult {
    const result = this.simulateSlide(arrowId);
    if (!result.success) return result;

    const arrow = this.arrows[arrowId];
    for (let i = 0; i < result.steps; i++) {
      this.moveOneStep(arrow);
    }
    if (this.isArrowFullyOffBoard(arrow)) {
      arrow.removed = true;
    }
    this.rebuildOccupancy();
    return result;
  }

  canMoveOneStep(arrow: ArrowModel): boolean {
    const tailIdx = arrow.indices[arrow.indices.length - 1];
    const newHeadX = arrow.headX + arrow.dx;
    const newHeadY = arrow.headY + arrow.dy;

    if (!this.contains(newHeadX, newHeadY)) {
      return true;
    }

    const newHeadIdx = xyToIdx(newHeadX, newHeadY, this.xSize);
    if (newHeadIdx === tailIdx) {
      return true;
    }

    const occupant = this.getArrowAt(newHeadX, newHeadY);
    if (occupant === null) return true;
    if (occupant.id === arrow.id) return false;
    return false;
  }

  blockingArrowId(arrow: ArrowModel): number | null {
    const newHeadX = arrow.headX + arrow.dx;
    const newHeadY = arrow.headY + arrow.dy;
    if (!this.contains(newHeadX, newHeadY)) return null;
    const tailIdx = arrow.indices[arrow.indices.length - 1];
    const newHeadIdx = xyToIdx(newHeadX, newHeadY, this.xSize);
    if (newHeadIdx === tailIdx) return null;
    const occupant = this.getArrowAt(newHeadX, newHeadY);
    if (occupant && occupant.id !== arrow.id) return occupant.id;
    return null;
  }

  moveOneStep(arrow: ArrowModel): void {
    const newHeadX = arrow.headX + arrow.dx;
    const newHeadY = arrow.headY + arrow.dy;
    const newHeadIdx = xyToIdx(newHeadX, newHeadY, this.xSize);

    const newIndices = [newHeadIdx];
    for (let i = 0; i < arrow.indices.length - 1; i++) {
      newIndices.push(arrow.indices[i]);
    }

    arrow.headX = newHeadX;
    arrow.headY = newHeadY;
    arrow.indices = newIndices;
    this.rebuildOccupancy();
  }

  findMovableArrow(): ArrowModel | null {
    for (const arrow of this.activeArrows) {
      if (this.simulateSlide(arrow.id).success) {
        return arrow;
      }
    }
    return null;
  }

  private buildOccupancy(): (number | null)[][] {
    const occ: (number | null)[][] = Array.from({ length: this.ySize }, () =>
      Array(this.xSize).fill(null)
    );
    for (const arrow of this.arrows) {
      if (arrow.removed) continue;
      for (const idx of arrow.indices) {
        const { x, y } = idxToXY(idx, this.xSize);
        if (this.contains(x, y)) {
          occ[y][x] = arrow.id;
        }
      }
    }
    return occ;
  }

  private rebuildOccupancy(): void {
    this.occupancy = this.buildOccupancy();
  }
}

function arrowFromData(data: ArrowData, id: number): ArrowModel {
  return {
    id,
    dx: data.Dx,
    dy: data.Dy,
    headX: data.X,
    headY: data.Y,
    indices: [...data.Indices],
    colorIdx: data.ColorIdx ?? 0,
    removed: false,
  };
}

export function pickArrowAt(grid: ArrowGrid, x: number, y: number): ArrowModel | null {
  return grid.getArrowAt(x, y);
}
