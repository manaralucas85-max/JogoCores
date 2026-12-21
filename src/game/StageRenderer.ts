import { AvatarController } from './AvatarController';
import {
  COLORS,
  LAYOUT,
  SQUARE_HEIGHT,
  SQUARE_LAYOUT,
  SQUARE_WIDTH,
  STAGE_HEIGHT,
  STAGE_WIDTH,
  THEMES,
} from './GameConfig';
import { drawMiniStar, ParticleSystem } from './ParticleSystem';
import { ProgressManager } from './ProgressManager';
import {
  BoardSlot,
  Card,
  GamePhase,
  HistoryEntry,
  Player,
  StageFormat,
  ThemeDef,
  ThemeId,
} from './types';

export interface RenderState {
  phase: GamePhase;
  paused: boolean;
  time: number;
  phaseTime: number;
  round: number;
  remainingCards: number;
  totalCards: number;
  players: Player[];
  currentCard: Card | null;
  history: HistoryEntry[];
  winners: number[];
  isTie: boolean;
  lastMatchedPlayerIds: number[];
  themeId: ThemeId;
  shuffleAnim: number; // 0..1
  drawAnim: number; // 0..1 (flying up + Y-flip)
  cardFocusScale: number;
  missIndicator: number; // 0..1
  particles: ParticleSystem;
  isRecording: boolean;
  stageFormat: StageFormat;
}

export class StageRenderer {
  private woodPatternCache: Map<ThemeId, CanvasPattern | null> = new Map();

  private getWoodPattern(ctx: CanvasRenderingContext2D, theme: ThemeDef): CanvasPattern | null {
    if (this.woodPatternCache.has(theme.id)) {
      return this.woodPatternCache.get(theme.id) ?? null;
    }
    const off = document.createElement('canvas');
    off.width = 256;
    off.height = 64;
    const octx = off.getContext('2d');
    if (!octx) return null;

    octx.fillStyle = theme.woodMid;
    octx.fillRect(0, 0, 256, 64);

    // Gentle organic wood grain lines
    for (let y = 0; y < 64; y += 6) {
      octx.strokeStyle = y % 12 === 0 ? 'rgba(90, 45, 12, 0.08)' : 'rgba(255, 240, 210, 0.07)';
      octx.lineWidth = 2;
      octx.beginPath();
      octx.moveTo(0, y);
      for (let x = 0; x <= 256; x += 32) {
        const wave = Math.sin((x / 256) * Math.PI * 2 + y * 0.25) * 2.5;
        octx.lineTo(x, y + wave);
      }
      octx.stroke();
    }

    const pat = ctx.createPattern(off, 'repeat');
    this.woodPatternCache.set(theme.id, pat);
    return pat;
  }

  public render(ctx: CanvasRenderingContext2D, state: RenderState, applyCamera: (c: CanvasRenderingContext2D) => void): void {
    const theme = THEMES[state.themeId];
    const isSquare = state.stageFormat === 'instagram2p';
    const stageW = isSquare ? SQUARE_WIDTH : STAGE_WIDTH;
    const stageH = isSquare ? SQUARE_HEIGHT : STAGE_HEIGHT;

    // 1. Fixed Studio Background (outside camera transform so edges never reveal blank canvas)
    this.drawStudioBackdrop(ctx, theme, state.time, stageW, stageH);

    // 2. Camera-transformed Stage World
    ctx.save();
    applyCamera(ctx);

    if (isSquare) {
      this.drawSquareDuelWorld(ctx, theme, state);
    } else {
      this.drawBunting(ctx, theme, state.time);
      this.drawHeader(ctx, theme, state);

      const lookX = LAYOUT.deckCenter.x;
      const lookY = state.phase === 'REVEALING' || state.phase === 'CHECKING'
        ? LAYOUT.deckCenter.y - 35
        : LAYOUT.deckCenter.y;

      for (const player of state.players) {
        const isWinner = state.winners.includes(player.id);
        const isAlmost = ProgressManager.isAlmostWinning(player);
        this.drawPlayerBoard(ctx, theme, player, state, lookX, lookY, isWinner, isAlmost);
      }

      this.drawDeckArea(ctx, theme, state);
      this.drawHistoryDock(ctx, theme, state);
    }

    // World Particles & Floating Match Text
    if (state.phase !== 'VICTORY') {
      state.particles.render(ctx);
    }

    ctx.restore();

    // 3. Full-frame Overlays (Intro & Victory)
    if (state.phase === 'INTRO') {
      if (isSquare) {
        this.drawSquareIntroOverlay(ctx, theme, state);
      } else {
        this.drawIntroOverlay(ctx, theme, state);
      }
    } else if (state.phase === 'VICTORY') {
      if (isSquare) {
        this.drawSquareVictoryOverlay(ctx, theme, state);
      } else {
        this.drawVictoryOverlay(ctx, theme, state);
      }
    }

    // Subtle paused pill only when NOT recording
    if (state.paused && !state.isRecording && state.phase !== 'INTRO' && state.phase !== 'VICTORY') {
      this.drawPausedOverlay(ctx, stageW, stageH);
    }
  }

