import { Game } from "./game/Game";
import { MAX_LIVES } from "./game/constants";
import {
  BoardRenderer,
  decayShake,
  interpolateSlideSteps,
  type RenderState,
} from "./render/BoardRenderer";

function $(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing element #${id}`);
  return el;
}

function showOverlay(id: string): void {
  $(id).classList.remove("overlay-hidden");
}

function hideOverlay(id: string): void {
  $(id).classList.add("overlay-hidden");
}

function hideAllOverlays(): void {
  document.querySelectorAll(".overlay").forEach((el) => el.classList.add("overlay-hidden"));
}

const HEART_SVG = `<svg viewBox="0 0 24 24" class="heart" aria-hidden="true"><path fill="currentColor" d="M12 21.35l-1.45-1.32C5.4 15.36 2 12.28 2 8.5 2 5.42 4.42 3 7.5 3c1.74 0 3.41.81 4.5 2.09C13.09 3.81 14.76 3 16.5 3 19.58 3 22 5.42 22 8.5c0 3.78-3.4 6.86-8.55 11.54L12 21.35z"/></svg>`;

class App {
  private screenMenu = $("screen-menu");
  private screenGame = $("screen-game");
  private canvas = document.getElementById("game-canvas") as HTMLCanvasElement;
  private gameArea = document.querySelector(".game-area") as HTMLElement;
  private renderer = new BoardRenderer(this.canvas);
  private game!: Game;
  private menuLevelIndex = 0;

  private renderState: RenderState = {
    hintArrowId: null,
    blockedArrowId: null,
    mistakenArrowIds: new Set(),
    slideProgress: 0,
    slideFrom: new Map(),
    slideTo: new Map(),
    shake: 0,
    hintPulse: 0,
  };

  private animatingArrowId: number | null = null;
  private slideDuration = 0;
  private slideStartTime = 0;
  private slideFromCells: import("./game/types").Point[] = [];
  private slideToCells: import("./game/types").Point[] = [];

  async start(): Promise<void> {
    this.game = new Game({
      onStateChange: () => this.syncUI(),
      onWin: () => showOverlay("overlay-win"),
      onLose: () => showOverlay("overlay-fail"),
      onBlocked: (arrowId) => {
        this.renderState.blockedArrowId = arrowId;
        this.renderState.shake = 1;
      },
      onSlideStart: (arrowId, steps) => {
        if (!this.game.grid) return;
        this.animatingArrowId = arrowId;
        this.slideDuration = Math.min(900, Math.max(200, steps * 42));
        this.slideStartTime = performance.now();
        this.renderState.slideProgress = 0;

        const { from, to } = interpolateSlideSteps(this.game.grid, arrowId, steps);
        this.slideFromCells = from;
        this.slideToCells = to;
        this.renderState.slideFrom.set(arrowId, from);
        this.renderState.slideTo.set(arrowId, to);
      },
      onSlideStep: () => {},
    });

    this.bindUI();
    window.addEventListener("resize", () => this.resize());

    try {
      await this.game.init();
    } catch (err) {
      console.error(err);
      alert(
        "Failed to load levels. Run: npm run setup-levels\n\n" + (err as Error).message
      );
      return;
    }

    this.menuLevelIndex = this.game.levelIndex;
    this.syncMenuUI();
    this.showMenu();
    this.loop();
  }

  private showMenu(): void {
    this.screenMenu.classList.remove("screen-hidden");
    this.screenGame.classList.add("screen-hidden");
    hideAllOverlays();
  }

  private showGame(): void {
    this.screenMenu.classList.add("screen-hidden");
    this.screenGame.classList.remove("screen-hidden");
    hideAllOverlays();
    this.resize();
    this.syncUI();
  }

  private async startPlay(): Promise<void> {
    await this.game.jumpToLevel(this.menuLevelIndex);
    this.showGame();
  }

  private bindUI(): void {
    $("btn-play").addEventListener("click", () => void this.startPlay());

    $("btn-level-next").addEventListener("click", () => {
      this.menuLevelIndex = Math.min(
        this.menuLevelIndex + 1,
        this.game.totalLevels - 1
      );
      this.syncMenuUI();
    });

    $("menu-level-label").addEventListener("click", () => {
      this.menuLevelIndex = this.game.levelIndex;
      this.syncMenuUI();
      this.buildLevelSelect();
      showOverlay("overlay-level-select");
    });

    $("btn-back").addEventListener("click", () => showOverlay("overlay-pause"));
    $("btn-resume").addEventListener("click", () => hideOverlay("overlay-pause"));
    $("btn-home").addEventListener("click", () => {
      hideAllOverlays();
      this.menuLevelIndex = this.game.levelIndex;
      this.syncMenuUI();
      this.showMenu();
    });
    $("btn-fail-home").addEventListener("click", () => {
      hideAllOverlays();
      this.menuLevelIndex = this.game.levelIndex;
      this.syncMenuUI();
      this.showMenu();
    });

    $("btn-hint").addEventListener("click", () => {
      this.game.showHint();
      hideOverlay("overlay-pause");
    });
    $("btn-restart").addEventListener("click", () => {
      hideOverlay("overlay-pause");
      showOverlay("overlay-restart");
    });
    $("btn-restart-cancel").addEventListener("click", () => hideOverlay("overlay-restart"));
    $("btn-restart-confirm").addEventListener("click", async () => {
      hideOverlay("overlay-restart");
      await this.game.restartLevel();
    });

    $("btn-next").addEventListener("click", async () => {
      hideOverlay("overlay-win");
      await this.game.nextLevel();
      this.menuLevelIndex = this.game.levelIndex;
      this.syncMenuUI();
    });
    $("btn-retry").addEventListener("click", async () => {
      hideOverlay("overlay-fail");
      await this.game.restartLevel();
    });

    $("btn-level-select").addEventListener("click", () => {
      hideOverlay("overlay-pause");
      this.buildLevelSelect();
      showOverlay("overlay-level-select");
    });
    $("btn-close-level-select").addEventListener("click", () =>
      hideOverlay("overlay-level-select")
    );

    this.canvas.addEventListener("pointerdown", (e) => this.onPointer(e));
  }

