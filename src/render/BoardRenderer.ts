import { ArrowGrid } from "../game/ArrowGrid";
import {
  THEME,
  clamp,
  easeOutCubic,
  headSize,
  lineThickness,
} from "../game/constants";
import type { ArrowModel, Point } from "../game/types";

export interface BoardLayout {
  offsetX: number;
  offsetY: number;
  cellSize: number;
  width: number;
  height: number;
}

export interface RenderState {
  hintArrowId: number | null;
  blockedArrowId: number | null;
  mistakenArrowIds: Set<number>;
  slideProgress: number;
  slideFrom: Map<number, Point[]>;
  slideTo: Map<number, Point[]>;
  shake: number;
  hintPulse: number;
}

export class BoardRenderer {
  private ctx: CanvasRenderingContext2D;
  private dpr = 1;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas 2D not supported");
    this.ctx = ctx;
  }

  resize(containerWidth: number, containerHeight: number): void {
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(containerWidth * this.dpr);
    this.canvas.height = Math.floor(containerHeight * this.dpr);
    this.canvas.style.width = `${containerWidth}px`;
    this.canvas.style.height = `${containerHeight}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  getViewWidth(): number {
    return this.canvas.width / this.dpr;
  }

  getViewHeight(): number {
    return this.canvas.height / this.dpr;
  }

  computeLayout(grid: ArrowGrid, viewW: number, viewH: number): BoardLayout {
    const padding = 16;
    const maxCellW = (viewW - padding * 2) / grid.xSize;
    const maxCellH = (viewH - padding * 2) / grid.ySize;
    const cellSize = Math.floor(Math.min(maxCellW, maxCellH, 56));
    const width = cellSize * grid.xSize;
    const height = cellSize * grid.ySize;
    return {
      cellSize,
      width,
      height,
      offsetX: (viewW - width) / 2,
      offsetY: (viewH - height) / 2,
    };
  }

  cellCenter(layout: BoardLayout, x: number, y: number): Point {
    return {
      x: layout.offsetX + (x + 0.5) * layout.cellSize,
      y: layout.offsetY + (y + 0.5) * layout.cellSize,
    };
  }

  screenToGrid(layout: BoardLayout, sx: number, sy: number): Point | null {
    const x = Math.floor((sx - layout.offsetX) / layout.cellSize);
    const y = Math.floor((sy - layout.offsetY) / layout.cellSize);
    return { x, y };
  }

  draw(grid: ArrowGrid, layout: BoardLayout, state: RenderState): void {
    const { ctx } = this;
    const viewW = this.getViewWidth();
    const viewH = this.getViewHeight();
    const gridMax = Math.max(grid.xSize, grid.ySize);
    const thickness = lineThickness(layout.cellSize, gridMax);
    const hSize = headSize(thickness);

    ctx.clearRect(0, 0, viewW, viewH);
    ctx.fillStyle = THEME.background;
    ctx.fillRect(0, 0, viewW, viewH);

    const shakeX = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 6 : 0;
    const shakeY = state.shake > 0 ? (Math.random() - 0.5) * state.shake * 6 : 0;
    ctx.save();
    ctx.translate(shakeX, shakeY);

    for (const arrow of grid.activeArrows) {
      const cells = this.getArrowRenderCells(grid, arrow, state);
      const color = this.arrowColor(arrow, state);
      const isHint = state.hintArrowId === arrow.id;
      const lw = isHint ? thickness * 1.08 : thickness;

      if (isHint) {
        this.drawHintGlow(layout, cells, lw, state.hintPulse);
      }

      this.drawArrowPath(layout, cells, color, lw);
      this.drawArrowHead(layout, arrow, cells, color, hSize);
    }

    ctx.restore();
  }

  private getArrowRenderCells(
    grid: ArrowGrid,
    arrow: ArrowModel,
    state: RenderState
  ): Point[] {
    if (state.slideProgress > 0 && state.slideFrom.has(arrow.id)) {
      const from = state.slideFrom.get(arrow.id)!;
      const to = state.slideTo.get(arrow.id)!;
      const t = easeOutCubic(state.slideProgress);
      return from.map((p, i) => ({
        x: p.x + (to[i].x - p.x) * t,
        y: p.y + (to[i].y - p.y) * t,
      }));
    }
    return grid.getArrowCells(arrow);
  }

  private drawHintGlow(
    layout: BoardLayout,
    cells: Point[],
    thickness: number,
    pulse: number
  ): void {
    if (cells.length === 0) return;
    const points = cells.map((c) => this.cellCenter(layout, c.x, c.y));
    const { ctx } = this;
    ctx.strokeStyle = `rgba(88, 114, 235, ${0.15 + pulse * 0.2})`;
    ctx.lineWidth = thickness + 6 + pulse * 4;
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  }

  private drawArrowPath(
    layout: BoardLayout,
    cells: Point[],
    color: string,
    thickness: number
  ): void {
    if (cells.length === 0) return;
    const { ctx } = this;
    const points = cells.map((c) => this.cellCenter(layout, c.x, c.y));

    ctx.strokeStyle = color;
    ctx.lineWidth = thickness;
    ctx.lineCap = "butt";
    ctx.lineJoin = "round";
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();
  }

  private drawArrowHead(
    layout: BoardLayout,
    arrow: ArrowModel,
    cells: Point[],
    color: string,
    size: number
  ): void {
    if (cells.length === 0) return;
    const head = this.cellCenter(layout, cells[0].x, cells[0].y);
    const angle = Math.atan2(arrow.dy, arrow.dx);
    const { ctx } = this;

    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(head.x + Math.cos(angle) * size, head.y + Math.sin(angle) * size);
    ctx.lineTo(
      head.x + Math.cos(angle + 2.35) * size * 0.82,
      head.y + Math.sin(angle + 2.35) * size * 0.82
    );
    ctx.lineTo(
      head.x + Math.cos(angle - 2.35) * size * 0.82,
      head.y + Math.sin(angle - 2.35) * size * 0.82
    );
    ctx.closePath();
    ctx.fill();
  }

  private arrowColor(arrow: ArrowModel, state: RenderState): string {
    if (
      state.blockedArrowId === arrow.id ||
      state.mistakenArrowIds.has(arrow.id)
    ) {
      return THEME.arrowBlocked;
    }
    if (state.hintArrowId === arrow.id) return THEME.arrow;
    return THEME.arrow;
  }
}

export function interpolateSlideSteps(
  grid: ArrowGrid,
  arrowId: number,
  steps: number
): { from: Point[]; to: Point[] } {
  const arrow = grid.arrows[arrowId];
  const from = grid.getArrowCells(arrow);

  const sim = grid.clone();
  const simArrow = sim.arrows[arrowId];
  for (let i = 0; i < steps; i++) {
    sim.moveOneStep(simArrow);
  }
  const to = sim.getArrowCells(simArrow);

  while (to.length < from.length) {
    to.push(to[to.length - 1] ?? from[from.length - 1]);
  }
  while (from.length < to.length) {
    from.push(from[from.length - 1] ?? to[to.length - 1]);
  }

  return { from, to };
}

export function decayShake(current: number, dt: number): number {
  return clamp(current - dt * 3, 0, 1);
}