  private drawStudioBackdrop(ctx: CanvasRenderingContext2D, theme: ThemeDef, time: number, w = STAGE_WIDTH, h = STAGE_HEIGHT): void {
    const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
    bgGrad.addColorStop(0, theme.bgTop);
    bgGrad.addColorStop(0.58, theme.bgMid);
    bgGrad.addColorStop(1, theme.bgBottom);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Studio diagonal soft spotlights
    ctx.save();
    for (let i = 0; i < 3; i++) {
      const sway = Math.sin(time * 0.45 + i * 2.1) * (w * 0.048);
      const startX = (w * (0.18 + i * 0.32)) + sway;
      const beamGrad = ctx.createLinearGradient(startX, -40, startX + 80, h * 0.85);
      beamGrad.addColorStop(0, i === 1 ? theme.spotlightA : theme.spotlightB);
      beamGrad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = beamGrad;
      ctx.beginPath();
      ctx.moveTo(startX - 80, -40);
      ctx.lineTo(startX + 80, -40);
      ctx.lineTo(startX + 260, h);
      ctx.lineTo(startX - 180, h);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();

    // Subtle floating studio bokeh circles
    ctx.save();
    ctx.fillStyle = theme.bokehColor;
    for (let i = 0; i < 16; i++) {
      const bx = ((i * 197 + 80) % STAGE_WIDTH) + Math.sin(time * 0.4 + i) * 28;
      const by = ((i * 143 + 110) % (STAGE_HEIGHT - 160)) + Math.cos(time * 0.35 + i * 1.4) * 22;
      const br = 24 + (i % 4) * 18;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    // Warm subtle wood studio floor glow along the bottom
    const floorGrad = ctx.createLinearGradient(0, STAGE_HEIGHT - 190, 0, STAGE_HEIGHT);
    floorGrad.addColorStop(0, 'rgba(130, 74, 24, 0)');
    floorGrad.addColorStop(1, 'rgba(110, 58, 18, 0.24)');
    ctx.fillStyle = floorGrad;
    ctx.fillRect(0, STAGE_HEIGHT - 190, STAGE_WIDTH, 190);
  }

  private drawBunting(ctx: CanvasRenderingContext2D, theme: ThemeDef, time: number): void {
    const drawGarland = (startX: number, endX: number, sag: number, count: number) => {
      ctx.save();
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(startX, -8);
      ctx.quadraticCurveTo((startX + endX) / 2, sag, endX, 18);
      ctx.stroke();

      for (let i = 1; i < count; i++) {
        const t = i / count;
        const x = (1 - t) * (1 - t) * startX + 2 * (1 - t) * t * ((startX + endX) / 2) + t * t * endX;
        const y = (1 - t) * (1 - t) * -8 + 2 * (1 - t) * t * sag + t * t * 18;
        const flutter = Math.sin(time * 2.4 + i * 0.9) * 0.08;
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(flutter);
        ctx.fillStyle = theme.buntingColors[i % theme.buntingColors.length];
        ctx.beginPath();
        ctx.moveTo(-20, 0);
        ctx.lineTo(20, 0);
        ctx.lineTo(0, 42);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(0,0,0,0.12)';
        ctx.lineWidth = 2;
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
    };

    drawGarland(-20, 310, 92, 6);
    drawGarland(1940, 1610, 92, 6);
  }

  private drawHeader(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    const { x, y, w, h } = LAYOUT.header;

    // Drop shadow
    ctx.save();
    ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
    roundRect(ctx, x, y + 8, w, h, 34);
    ctx.fill();

    // Wooden outer rim
    const wood = this.getWoodPattern(ctx, theme);
    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, x, y, w, h, 34);
    ctx.fill();
    ctx.strokeStyle = theme.woodOuter;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Cream inner marquee plate
    ctx.fillStyle = theme.headerBg;
    roundRect(ctx, x + 10, y + 8, w - 20, h - 18, 26);
    ctx.fill();

    // Left: Round counter badge
    const leftX = x + 36;
    const midY = y + h / 2 - 2;
    ctx.fillStyle = theme.accent;
    roundRect(ctx, leftX, midY - 29, 210, 58, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRect(ctx, leftX + 6, midY - 24, 198, 22, 11);
    ctx.fill();
    ctx.font = '700 30px "Fredoka", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.strokeStyle = 'rgba(110, 50, 0, 0.55)';
    ctx.lineWidth = 5;
    ctx.strokeText(`RODADA ${String(state.round).padStart(2, '0')}`, leftX + 105, midY + 1);
    ctx.fillText(`RODADA ${String(state.round).padStart(2, '0')}`, leftX + 105, midY + 1);

    // Center: Game Show Title
    const titleX = STAGE_WIDTH / 2;
    ctx.font = '700 46px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#6A3708';
    ctx.strokeText('BATALHA DOS NÚMEROS E CORES', titleX, midY + 2);

    const tGrad = ctx.createLinearGradient(titleX, midY - 26, titleX, midY + 26);
    tGrad.addColorStop(0, '#FFE45C');
    tGrad.addColorStop(0.55, '#FF9E1B');
    tGrad.addColorStop(1, '#EF473A');
    ctx.fillStyle = tGrad;
    ctx.fillText('BATALHA DOS NÚMEROS E CORES', titleX, midY + 2);

    // Right: Remaining Deck Counter
    const rightX = x + w - 246;
    ctx.fillStyle = '#1E7CF2';
    roundRect(ctx, rightX, midY - 29, 210, 58, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRect(ctx, rightX + 6, midY - 24, 198, 22, 11);
    ctx.fill();
    ctx.font = '700 28px "Fredoka", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeStyle = 'rgba(7, 48, 110, 0.55)';
    ctx.strokeText(`${state.remainingCards}/${state.totalCards} CARTAS`, rightX + 105, midY + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${state.remainingCards}/${state.totalCards} CARTAS`, rightX + 105, midY + 1);

    ctx.restore();
  }

  private drawPlayerBoard(
    ctx: CanvasRenderingContext2D,
    theme: ThemeDef,
    player: Player,
    state: RenderState,
    lookX: number,
    lookY: number,
    isWinner: boolean,
    isAlmost: boolean
  ): void {
    const { x, y, w, h } = player.quadrant;
    const matchedGlow = player.lastRoundMatched && (state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT');

    ctx.save();

    // Gentle expansion pulse when winning or just matching
    const cx = x + w / 2;
    const cy = y + h / 2;
    let boardScale = 1;
    if (isWinner) {
      boardScale = 1.03 + Math.sin(state.time * 6) * 0.012;
    } else if (matchedGlow) {
      boardScale = 1.018;
    }
    ctx.translate(cx, cy);
    ctx.scale(boardScale, boardScale);
    ctx.translate(-cx, -cy);

    // Ambient highlight glow for match / near-win / winner
    if (isWinner || matchedGlow || isAlmost) {
      ctx.save();
      const glowColor = isWinner || matchedGlow ? '#FFD43B' : '#FFE87A';
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = isWinner ? 44 : 28;
      ctx.fillStyle = 'rgba(255, 224, 102, 0.35)';
      roundRect(ctx, x - 6, y - 6, w + 12, h + 12, 34);
      ctx.fill();
      ctx.restore();
    }

    // 2.5D Shadow & Outer Wooden Toy Frame
    ctx.fillStyle = 'rgba(15, 23, 42, 0.24)';
    roundRect(ctx, x, y + 11, w, h, 30);
    ctx.fill();

    const wood = this.getWoodPattern(ctx, theme);
    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, x, y, w, h, 30);
    ctx.fill();

    ctx.strokeStyle = isWinner ? '#FFD43B' : matchedGlow ? '#FFE066' : theme.woodOuter;
    ctx.lineWidth = isWinner || matchedGlow ? 7 : 5;
    ctx.stroke();

    // Top Player Accent Strip inside wood frame
    ctx.fillStyle = player.themeColor;
    roundRect(ctx, x + 10, y + 10, w - 20, 88, 22);
    ctx.fill();

    // Gloss highlight on top strip
    ctx.fillStyle = 'rgba(255, 255, 255, 0.22)';
    roundRect(ctx, x + 14, y + 14, w - 28, 30, 14);
    ctx.fill();

    // Cream recessed board bed for the 5 toy cards
    ctx.fillStyle = theme.boardBg;
    roundRect(ctx, x + 12, y + 108, w - 24, h - 120, 22);
    ctx.fill();
    ctx.strokeStyle = 'rgba(0,0,0,0.08)';
    ctx.lineWidth = 3;
    ctx.stroke();

    // Avatar Mascot (left side of player header)
    const avatarX = x + 66;
    const avatarY = y + 54;
    AvatarController.draw(ctx, {
      avatar: player.avatar,
      x: avatarX,
      y: avatarY,
      radius: 40,
      time: state.time,
      mood: player.mood,
      lookTargetX: lookX,
      lookTargetY: lookY,
      accentColor: player.themeColorDark,
    });

    // Player Name
    ctx.font = '700 34px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 6;
    ctx.strokeStyle = player.themeColorDark;
    ctx.strokeText(player.name, x + 122, y + 40);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(player.name, x + 122, y + 40);

    // Status text tag inline next to name (e.g. "ACERTOU!" or "QUASE LÁ!")
    let statusText = '';
    if (isWinner) statusText = 'CAMPEÃO!';
    else if (matchedGlow) statusText = 'ACERTOU!';
    else if (isAlmost) statusText = 'FALTA 1!';

    if (statusText) {
      ctx.font = '700 21px "Fredoka", sans-serif';
      const sw = ctx.measureText(statusText).width + 24;
      const sx = x + w - 28 - sw;
      const sy = y + 23;
      ctx.fillStyle = '#FFD43B';
      roundRect(ctx, sx, sy, sw, 32, 12);
      ctx.fill();
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#4A2B00';
      ctx.textAlign = 'center';
      ctx.fillText(statusText, sx + sw / 2, sy + 17);
    }

    // 5-Star Progress Bar + numeric counter (e.g. 3/5)
    const starStartX = x + 136;
    const starY = y + 76;
    for (let i = 0; i < 5; i++) {
      const filled = i < player.progress;
      ctx.save();
      ctx.translate(starStartX + i * 38, starY);
      const scale = filled ? 1 + (i === player.progress - 1 && matchedGlow ? Math.sin(state.time * 14) * 0.16 : 0) : 0.92;
      ctx.scale(scale, scale);
      drawMiniStar(ctx, 0, 0, 15, 7);
      if (filled) {
        ctx.fillStyle = '#FFD43B';
        ctx.fill();
        ctx.strokeStyle = '#8F5E00';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.font = '700 24px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = player.themeColorDark;
    ctx.lineWidth = 5;
    ctx.strokeText(`${player.progress}/5`, starStartX + 196, starY + 1);
    ctx.fillText(`${player.progress}/5`, starStartX + 196, starY + 1);

    // 5 Tactile Plastic Cards inside the recessed bed
    const bedX = x + 28;
    const bedY = y + 124;
    const cardGap = 15;
    const cardW = 116;
    const cardH = 200;

    for (let i = 0; i < player.board.length; i++) {
      const slot = player.board[i];
      const cardX = bedX + i * (cardW + cardGap);
      const cardY = bedY;
      this.drawBoardCard(ctx, slot, cardX, cardY, cardW, cardH, state.time);
    }

    ctx.restore();
  }

  private drawBoardCard(
    ctx: CanvasRenderingContext2D,
    slot: BoardSlot,
    x: number,
    y: number,
    w: number,
    h: number,
    time: number
  ): void {
    const colorDef = COLORS[slot.card.color];

    // Jump bounce when marked
    let bounceY = 0;
    let scale = 1;
    if (slot.pulseTime > 0) {
      const t = 1 - slot.pulseTime;
      bounceY = -Math.sin(t * Math.PI) * 18;
      scale = 1 + Math.sin(t * Math.PI) * 0.1;
    }

    ctx.save();
    const cx = x + w / 2;
    const cy = y + h / 2 + bounceY;
    ctx.translate(cx, cy);
    ctx.scale(scale, scale);

    // Luminous frame when marked
    if (slot.marked) {
      ctx.save();
      ctx.shadowColor = '#FFD43B';
      ctx.shadowBlur = 18 + Math.sin(time * 5) * 6;
      ctx.fillStyle = '#FFD43B';
      roundRect(ctx, -w / 2 - 5, -h / 2 - 5, w + 10, h + 12, 22);
      ctx.fill();
      ctx.restore();
    }

    // Card 2.5D Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.18)';
    roundRect(ctx, -w / 2, -h / 2 + 8, w, h, 18);
    ctx.fill();

    // Thick bottom toy edge
    ctx.fillStyle = colorDef.fillDark;
    roundRect(ctx, -w / 2, -h / 2 + 5, w, h, 18);
    ctx.fill();

    // Main plastic face
    const faceGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    faceGrad.addColorStop(0, colorDef.fillLight);
    faceGrad.addColorStop(0.28, colorDef.fill);
    faceGrad.addColorStop(1, colorDef.fillDark);
    ctx.fillStyle = faceGrad;
    roundRect(ctx, -w / 2, -h / 2, w, h - 6, 18);
    ctx.fill();

    ctx.strokeStyle = slot.marked ? '#FFE066' : colorDef.border;
    ctx.lineWidth = slot.marked ? 4.5 : 3.5;
    ctx.stroke();

    // Glossy upper specular curve
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    roundRect(ctx, -w / 2 + 8, -h / 2 + 7, w - 16, 36, 12);
    ctx.fill();

    // Subtle colorblind geometric shape watermark behind the number
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.14)';
    drawColorShape(ctx, colorDef.shape, 0, -14, 38);
    ctx.fill();
    ctx.restore();

    // Giant Number
    ctx.font = '700 84px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 10;
    ctx.strokeStyle = colorDef.textStroke;
    ctx.strokeText(String(slot.card.number), 0, -12);
    ctx.fillStyle = colorDef.textColor;
    ctx.fillText(String(slot.card.number), 0, -12);

    // Explicit Color Name Band (high contrast, never hue-only)
    ctx.fillStyle = colorDef.labelBg;
    roundRect(ctx, -w / 2 + 9, h / 2 - 44, w - 18, 29, 9);
    ctx.fill();

    ctx.font = '700 16px "Nunito", sans-serif';
    ctx.fillStyle = colorDef.labelColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(colorDef.label, 0, h / 2 - 29);

    // Marked state overlays: Golden Star + Check Seal (card remains 100% readable!)
    if (slot.marked) {
      const pop = Math.min(1, slot.markAnim * 1.35);
      const elastic = pop < 1 ? 0.4 + Math.sin(pop * Math.PI * 0.75) * 0.75 : 1;

      // Golden Star at top-left
      ctx.save();
      ctx.translate(-w / 2 + 18, -h / 2 + 14);
      ctx.scale(elastic, elastic);
      ctx.rotate(-0.18);
      ctx.fillStyle = '#FFD43B';
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 3.5;
      drawMiniStar(ctx, 0, 0, 22, 10);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,0.65)';
      ctx.beginPath();
      ctx.arc(-4, -5, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Green Check Seal at top-right
      ctx.save();
      ctx.translate(w / 2 - 18, -h / 2 + 16);
      ctx.scale(elastic, elastic);
      ctx.fillStyle = '#18A84C';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(0, 0, 17, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-7, 1);
      ctx.lineTo(-2, 6);
      ctx.lineTo(8, -6);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawDeckArea(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    const cx = LAYOUT.deckCenter.x;
    const cy = LAYOUT.deckCenter.y;

    ctx.save();

    // Soft circular studio podium underneath central deck
    const podiumGrad = ctx.createRadialGradient(cx, cy + 40, 20, cx, cy + 40, 200);
    podiumGrad.addColorStop(0, 'rgba(255, 250, 225, 0.52)');
    podiumGrad.addColorStop(1, 'rgba(255, 250, 225, 0)');
    ctx.fillStyle = podiumGrad;
    ctx.beginPath();
    ctx.arc(cx, cy + 30, 200, 0, Math.PI * 2);
    ctx.fill();

    // Handcrafted Wooden Card Cradle Box
    const boxW = 248;
    const boxH = 310;
    const boxX = cx - boxW / 2;
    const boxY = cy - boxH / 2 + 18;

    ctx.fillStyle = 'rgba(0,0,0,0.24)';
    roundRect(ctx, boxX, boxY + 14, boxW, boxH, 28);
    ctx.fill();

    ctx.fillStyle = theme.deckBoxDark;
    roundRect(ctx, boxX, boxY + 8, boxW, boxH, 28);
    ctx.fill();

    ctx.fillStyle = theme.deckBoxBg;
    roundRect(ctx, boxX, boxY, boxW, boxH, 28);
    ctx.fill();
    ctx.strokeStyle = theme.woodHighlight;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Inner felt cushion
    ctx.fillStyle = 'rgba(0, 0, 0, 0.25)';
    roundRect(ctx, boxX + 18, boxY + 18, boxW - 36, boxH - 36, 18);
    ctx.fill();

    // Label below deck box
    ctx.font = '700 22px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#4A2B00';
    ctx.lineWidth = 6;
    ctx.strokeText('BARALHO CENTRAL', cx, boxY + boxH + 34);
    ctx.fillText('BARALHO CENTRAL', cx, boxY + boxH + 34);

    // Draw stacked 3D cards proportional to remaining count
    const visibleLayers = Math.min(10, Math.max(0, Math.ceil(state.remainingCards / 2.5)));
    const cw = 186;
    const ch = 258;

    for (let i = 0; i < visibleLayers; i++) {
      let ox = 0;
      let oy = -i * 4.5 + 14;
      let rot = (i % 2 === 0 ? -1 : 1) * 0.015;

      // Shuffle fanning animation!
      if (state.phase === 'SHUFFLING') {
        const wave = Math.sin(state.shuffleAnim * Math.PI * 6 + i * 0.9);
        ox = wave * (i % 2 === 0 ? 52 : -52);
        rot = wave * 0.14;
        oy -= Math.abs(wave) * 16;
      }

      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(rot);
      this.drawCardBack(ctx, cw, ch, i === visibleLayers - 1);
      ctx.restore();
    }

    // Active Drawn & Revealed Card Animation
    if (state.currentCard && (state.phase === 'DRAWING' || state.phase === 'REVEALING' || state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT')) {
      const t = state.drawAnim; // 0 -> 1
      const easeOut = 1 - Math.pow(1 - t, 3);

      // Rotating sunbeams behind revealed card
      if (t >= 0.48) {
        const rayAlpha = Math.min(1, (t - 0.48) / 0.35) * 0.65;
        ctx.save();
        ctx.translate(cx, cy - 18);
        ctx.rotate(state.time * 0.55);
        ctx.globalAlpha = rayAlpha;
        const rayCount = 12;
        for (let r = 0; r < rayCount; r++) {
          ctx.rotate((Math.PI * 2) / rayCount);
          const rg = ctx.createLinearGradient(0, 0, 220, 0);
          rg.addColorStop(0, 'rgba(255, 240, 140, 0.95)');
          rg.addColorStop(1, 'rgba(255, 240, 140, 0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(220, -24);
          ctx.lineTo(220, 24);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      // Y-axis flip via horizontal cosine scaling
      const flipAngle = Math.min(1, t * 1.15) * Math.PI;
      const cosVal = Math.cos(flipAngle);
      const scaleX = Math.max(0.06, Math.abs(cosVal));
      const showingFront = flipAngle > Math.PI / 2;
      const liftY = -Math.sin(Math.min(1, t) * Math.PI) * 58 - easeOut * 16;
      const sizeScale = 1 + easeOut * 0.24 * state.cardFocusScale;

      ctx.save();
      ctx.translate(cx, cy + liftY);
      ctx.scale(scaleX * sizeScale, sizeScale);

      if (showingFront) {
        this.drawRevealedCardFront(ctx, state.currentCard, cw + 14, ch + 18, state.time);
      } else {
        this.drawCardBack(ctx, cw + 14, ch + 18, true);
      }

      ctx.restore();

      // Round Callout below deck during reveal/check/wait
      if (state.phase === 'REVEALING' || state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT') {
        const col = COLORS[state.currentCard.color];
        const calloutY = cy - 188;
        ctx.save();
        ctx.translate(cx, calloutY);
        ctx.fillStyle = col.fillDark;
        roundRect(ctx, -162, -26, 324, 52, 26);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 4;
        ctx.stroke();

        ctx.font = '700 28px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`SORTEADA: ${state.currentCard.number} ${col.label}`, 0, 1);
        ctx.restore();
      }
    }

    // Nobody matched "?" indicator
    if (state.missIndicator > 0) {
      const alpha = Math.min(1, state.missIndicator * 2);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(cx, cy + 168);
      ctx.fillStyle = '#475569';
      roundRect(ctx, -148, -24, 296, 48, 24);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.font = '700 23px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('?  NINGUÉM ACERTOU', 0, 1);
      ctx.restore();
    } else if (state.lastMatchedPlayerIds.length > 0 && (state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT')) {
      const names = state.lastMatchedPlayerIds
        .map((id) => state.players.find((p) => p.id === id)?.name || '')
        .filter(Boolean)
        .join(', ');
      const bannerW = Math.min(390, Math.max(250, names.length * 16 + 150));
      ctx.save();
      ctx.translate(cx, cy + 168);
      ctx.fillStyle = '#18A84C';
      roundRect(ctx, -bannerW / 2, -24, bannerW, 48, 24);
      ctx.fill();
      ctx.strokeStyle = '#FFE066';
      ctx.lineWidth = 3.5;
      ctx.stroke();
      ctx.font = '700 22px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`★ ${names} ACERTOU!`, 0, 1);
      ctx.restore();
    }

    ctx.restore();
  }

  private drawCardBack(ctx: CanvasRenderingContext2D, w: number, h: number, detailed: boolean): void {
    // Edge shadow
    ctx.fillStyle = '#1E3A8A';
    roundRect(ctx, -w / 2, -h / 2 + 5, w, h, 20);
    ctx.fill();

    // White border
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -w / 2, -h / 2, w, h - 4, 20);
    ctx.fill();
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Royal blue card back pattern
    const backGrad = ctx.createLinearGradient(-w / 2, -h / 2, w / 2, h / 2);
    backGrad.addColorStop(0, '#3B82F6');
    backGrad.addColorStop(1, '#1D4ED8');
    ctx.fillStyle = backGrad;
    roundRect(ctx, -w / 2 + 12, -h / 2 + 12, w - 24, h - 28, 12);
    ctx.fill();

    if (detailed) {
      // Decorative diamonds + central golden "?"
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.lineWidth = 3;
      roundRect(ctx, -w / 2 + 22, -h / 2 + 22, w - 44, h - 48, 8);
      ctx.stroke();

      ctx.fillStyle = '#FFD43B';
      ctx.beginPath();
      ctx.arc(0, -4, 42, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.stroke();

      ctx.font = '700 58px "Fredoka", sans-serif';
      ctx.fillStyle = '#1D4ED8';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('?', 0, -2);
    }
  }

  private drawRevealedCardFront(
    ctx: CanvasRenderingContext2D,
    card: Card,
    w: number,
    h: number,
    time: number
  ): void {
    const colorDef = COLORS[card.color];

    // Illuminated aura
    ctx.save();
    ctx.shadowColor = '#FFE066';
    ctx.shadowBlur = 32 + Math.sin(time * 8) * 10;
    ctx.fillStyle = '#FFFFFF';
    roundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 8, 26);
    ctx.fill();
    ctx.restore();

    // Thick toy base
    ctx.fillStyle = colorDef.fillDark;
    roundRect(ctx, -w / 2, -h / 2 + 8, w, h, 22);
    ctx.fill();

    // Vivid glossy face
    const faceGrad = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    faceGrad.addColorStop(0, colorDef.fillLight);
    faceGrad.addColorStop(0.28, colorDef.fill);
    faceGrad.addColorStop(1, colorDef.fillDark);
    ctx.fillStyle = faceGrad;
    roundRect(ctx, -w / 2, -h / 2, w, h - 6, 22);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 6;
    ctx.stroke();

    // Upper specular shine
    ctx.fillStyle = 'rgba(255, 255, 255, 0.32)';
    roundRect(ctx, -w / 2 + 12, -h / 2 + 10, w - 24, 52, 16);
    ctx.fill();

    // Shape emblem behind number
    ctx.save();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.16)';
    drawColorShape(ctx, colorDef.shape, 0, -20, 62);
    ctx.fill();
    ctx.restore();

    // Huge readable number
    ctx.font = '700 132px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 14;
    ctx.strokeStyle = colorDef.textStroke;
    ctx.strokeText(String(card.number), 0, -18);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(card.number), 0, -18);

    // Explicit Color Name Pill
    ctx.fillStyle = colorDef.labelBg;
    roundRect(ctx, -w / 2 + 16, h / 2 - 58, w - 32, 38, 12);
    ctx.fill();

    ctx.font = '700 24px "Nunito", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(colorDef.label, 0, h / 2 - 38);
  }

  private drawHistoryDock(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    const { x, y, w, h } = LAYOUT.historyDock;

    ctx.save();
    // Soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.2)';
    roundRect(ctx, x, y + 8, w, h, 28);
    ctx.fill();

    // Dock container
    ctx.fillStyle = theme.dockBg;
    roundRect(ctx, x, y, w, h, 28);
    ctx.fill();
    ctx.strokeStyle = theme.dockBorder;
    ctx.lineWidth = 5;
    ctx.stroke();

    // Left title label
    ctx.font = '700 23px "Fredoka", sans-serif';
    ctx.fillStyle = '#5B340E';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('CARTAS', x + 28, y + h / 2 - 14);
    ctx.fillText('SORTEADAS', x + 28, y + h / 2 + 14);

    // Vertical divider
    ctx.strokeStyle = 'rgba(130, 80, 30, 0.22)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 174, y + 20);
    ctx.lineTo(x + 174, y + h - 20);
    ctx.stroke();

    const slotStartX = x + 196;
    const slotW = 104;
    const slotGap = 13;
    const maxVisible = 13;
    const visibleHistory = state.history.slice(-maxVisible);

    if (visibleHistory.length === 0) {
      ctx.font = '700 26px "Nunito", sans-serif';
      ctx.fillStyle = '#8B6B4A';
      ctx.textAlign = 'left';
      ctx.fillText('Aguardando o sorteio da primeira carta...', slotStartX + 12, y + h / 2);
    } else {
      visibleHistory.forEach((entry, idx) => {
        const cx = slotStartX + idx * (slotW + slotGap);
        const cy = y + 15;
        const ch = h - 30;
        const col = COLORS[entry.card.color];

        // Mini card
        ctx.fillStyle = col.fillDark;
        roundRect(ctx, cx, cy + 4, slotW, ch - 4, 14);
        ctx.fill();

        const g = ctx.createLinearGradient(0, cy, 0, cy + ch);
        g.addColorStop(0, col.fillLight);
        g.addColorStop(0.35, col.fill);
        g.addColorStop(1, col.fillDark);
        ctx.fillStyle = g;
        roundRect(ctx, cx, cy, slotW, ch - 6, 14);
        ctx.fill();
        ctx.strokeStyle = col.border;
        ctx.lineWidth = 2.5;
        ctx.stroke();

        // Round label top
        ctx.font = '800 13px "Nunito", sans-serif';
        ctx.fillStyle = 'rgba(255,255,255,0.92)';
        ctx.textAlign = 'center';
        ctx.fillText(`R${String(entry.round).padStart(2, '0')}`, cx + slotW / 2, cy + 15);

        // Mini number
        ctx.font = '700 40px "Fredoka", sans-serif';
        ctx.strokeStyle = col.textStroke;
        ctx.lineWidth = 6;
        ctx.strokeText(String(entry.card.number), cx + slotW / 2, cy + 46);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(entry.card.number), cx + slotW / 2, cy + 46);

        // Mini color text
        ctx.fillStyle = col.labelBg;
        roundRect(ctx, cx + 6, cy + ch - 28, slotW - 12, 18, 6);
        ctx.fill();
        ctx.font = '800 11px "Nunito", sans-serif';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(col.label, cx + slotW / 2, cy + ch - 19);

        // Small star dot if at least 1 player matched
        if (entry.matchedPlayerIds.length > 0) {
          ctx.save();
          ctx.translate(cx + slotW - 11, cy + 12);
          drawMiniStar(ctx, 0, 0, 10, 4.5);
          ctx.fillStyle = '#FFD43B';
          ctx.fill();
          ctx.strokeStyle = '#7A4C00';
          ctx.lineWidth = 1.8;
          ctx.stroke();
          ctx.restore();
        }
      });
    }

    ctx.restore();
  }

  private drawIntroOverlay(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 42, 78, 0.56)';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    const cardW = 1080;
    const cardH = 600;
    const x = (STAGE_WIDTH - cardW) / 2;
    const y = (STAGE_HEIGHT - cardH) / 2 - 12;

    // Shadow & Wooden frame
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    roundRect(ctx, x, y + 16, cardW, cardH, 48);
    ctx.fill();

    const wood = this.getWoodPattern(ctx, theme);
    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, x, y, cardW, cardH, 48);
    ctx.fill();
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, x + 22, y + 22, cardW - 44, cardH - 44, 34);
    ctx.fill();

    // Title
    const cx = STAGE_WIDTH / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '700 72px "Fredoka", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeStyle = '#6A3708';
    ctx.strokeText('BATALHA DOS', cx, y + 128);
    ctx.fillStyle = '#FF9E1B';
    ctx.fillText('BATALHA DOS', cx, y + 128);

    ctx.font = '700 84px "Fredoka", sans-serif';
    ctx.lineWidth = 14;
    ctx.strokeText('NÚMEROS E CORES', cx, y + 216);
    const tg = ctx.createLinearGradient(cx - 320, y + 180, cx + 320, y + 250);
    tg.addColorStop(0, '#EF3340');
    tg.addColorStop(0.28, '#FFCA1A');
    tg.addColorStop(0.54, '#1CB857');
    tg.addColorStop(0.78, '#1E7CF2');
    tg.addColorStop(1, '#8E43F5');
    ctx.fillStyle = tg;
    ctx.fillText('NÚMEROS E CORES', cx, y + 216);

    // 4 waving avatars
    const spacing = 190;
    const startX = cx - spacing * 1.5;
    state.players.forEach((p, idx) => {
      AvatarController.draw(ctx, {
        avatar: p.avatar,
        x: startX + idx * spacing,
        y: y + 362 + Math.sin(state.time * 4 + idx) * 8,
        radius: 62,
        time: state.time,
        mood: 'celebrating',
        lookTargetX: cx,
        lookTargetY: y + 500,
        accentColor: p.themeColor,
      });
      ctx.font = '700 26px "Fredoka", sans-serif';
      ctx.fillStyle = '#4A2B00';
      ctx.fillText(p.name, startX + idx * spacing, y + 452);
    });

    // Clear playful subtitle
    ctx.font = '700 28px "Nunito", sans-serif';
    ctx.fillStyle = '#5B3F1E';
    ctx.fillText('Combine o NÚMERO e a COR exatos para acender as 5 estrelas!', cx, y + 516);

    ctx.restore();
  }

  private drawVictoryOverlay(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 25, 50, 0.64)';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);

    const cardW = 1480;
    const cardH = 820;
    const x = (STAGE_WIDTH - cardW) / 2;
    const y = (STAGE_HEIGHT - cardH) / 2;

    // Celebratory shadow & glowing golden frame
    ctx.save();
    ctx.shadowColor = '#FFD43B';
    ctx.shadowBlur = 46;
    ctx.fillStyle = theme.woodMid;
    roundRect(ctx, x, y, cardW, cardH, 46);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, x + 20, y + 20, cardW - 40, cardH - 40, 32);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 8;
    ctx.stroke();

    const cx = STAGE_WIDTH / 2;
    const bannerText = state.isTie ? 'EMPATE INCRÍVEL!' : 'CAMPEÃO!';
    const winnerPlayers = state.players.filter((p) => state.winners.includes(p.id));
    const winnerNames = winnerPlayers.map((p) => p.name).join('  &  ');

    // Ribbon Banner
    ctx.save();
    ctx.translate(cx, y + 92);
    ctx.fillStyle = '#EF3340';
    roundRect(ctx, -380, -48, 760, 96, 30);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.font = '700 64px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#6B0A12';
    ctx.strokeText(bannerText, 0, 2);
    ctx.fillStyle = '#FFE45C';
    ctx.fillText(bannerText, 0, 2);
    ctx.restore();

    // Winners Avatar Showcase
    const winSpacing = 240;
    const winStartX = cx - ((winnerPlayers.length - 1) * winSpacing) / 2;
    winnerPlayers.forEach((wp, idx) => {
      AvatarController.draw(ctx, {
        avatar: wp.avatar,
        x: winStartX + idx * winSpacing,
        y: y + 258,
        radius: 82,
        time: state.time,
        mood: 'victory',
        lookTargetX: cx,
        lookTargetY: y + 258,
        accentColor: wp.themeColor,
      });
    });

    ctx.font = '700 54px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#3B2305';
    ctx.fillText(winnerNames, cx, y + 382);

    ctx.font = '700 28px "Nunito", sans-serif';
    ctx.fillStyle = '#73532B';
    ctx.fillText(`Partida decidida em ${state.round} rodadas  ·  5/5 estrelas completas`, cx, y + 430);

    // Winner's completed 5 cards showcase (single winner) or all 4 scorecards
    const boxY = y + 472;
    const scoreW = 310;
    const scoreGap = 24;
    const startScoreX = cx - (4 * scoreW + 3 * scoreGap) / 2;

    state.players.forEach((p, idx) => {
      const px = startScoreX + idx * (scoreW + scoreGap);
      const isW = state.winners.includes(p.id);
      ctx.fillStyle = isW ? '#FFF6CC' : '#F8FAFC';
      roundRect(ctx, px, boxY, scoreW, 176, 22);
      ctx.fill();
      ctx.strokeStyle = isW ? '#F59E0B' : '#CBD5E1';
      ctx.lineWidth = isW ? 5 : 3;
      ctx.stroke();

      AvatarController.draw(ctx, {
        avatar: p.avatar,
        x: px + 56,
        y: boxY + 60,
        radius: 36,
        time: state.time,
        mood: isW ? 'victory' : 'waiting',
        lookTargetX: cx,
        lookTargetY: y + 200,
        accentColor: p.themeColor,
      });

      ctx.textAlign = 'left';
      ctx.font = '700 30px "Fredoka", sans-serif';
      ctx.fillStyle = '#1E293B';
      ctx.fillText(p.name, px + 108, boxY + 46);

      ctx.font = '700 24px "Nunito", sans-serif';
      ctx.fillStyle = isW ? '#B45309' : '#64748B';
      ctx.fillText(`${p.progress}/5 estrelas`, px + 108, boxY + 80);

      // Mini board preview
      p.board.forEach((slot, sIdx) => {
        const col = COLORS[slot.card.color];
        const mx = px + 24 + sIdx * 54;
        const my = boxY + 114;
        ctx.fillStyle = col.fill;
        roundRect(ctx, mx, my, 46, 46, 10);
        ctx.fill();
        ctx.strokeStyle = slot.marked ? '#F59E0B' : col.border;
        ctx.lineWidth = slot.marked ? 3.5 : 2;
        ctx.stroke();
        ctx.font = '700 24px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(slot.card.number), mx + 23, my + 24);
      });
    });

    // All drawn cards summary row
    const histY = y + 680;
    ctx.font = '700 20px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`CARTAS SORTEADAS (${state.history.length})`, cx, histY);

    const miniW = 46;
    const miniGap = 8;
    const shown = state.history.slice(0, 25);
    const totalMiniW = shown.length * miniW + Math.max(0, shown.length - 1) * miniGap;
    const mStartX = cx - totalMiniW / 2;

    shown.forEach((entry, i) => {
      const col = COLORS[entry.card.color];
      const mx = mStartX + i * (miniW + miniGap);
      ctx.fillStyle = col.fill;
      roundRect(ctx, mx, histY + 18, miniW, 48, 10);
      ctx.fill();
      ctx.strokeStyle = col.border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 24px "Fredoka", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.fillText(String(entry.card.number), mx + miniW / 2, histY + 42);
    });

    // Confetti drawn on top of victory overlay too!
    state.particles.render(ctx);

    ctx.restore();
  }

  private drawSquareDuelWorld(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    const { header, playerBoards, deckCenter, historyDock } = SQUARE_LAYOUT;
    const wood = this.getWoodPattern(ctx, theme);

    // Header Marquee (1:1 Instagram compact)
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    roundRect(ctx, header.x, header.y + 6, header.w, header.h, 24);
    ctx.fill();
    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, header.x, header.y, header.w, header.h, 24);
    ctx.fill();
    ctx.strokeStyle = theme.woodOuter;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.fillStyle = theme.headerBg;
    roundRect(ctx, header.x + 8, header.y + 6, header.w - 16, header.h - 14, 18);
    ctx.fill();

    const midY = header.y + header.h / 2 - 1;
    // Left Round badge
    ctx.fillStyle = theme.accent;
    roundRect(ctx, header.x + 22, midY - 22, 168, 44, 14);
    ctx.fill();
    ctx.font = '700 23px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(110,50,0,0.5)';
    ctx.strokeText(`RODADA ${String(state.round).padStart(2, '0')}`, header.x + 106, midY + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`RODADA ${String(state.round).padStart(2, '0')}`, header.x + 106, midY + 1);

    // Center title
    ctx.font = '700 32px "Fredoka", sans-serif';
    ctx.lineWidth = 7;
    ctx.strokeStyle = '#6A3708';
    ctx.strokeText('DUELO DE NÚMEROS E CORES', SQUARE_WIDTH / 2, midY + 1);
    const tGrad = ctx.createLinearGradient(0, midY - 20, 0, midY + 20);
    tGrad.addColorStop(0, '#FFE45C');
    tGrad.addColorStop(0.55, '#FF9E1B');
    tGrad.addColorStop(1, '#EF473A');
    ctx.fillStyle = tGrad;
    ctx.fillText('DUELO DE NÚMEROS E CORES', SQUARE_WIDTH / 2, midY + 1);

    // Right cards left badge
    ctx.fillStyle = '#1E7CF2';
    roundRect(ctx, header.x + header.w - 190, midY - 22, 168, 44, 14);
    ctx.fill();
    ctx.font = '700 22px "Fredoka", sans-serif';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(7,48,110,0.5)';
    ctx.strokeText(`${state.remainingCards}/${state.totalCards} CARTAS`, header.x + header.w - 106, midY + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${state.remainingCards}/${state.totalCards} CARTAS`, header.x + header.w - 106, midY + 1);
    ctx.restore();

    // Player 1 (Top) & Player 2 (Bottom)
    const p1 = state.players[0];
    const p2 = state.players[1];
    if (p1) {
      this.drawSquarePlayerBoard(ctx, theme, p1, playerBoards[0], state, deckCenter.x, deckCenter.y);
    }
    if (p2) {
      this.drawSquarePlayerBoard(ctx, theme, p2, playerBoards[1], state, deckCenter.x, deckCenter.y);
    }

    // Center VS Arena + Deck + Active Card
    this.drawSquareDeckArena(ctx, theme, state);

    // Bottom Square History Dock (last 8 cards)
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,0.2)';
    roundRect(ctx, historyDock.x, historyDock.y + 6, historyDock.w, historyDock.h, 24);
    ctx.fill();
    ctx.fillStyle = theme.dockBg;
    roundRect(ctx, historyDock.x, historyDock.y, historyDock.w, historyDock.h, 24);
    ctx.fill();
    ctx.strokeStyle = theme.dockBorder;
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.font = '700 20px "Fredoka", sans-serif';
    ctx.fillStyle = '#5B340E';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('HISTÓRICO', historyDock.x + 22, historyDock.y + historyDock.h / 2 - 11);
    ctx.fillText('DE CARTAS', historyDock.x + 22, historyDock.y + historyDock.h / 2 + 11);

    const visible = state.history.slice(-8);
    const startX = historyDock.x + 158;
    const cw = 90;
    const gap = 12;
    if (visible.length === 0) {
      ctx.font = '700 22px "Nunito", sans-serif';
      ctx.fillStyle = '#8B6B4A';
      ctx.fillText('Pronto para sortear a primeira carta...', startX + 10, historyDock.y + historyDock.h / 2);
    } else {
      visible.forEach((entry, idx) => {
        const cx = startX + idx * (cw + gap);
        const cy = historyDock.y + 12;
        const ch = historyDock.h - 24;
        const col = COLORS[entry.card.color];

        ctx.fillStyle = col.fillDark;
        roundRect(ctx, cx, cy + 4, cw, ch - 4, 12);
        ctx.fill();
        ctx.fillStyle = col.fill;
        roundRect(ctx, cx, cy, cw, ch - 6, 12);
        ctx.fill();
        ctx.strokeStyle = col.border;
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.font = '700 38px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.strokeStyle = col.textStroke;
        ctx.lineWidth = 5;
        ctx.strokeText(String(entry.card.number), cx + cw / 2, cy + 30);
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(entry.card.number), cx + cw / 2, cy + 30);

        ctx.font = '800 10px "Nunito", sans-serif';
        ctx.fillStyle = col.labelColor;
        ctx.fillText(col.label, cx + cw / 2, cy + ch - 16);
      });
    }
    ctx.restore();
  }

  private drawSquarePlayerBoard(
    ctx: CanvasRenderingContext2D,
    theme: ThemeDef,
    player: Player,
    rect: { x: number; y: number; w: number; h: number },
    state: RenderState,
    lookX: number,
    lookY: number
  ): void {
    const { x, y, w, h } = rect;
    const isWinner = state.winners.includes(player.id);
    const isAlmost = ProgressManager.isAlmostWinning(player);
    const matchedGlow = player.lastRoundMatched && (state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT');
    const wood = this.getWoodPattern(ctx, theme);

    ctx.save();
    if (isWinner || matchedGlow || isAlmost) {
      ctx.save();
      ctx.shadowColor = '#FFD43B';
      ctx.shadowBlur = isWinner ? 36 : 24;
      ctx.fillStyle = 'rgba(255,224,102,0.34)';
      roundRect(ctx, x - 5, y - 5, w + 10, h + 10, 30);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, x, y + 9, w, h, 26);
    ctx.fill();

    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, x, y, w, h, 26);
    ctx.fill();
    ctx.strokeStyle = isWinner || matchedGlow ? '#FFD43B' : theme.woodOuter;
    ctx.lineWidth = isWinner || matchedGlow ? 6 : 4;
    ctx.stroke();

    // Header strip
    ctx.fillStyle = player.themeColor;
    roundRect(ctx, x + 8, y + 8, w - 16, 68, 18);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.22)';
    roundRect(ctx, x + 12, y + 11, w - 24, 24, 12);
    ctx.fill();

    // Board recessed bed
    ctx.fillStyle = theme.boardBg;
    roundRect(ctx, x + 10, y + 82, w - 20, h - 92, 18);
    ctx.fill();

    // Avatar
    AvatarController.draw(ctx, {
      avatar: player.avatar,
      x: x + 56,
      y: y + 42,
      radius: 31,
      time: state.time,
      mood: player.mood,
      lookTargetX: lookX,
      lookTargetY: lookY,
      accentColor: player.themeColorDark,
    });

    // Player Name
    ctx.font = '700 32px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = player.themeColorDark;
    ctx.strokeText(player.name, x + 102, y + 42);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(player.name, x + 102, y + 42);

    // 5-Star Progress Bar on right side of header strip
    const starStartX = x + w - 280;
    const starY = y + 42;
    for (let i = 0; i < 5; i++) {
      const filled = i < player.progress;
      ctx.save();
      ctx.translate(starStartX + i * 38, starY);
      drawMiniStar(ctx, 0, 0, 15, 7);
      if (filled) {
        ctx.fillStyle = '#FFD43B';
        ctx.fill();
        ctx.strokeStyle = '#8F5E00';
        ctx.lineWidth = 2.6;
        ctx.stroke();
      } else {
        ctx.fillStyle = 'rgba(0,0,0,0.22)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.48)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      ctx.restore();
    }

    ctx.font = '700 24px "Fredoka", sans-serif';
    ctx.textAlign = 'left';
    ctx.strokeStyle = player.themeColorDark;
    ctx.lineWidth = 5;
    ctx.strokeText(`${player.progress}/5`, starStartX + 194, starY + 1);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(`${player.progress}/5`, starStartX + 194, starY + 1);

    // Status pill right next to name
    if (matchedGlow || isAlmost || isWinner) {
      const label = isWinner ? 'CAMPEÃO!' : matchedGlow ? 'ACERTOU!' : 'FALTA 1!';
      ctx.font = '700 18px "Fredoka", sans-serif';
      const lw = ctx.measureText(label).width + 20;
      const lx = x + w - 306 - lw;
      ctx.fillStyle = '#FFD43B';
      roundRect(ctx, lx, y + 26, lw, 30, 10);
      ctx.fill();
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#4A2B00';
      ctx.textAlign = 'center';
      ctx.fillText(label, lx + lw / 2, y + 42);
    }

    // 5 Big Tactile Cards across the board!
    const cardW = 160;
    const cardH = 148;
    const cardGap = 18;
    const startX = x + 28;
    const startY = y + 92;

    for (let i = 0; i < player.board.length; i++) {
      this.drawSquareBoardCard(ctx, player.board[i], startX + i * (cardW + cardGap), startY, cardW, cardH, state.time);
    }

    ctx.restore();
  }

  private drawSquareBoardCard(
    ctx: CanvasRenderingContext2D,
    slot: BoardSlot,
    x: number,
    y: number,
    w: number,
    h: number,
    time: number
  ): void {
    const colorDef = COLORS[slot.card.color];
    let bounceY = 0;
    let scale = 1;
    if (slot.pulseTime > 0) {
      const t = 1 - slot.pulseTime;
      bounceY = -Math.sin(t * Math.PI) * 14;
      scale = 1 + Math.sin(t * Math.PI) * 0.09;
    }

    ctx.save();
    ctx.translate(x + w / 2, y + h / 2 + bounceY);
    ctx.scale(scale, scale);

    if (slot.marked) {
      ctx.save();
      ctx.shadowColor = '#FFD43B';
      ctx.shadowBlur = 16 + Math.sin(time * 5) * 5;
      ctx.fillStyle = '#FFD43B';
      roundRect(ctx, -w / 2 - 4, -h / 2 - 4, w + 8, h + 10, 20);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(0,0,0,0.16)';
    roundRect(ctx, -w / 2, -h / 2 + 6, w, h, 16);
    ctx.fill();

    ctx.fillStyle = colorDef.fillDark;
    roundRect(ctx, -w / 2, -h / 2 + 4, w, h, 16);
    ctx.fill();

    const g = ctx.createLinearGradient(0, -h / 2, 0, h / 2);
    g.addColorStop(0, colorDef.fillLight);
    g.addColorStop(0.3, colorDef.fill);
    g.addColorStop(1, colorDef.fillDark);
    ctx.fillStyle = g;
    roundRect(ctx, -w / 2, -h / 2, w, h - 5, 16);
    ctx.fill();
    ctx.strokeStyle = slot.marked ? '#FFE066' : colorDef.border;
    ctx.lineWidth = slot.marked ? 4 : 3;
    ctx.stroke();

    ctx.fillStyle = 'rgba(255,255,255,0.28)';
    roundRect(ctx, -w / 2 + 8, -h / 2 + 6, w - 16, 28, 10);
    ctx.fill();

    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    drawColorShape(ctx, colorDef.shape, 0, -14, 34);
    ctx.fill();
    ctx.restore();

    ctx.font = '700 76px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 9;
    ctx.strokeStyle = colorDef.textStroke;
    ctx.strokeText(String(slot.card.number), 0, -12);
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(String(slot.card.number), 0, -12);

    ctx.fillStyle = colorDef.labelBg;
    roundRect(ctx, -w / 2 + 12, h / 2 - 39, w - 24, 26, 8);
    ctx.fill();
    ctx.font = '700 15px "Nunito", sans-serif';
    ctx.fillStyle = '#FFFFFF';
    ctx.fillText(colorDef.label, 0, h / 2 - 26);

    if (slot.marked) {
      const pop = Math.min(1, slot.markAnim * 1.35);
      const elastic = pop < 1 ? 0.4 + Math.sin(pop * Math.PI * 0.75) * 0.75 : 1;

      ctx.save();
      ctx.translate(-w / 2 + 16, -h / 2 + 14);
      ctx.scale(elastic, elastic);
      ctx.fillStyle = '#FFD43B';
      ctx.strokeStyle = '#7A4C00';
      ctx.lineWidth = 3;
      drawMiniStar(ctx, 0, 0, 19, 9);
      ctx.fill();
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(w / 2 - 16, -h / 2 + 15);
      ctx.scale(elastic, elastic);
      ctx.fillStyle = '#18A84C';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(-6, 1);
      ctx.lineTo(-1, 6);
      ctx.lineTo(7, -5);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSquareDeckArena(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    const cx = SQUARE_LAYOUT.deckCenter.x;
    const cy = SQUARE_LAYOUT.deckCenter.y;

    ctx.save();

    // VS Emblems on Left & Right of the center deck
    const drawSideBadge = (bx: number, text: string, bg: string) => {
      ctx.save();
      ctx.translate(bx, cy);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.beginPath();
      ctx.arc(0, 6, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, 46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 32px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(text, 0, 2);
      ctx.restore();
    };

    drawSideBadge(235, 'VS', '#EF3340');
    drawSideBadge(845, 'VS', '#EF3340');

    // Horizontal ribbon cue for callout / status on sides
    if (state.currentCard && (state.phase === 'REVEALING' || state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT')) {
      const col = COLORS[state.currentCard.color];
      ctx.fillStyle = col.fillDark;
      roundRect(ctx, 90, cy + 56, 290, 44, 22);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.font = '700 22px "Fredoka", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(`${state.currentCard.number} ${col.label}`, 235, cy + 79);

      if (state.missIndicator > 0) {
        ctx.fillStyle = '#475569';
        roundRect(ctx, 700, cy + 56, 290, 44, 22);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('? NINGUÉM ACERTOU', 845, cy + 79);
      } else if (state.lastMatchedPlayerIds.length > 0 && (state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT')) {
        const names = state.lastMatchedPlayerIds
          .map((id) => state.players.find((p) => p.id === id)?.name || '')
          .filter(Boolean)
          .join(' & ');
        ctx.fillStyle = '#18A84C';
        roundRect(ctx, 700, cy + 56, 290, 44, 22);
        ctx.fill();
        ctx.strokeStyle = '#FFE066';
        ctx.lineWidth = 3;
        ctx.stroke();
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(`★ ${names}!`, 845, cy + 79);
      }
    }

    // Wooden card box
    const boxW = 198;
    const boxH = 242;
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    roundRect(ctx, cx - boxW / 2, cy - boxH / 2 + 8, boxW, boxH, 24);
    ctx.fill();
    ctx.fillStyle = theme.deckBoxBg;
    roundRect(ctx, cx - boxW / 2, cy - boxH / 2, boxW, boxH, 24);
    ctx.fill();
    ctx.strokeStyle = theme.woodHighlight;
    ctx.lineWidth = 4;
    ctx.stroke();

    // Stacked cards
    const cw = 148;
    const ch = 202;
    const layers = Math.min(8, Math.max(0, Math.ceil(state.remainingCards / 3)));
    for (let i = 0; i < layers; i++) {
      let ox = 0;
      let oy = -i * 4 + 10;
      let rot = (i % 2 === 0 ? -1 : 1) * 0.015;
      if (state.phase === 'SHUFFLING') {
        const wave = Math.sin(state.shuffleAnim * Math.PI * 6 + i * 0.9);
        ox = wave * (i % 2 === 0 ? 44 : -44);
        rot = wave * 0.14;
      }
      ctx.save();
      ctx.translate(cx + ox, cy + oy);
      ctx.rotate(rot);
      this.drawCardBack(ctx, cw, ch, i === layers - 1);
      ctx.restore();
    }

    // Active Drawn Card
    if (state.currentCard && (state.phase === 'DRAWING' || state.phase === 'REVEALING' || state.phase === 'CHECKING' || state.phase === 'WAIT_NEXT')) {
      const t = state.drawAnim;
      const easeOut = 1 - Math.pow(1 - t, 3);
      if (t >= 0.48) {
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(state.time * 0.6);
        ctx.globalAlpha = Math.min(1, (t - 0.48) / 0.35) * 0.55;
        for (let r = 0; r < 10; r++) {
          ctx.rotate((Math.PI * 2) / 10);
          const rg = ctx.createLinearGradient(0, 0, 175, 0);
          rg.addColorStop(0, 'rgba(255,240,140,0.95)');
          rg.addColorStop(1, 'rgba(255,240,140,0)');
          ctx.fillStyle = rg;
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.lineTo(175, -20);
          ctx.lineTo(175, 20);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
      }

      const flipAngle = Math.min(1, t * 1.15) * Math.PI;
      const scaleX = Math.max(0.06, Math.abs(Math.cos(flipAngle)));
      const front = flipAngle > Math.PI / 2;
      const scale = 0.84 + easeOut * 0.18 * state.cardFocusScale;

      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(scaleX * scale, scale);
      if (front) {
        this.drawRevealedCardFront(ctx, state.currentCard, 184, 248, state.time);
      } else {
        this.drawCardBack(ctx, 184, 248, true);
      }
      ctx.restore();
    }

    ctx.restore();
  }

  private drawSquareIntroOverlay(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(18, 42, 78, 0.58)';
    ctx.fillRect(0, 0, SQUARE_WIDTH, SQUARE_HEIGHT);

    const cardW = 900;
    const cardH = 740;
    const x = (SQUARE_WIDTH - cardW) / 2;
    const y = (SQUARE_HEIGHT - cardH) / 2 - 20;

    const wood = this.getWoodPattern(ctx, theme);
    ctx.fillStyle = wood || theme.woodMid;
    roundRect(ctx, x, y, cardW, cardH, 46);
    ctx.fill();
    ctx.strokeStyle = '#FFE066';
    ctx.lineWidth = 8;
    ctx.stroke();

    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, x + 20, y + 20, cardW - 40, cardH - 40, 32);
    ctx.fill();

    const cx = SQUARE_WIDTH / 2;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.font = '700 58px "Fredoka", sans-serif';
    ctx.lineWidth = 12;
    ctx.strokeStyle = '#6A3708';
    ctx.strokeText('DUELO DE', cx, y + 120);
    ctx.fillStyle = '#FF9E1B';
    ctx.fillText('DUELO DE', cx, y + 120);

    ctx.font = '700 66px "Fredoka", sans-serif';
    ctx.strokeText('NÚMEROS E CORES', cx, y + 196);
    const tg = ctx.createLinearGradient(cx - 280, y + 160, cx + 280, y + 230);
    tg.addColorStop(0, '#EF3340');
    tg.addColorStop(0.5, '#1CB857');
    tg.addColorStop(1, '#8E43F5');
    ctx.fillStyle = tg;
    ctx.fillText('NÚMEROS E CORES', cx, y + 196);

    ctx.font = '700 24px "Nunito", sans-serif';
    ctx.fillStyle = '#7C5A34';
    ctx.fillText('Edição Quadrada 1:1 para Instagram', cx, y + 262);

    const p1 = state.players[0];
    const p2 = state.players[1];
    if (p1 && p2) {
      AvatarController.draw(ctx, {
        avatar: p1.avatar,
        x: cx - 210,
        y: y + 418 + Math.sin(state.time * 4) * 8,
        radius: 86,
        time: state.time,
        mood: 'celebrating',
        lookTargetX: cx + 210,
        lookTargetY: y + 418,
        accentColor: p1.themeColor,
      });
      ctx.font = '700 36px "Fredoka", sans-serif';
      ctx.fillStyle = '#3B2305';
      ctx.fillText(p1.name, cx - 210, y + 536);

      // Center VS circle
      ctx.fillStyle = '#EF3340';
      ctx.strokeStyle = '#FFD43B';
      ctx.lineWidth = 7;
      ctx.beginPath();
      ctx.arc(cx, y + 418, 56, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.font = '700 44px "Fredoka", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText('VS', cx, y + 422);

      AvatarController.draw(ctx, {
        avatar: p2.avatar,
        x: cx + 210,
        y: y + 418 + Math.cos(state.time * 4) * 8,
        radius: 86,
        time: state.time,
        mood: 'celebrating',
        lookTargetX: cx - 210,
        lookTargetY: y + 418,
        accentColor: p2.themeColor,
      });
      ctx.font = '700 36px "Fredoka", sans-serif';
      ctx.fillStyle = '#3B2305';
      ctx.fillText(p2.name, cx + 210, y + 536);
    }

    ctx.font = '700 26px "Nunito", sans-serif';
    ctx.fillStyle = '#5B3F1E';
    ctx.fillText('Quem acende as 5 estrelas primeiro?', cx, y + 634);
    ctx.restore();
  }

  private drawSquareVictoryOverlay(ctx: CanvasRenderingContext2D, theme: ThemeDef, state: RenderState): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 25, 50, 0.66)';
    ctx.fillRect(0, 0, SQUARE_WIDTH, SQUARE_HEIGHT);

    const cardW = 920;
    const cardH = 820;
    const x = (SQUARE_WIDTH - cardW) / 2;
    const y = (SQUARE_HEIGHT - cardH) / 2 - 20;

    ctx.save();
    ctx.shadowColor = '#FFD43B';
    ctx.shadowBlur = 40;
    ctx.fillStyle = theme.woodMid;
    roundRect(ctx, x, y, cardW, cardH, 42);
    ctx.fill();
    ctx.restore();

    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, x + 18, y + 18, cardW - 36, cardH - 36, 30);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 7;
    ctx.stroke();

    const cx = SQUARE_WIDTH / 2;
    const banner = state.isTie ? 'EMPATE INCRÍVEL!' : 'CAMPEÃO!';
    const winnerPlayers = state.players.filter((p) => state.winners.includes(p.id));
    const winnerNames = winnerPlayers.map((p) => p.name).join(' & ');

    ctx.fillStyle = '#EF3340';
    roundRect(ctx, cx - 320, y + 52, 640, 86, 26);
    ctx.fill();
    ctx.strokeStyle = '#FFD43B';
    ctx.lineWidth = 5;
    ctx.stroke();
    ctx.font = '700 54px "Fredoka", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#6B0A12';
    ctx.strokeText(banner, cx, y + 96);
    ctx.fillStyle = '#FFE45C';
    ctx.fillText(banner, cx, y + 96);

    const wGap = 220;
    const wStart = cx - ((winnerPlayers.length - 1) * wGap) / 2;
    winnerPlayers.forEach((wp, idx) => {
      AvatarController.draw(ctx, {
        avatar: wp.avatar,
        x: wStart + idx * wGap,
        y: y + 258,
        radius: 82,
        time: state.time,
        mood: 'victory',
        lookTargetX: cx,
        lookTargetY: y + 258,
        accentColor: wp.themeColor,
      });
    });

    ctx.font = '700 50px "Fredoka", sans-serif';
    ctx.fillStyle = '#3B2305';
    ctx.fillText(winnerNames, cx, y + 382);

    ctx.font = '700 26px "Nunito", sans-serif';
    ctx.fillStyle = '#73532B';
    ctx.fillText(`Decidido em ${state.round} rodadas  ·  5/5 estrelas`, cx, y + 428);

    // Side-by-side 2 duelists scorecards
    const scW = 396;
    const scGap = 32;
    const sx = cx - scW - scGap / 2;
    state.players.slice(0, 2).forEach((p, idx) => {
      const px = sx + idx * (scW + scGap);
      const py = y + 474;
      const isW = state.winners.includes(p.id);
      ctx.fillStyle = isW ? '#FFF6CC' : '#F8FAFC';
      roundRect(ctx, px, py, scW, 196, 22);
      ctx.fill();
      ctx.strokeStyle = isW ? '#F59E0B' : '#CBD5E1';
      ctx.lineWidth = isW ? 5 : 3;
      ctx.stroke();

      AvatarController.draw(ctx, {
        avatar: p.avatar,
        x: px + 60,
        y: py + 64,
        radius: 38,
        time: state.time,
        mood: isW ? 'victory' : 'waiting',
        lookTargetX: cx,
        lookTargetY: y + 240,
        accentColor: p.themeColor,
      });

      ctx.textAlign = 'left';
      ctx.font = '700 32px "Fredoka", sans-serif';
      ctx.fillStyle = '#1E293B';
      ctx.fillText(p.name, px + 114, py + 50);
      ctx.font = '700 24px "Nunito", sans-serif';
      ctx.fillStyle = isW ? '#B45309' : '#64748B';
      ctx.fillText(`${p.progress}/5 estrelas`, px + 114, py + 86);

      p.board.forEach((slot, sIdx) => {
        const col = COLORS[slot.card.color];
        const mx = px + 34 + sIdx * 68;
        const my = py + 124;
        ctx.fillStyle = col.fill;
        roundRect(ctx, mx, my, 58, 56, 12);
        ctx.fill();
        ctx.strokeStyle = slot.marked ? '#F59E0B' : col.border;
        ctx.lineWidth = slot.marked ? 4 : 2;
        ctx.stroke();
        ctx.font = '700 30px "Fredoka", sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText(String(slot.card.number), mx + 29, my + 29);
      });
    });

    // Drawn cards summary row
    const hy = y + 706;
    ctx.font = '700 18px "Nunito", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#64748B';
    ctx.fillText(`CARTAS SORTEADAS (${state.history.length})`, cx, hy);
    const shown = state.history.slice(-16);
    const mw = 42;
    const mg = 7;
    const totalW = shown.length * mw + Math.max(0, shown.length - 1) * mg;
    const startH = cx - totalW / 2;
    shown.forEach((e, i) => {
      const col = COLORS[e.card.color];
      const mx = startH + i * (mw + mg);
      ctx.fillStyle = col.fill;
      roundRect(ctx, mx, hy + 18, mw, 44, 9);
      ctx.fill();
      ctx.strokeStyle = col.border;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '700 22px "Fredoka", sans-serif';
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(String(e.card.number), mx + mw / 2, hy + 41);
    });

    state.particles.render(ctx);
    ctx.restore();
  }

  private drawPausedOverlay(ctx: CanvasRenderingContext2D, w = STAGE_WIDTH, h = STAGE_HEIGHT): void {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 23, 42, 0.36)';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#FFFDF5';
    roundRect(ctx, w / 2 - 180, h / 2 - 58, 360, 116, 30);
    ctx.fill();
    ctx.strokeStyle = '#F59E0B';
    ctx.lineWidth = 6;
    ctx.stroke();

    ctx.font = '700 48px "Fredoka", sans-serif';
    ctx.fillStyle = '#3B2305';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PAUSADO', w / 2, h / 2 + 2);
    ctx.restore();
  }
}

function drawColorShape(
  ctx: CanvasRenderingContext2D,
  shape: 'circle' | 'diamond' | 'star' | 'triangle' | 'hex',
  cx: number,
  cy: number,
  r: number
): void {
  ctx.beginPath();
  if (shape === 'circle') {
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
  } else if (shape === 'diamond') {
    ctx.moveTo(cx, cy - r * 1.05);
    ctx.lineTo(cx + r * 0.95, cy);
    ctx.lineTo(cx, cy + r * 1.05);
    ctx.lineTo(cx - r * 0.95, cy);
    ctx.closePath();
  } else if (shape === 'star') {
    drawMiniStar(ctx, cx, cy, r * 1.08, r * 0.52);
  } else if (shape === 'triangle') {
    ctx.moveTo(cx, cy - r);
    ctx.lineTo(cx + r, cy + r * 0.8);
    ctx.lineTo(cx - r, cy + r * 0.8);
    ctx.closePath();
  } else {
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i - Math.PI / 6;
      const px = cx + Math.cos(a) * r;
      const py = cy + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}