  private buildLevelSelect(): void {
    const grid = $("level-grid");
    grid.innerHTML = "";
    const total = this.game.totalLevels;
    const completed = new Set(this.game.save.completedLevels);
    const pageSize = 80;
    const start = Math.floor(this.menuLevelIndex / pageSize) * pageSize;

    for (let i = start; i < Math.min(start + pageSize, total); i++) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "level-cell";
      if (completed.has(i)) btn.classList.add("completed");
      if (i === this.game.levelIndex) btn.classList.add("current");
      btn.textContent = String(i + 1);
      btn.addEventListener("click", async () => {
        hideOverlay("overlay-level-select");
        this.menuLevelIndex = i;
        this.syncMenuUI();
        await this.game.jumpToLevel(i);
        this.showGame();
      });
      grid.appendChild(btn);
    }
  }

  private onPointer(e: PointerEvent): void {
    if (this.game.phase !== "idle" || !this.game.grid) return;

    const rect = this.canvas.getBoundingClientRect();
    const sx = e.clientX - rect.left;
    const sy = e.clientY - rect.top;
    const viewW = this.renderer.getViewWidth();
    const viewH = this.renderer.getViewHeight();
    const layout = this.renderer.computeLayout(this.game.grid, viewW, viewH);
    const cell = this.renderer.screenToGrid(layout, sx, sy);

    if (!cell || !this.game.grid.contains(cell.x, cell.y)) return;
    void this.game.tapCell(cell.x, cell.y);
  }

  private syncMenuUI(): void {
    $("menu-level-label").textContent = `Level ${this.menuLevelIndex + 1}`;
  }

  private syncUI(): void {
    $("level-label").textContent = `Level ${this.game.levelIndex + 1}`;

    const heartsEl = $("hearts");
    heartsEl.innerHTML = "";
    for (let i = 0; i < MAX_LIVES; i++) {
      const wrap = document.createElement("span");
      wrap.innerHTML = HEART_SVG;
      const svg = wrap.firstElementChild as HTMLElement;
      if (i >= this.game.lives) svg.classList.add("empty");
      heartsEl.appendChild(svg);
    }

    this.renderState.hintArrowId = this.game.hintArrowId;
    this.renderState.mistakenArrowIds = this.game.mistakenArrowIds;
    if (this.game.phase !== "animating") {
      this.renderState.blockedArrowId = this.game.blockedArrowId;
    }
  }

  private resize(): void {
    if (this.screenGame.classList.contains("screen-hidden")) return;
    const rect = this.gameArea.getBoundingClientRect();
    this.renderer.resize(rect.width, rect.height);
  }

  private loop = (): void => {
    requestAnimationFrame(this.loop);
    this.renderState.hintPulse = 0.5 + 0.5 * Math.sin(performance.now() / 350);
    this.updateAnimation();
    if (!this.screenGame.classList.contains("screen-hidden")) {
      this.draw();
    }
  };

  private updateAnimation(): void {
    if (this.animatingArrowId === null) {
      this.renderState.shake = decayShake(this.renderState.shake, 1 / 60);
      return;
    }

    const elapsed = performance.now() - this.slideStartTime;
    this.renderState.slideProgress = Math.min(1, elapsed / this.slideDuration);

    if (this.renderState.slideProgress >= 1) {
      const id = this.animatingArrowId;
      this.animatingArrowId = null;
      this.renderState.slideProgress = 0;
      this.renderState.slideFrom.clear();
      this.renderState.slideTo.clear();
      this.game.commitSlide(id);
    }

    this.renderState.shake = decayShake(this.renderState.shake, 1 / 60);
  }

  private draw(): void {
    if (!this.game.grid) return;
    const viewW = this.renderer.getViewWidth();
    const viewH = this.renderer.getViewHeight();
    const layout = this.renderer.computeLayout(this.game.grid, viewW, viewH);

    if (this.animatingArrowId !== null) {
      this.renderState.slideFrom.set(this.animatingArrowId, this.slideFromCells);
      this.renderState.slideTo.set(this.animatingArrowId, this.slideToCells);
    }

    this.renderer.draw(this.game.grid, layout, this.renderState);
  }
}

void new App().start();
