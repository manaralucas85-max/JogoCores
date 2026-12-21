import { STAGE_HEIGHT, STAGE_WIDTH } from './GameConfig';

export interface CameraState {
  x: number;
  y: number;
  zoom: number;
}

export class CameraController {
  private stageW = STAGE_WIDTH;
  private stageH = STAGE_HEIGHT;
  private deckY = 500;
  private current: CameraState = { x: STAGE_WIDTH / 2, y: STAGE_HEIGHT / 2, zoom: 1 };
  private target: CameraState = { x: STAGE_WIDTH / 2, y: STAGE_HEIGHT / 2, zoom: 1 };
  private shakeTime = 0;
  private shakeMagnitude = 0;

  public setStageSize(w: number, h: number, deckY = h / 2): void {
    this.stageW = w;
    this.stageH = h;
    this.deckY = deckY;
    this.resetImmediate();
  }

  public focusOverview(): void {
    this.target = { x: this.stageW / 2, y: this.stageH / 2, zoom: 1.0 };
  }

  public focusDeck(): void {
    this.target = { x: this.stageW / 2, y: this.deckY, zoom: this.stageW === this.stageH ? 1.06 : 1.12 };
  }

  public focusPoint(x: number, y: number, zoom = 1.08): void {
    this.target = { x, y, zoom };
  }

  public triggerShake(magnitude = 6, duration = 0.22): void {
    this.shakeMagnitude = magnitude;
    this.shakeTime = duration;
  }

  public update(dt: number): void {
    const smooth = 1 - Math.exp(-dt * 4.5);
    this.current.x += (this.target.x - this.current.x) * smooth;
    this.current.y += (this.target.y - this.current.y) * smooth;
    this.current.zoom += (this.target.zoom - this.current.zoom) * smooth;

    if (this.shakeTime > 0) {
      this.shakeTime = Math.max(0, this.shakeTime - dt);
    }
  }

  public apply(ctx: CanvasRenderingContext2D): void {
    let sx = 0;
    let sy = 0;
    if (this.shakeTime > 0) {
      const power = this.shakeMagnitude * (this.shakeTime * 3.5);
      sx = (Math.random() * 2 - 1) * Math.min(power, this.shakeMagnitude);
      sy = (Math.random() * 2 - 1) * Math.min(power, this.shakeMagnitude);
    }

    ctx.translate(this.stageW / 2 + sx, this.stageH / 2 + sy);
    ctx.scale(this.current.zoom, this.current.zoom);
    ctx.translate(-this.current.x, -this.current.y);
  }

  public resetImmediate(): void {
    this.current = { x: this.stageW / 2, y: this.stageH / 2, zoom: 1 };
    this.target = { x: this.stageW / 2, y: this.stageH / 2, zoom: 1 };
    this.shakeTime = 0;
  }
}
