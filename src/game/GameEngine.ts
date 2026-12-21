import { CameraController } from './CameraController';
import { CardDeck } from './CardDeck';
import {
  COLORS,
  DEFAULT_SETTINGS,
  getStageDimensions,
  LAYOUT,
  SQUARE_LAYOUT,
} from './GameConfig';
import { MatchChecker } from './MatchChecker';
import { ParticleSystem } from './ParticleSystem';
import { PlayerManager } from './PlayerManager';
import { ProgressManager } from './ProgressManager';
import { SoundManager } from './SoundManager';
import { StageRenderer } from './StageRenderer';
import {
  AvatarId,
  Card,
  ExecutionMode,
  GamePhase,
  GameSettings,
  GameSnapshot,
  HistoryEntry,
  StageFormat,
  ThemeId,
} from './types';

export type SnapshotListener = (snapshot: GameSnapshot) => void;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;

  private playerManager = new PlayerManager();
  private cardDeck = new CardDeck();
  private sound = new SoundManager();
  private camera = new CameraController();
  private particles = new ParticleSystem();
  private renderer = new StageRenderer();

  private settings: GameSettings = { ...DEFAULT_SETTINGS };
  private phase: GamePhase = 'INTRO';
  private paused = false;
  private isRecording = false;

  private time = 0;
  private phaseTime = 0;
  private round = 0;
  private currentCard: Card | null = null;
  private history: HistoryEntry[] = [];
  private winners: number[] = [];
  private isTie = false;
  private lastMatchedPlayerIds: number[] = [];

  private shuffleAnim = 0;
  private drawAnim = 0;
  private cardFocusScale = 1;
  private missIndicator = 0;
  private confettiTimer = 0;
  private matchCheckedThisRound = false;
  private drawSoundPlayed = false;
  private revealSoundPlayed = false;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private lastSnapshotEmit = 0;
  private listeners: Set<SnapshotListener> = new Set();

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D canvas context');
    }
    this.ctx = context;

    this.sound.configure({
      soundEnabled: this.settings.soundEnabled,
      musicEnabled: this.settings.musicEnabled,
      narrationEnabled: this.settings.narrationEnabled,
      volume: this.settings.volume,
    });
  }

  public startLoop(): void {
    if (this.rafId !== null) return;
    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastTimestamp) / 1000));
      this.lastTimestamp = now;
      this.update(rawDt);
      this.render();
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
    this.emitSnapshot(true);
  }

  public stopLoop(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
  }

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => this.listeners.delete(listener);
  }

  public getAudioStream(): MediaStream | null {
    return this.sound.getAudioStream();
  }

  public setRecordingFlag(recording: boolean): void {
    this.isRecording = recording;
  }

  public getSettings(): GameSettings {
    return { ...this.settings };
  }

  public updateSettings(partial: Partial<GameSettings>): void {
    this.settings = { ...this.settings, ...partial };
    this.sound.configure({
      soundEnabled: this.settings.soundEnabled,
      musicEnabled: this.settings.musicEnabled,
      narrationEnabled: this.settings.narrationEnabled,
      volume: this.settings.volume,
    });
    this.emitSnapshot(true);
  }

  public setTheme(theme: ThemeId): void {
    this.updateSettings({ theme });
  }

  public setMode(mode: ExecutionMode): void {
    this.updateSettings({ mode });
  }

  public setStageFormat(stageFormat: StageFormat): void {
    if (this.settings.stageFormat === stageFormat) return;
    this.settings = { ...this.settings, stageFormat };
    const dims = getStageDimensions(stageFormat);
    this.canvas.width = dims.w;
    this.canvas.height = dims.h;
    const isSquare = stageFormat === 'instagram2p';
    this.playerManager.setActiveCount(isSquare ? 2 : 4);
    this.camera.setStageSize(dims.w, dims.h, isSquare ? SQUARE_LAYOUT.deckCenter.y : 500);
    this.particles.clear();
    this.cardDeck.reset();
    this.playerManager.resetMarks();
    this.history = [];
    this.winners = [];
    this.isTie = false;
    this.lastMatchedPlayerIds = [];
    this.currentCard = null;
    this.round = 0;
    this.paused = false;
    this.missIndicator = 0;
    this.enterPhase('INTRO');
    this.emitSnapshot(true);
  }

  public setPlayerName(id: number, name: string): void {
    this.playerManager.setPlayerName(id, name);
    this.emitSnapshot(true);
  }

  public setPlayerAvatar(id: number, avatar: AvatarId): void {
    this.playerManager.setPlayerAvatar(id, avatar);
    this.emitSnapshot(true);
  }

  /**
   * Starts a brand-new automated or manual match (with fresh shuffle).
   */
  public startMatch(regenerateBoards = false): void {
    this.sound.unlock();
    if (regenerateBoards) {
      this.playerManager.regenerateBoards();
    } else {
      this.playerManager.resetMarks();
    }
    this.cardDeck.reset();
    this.particles.clear();
    this.history = [];
    this.winners = [];
    this.isTie = false;
    this.lastMatchedPlayerIds = [];
    this.currentCard = null;
    this.round = 0;
    this.paused = false;
    this.missIndicator = 0;
    this.shuffleAnim = 0;
    this.drawAnim = 0;
    this.matchCheckedThisRound = false;
    this.camera.focusDeck();

    this.enterPhase('SHUFFLING');
    this.sound.playShuffle();
    this.sound.speak('Embaralhando as cartas! Vai começar a Batalha dos Números e Cores!');
    this.emitSnapshot(true);
  }

  public generateNewBoards(): void {
    this.sound.unlock();
    this.playerManager.regenerateBoards();
    this.cardDeck.reset();
    this.particles.clear();
    this.history = [];
    this.winners = [];
    this.isTie = false;
    this.lastMatchedPlayerIds = [];
    this.currentCard = null;
    this.round = 0;
    this.paused = false;
    this.missIndicator = 0;
    this.camera.focusOverview();
    this.enterPhase('IDLE_READY');
    this.emitSnapshot(true);
  }

  public reshuffleDeck(): void {
    this.sound.unlock();
    if (this.phase === 'INTRO' || this.phase === 'VICTORY') {
      this.startMatch(false);
      return;
    }
    this.cardDeck.shuffleRemaining();
    this.shuffleAnim = 0;
    this.sound.playShuffle();
    this.enterPhase('SHUFFLING');
    this.emitSnapshot(true);
  }

  public togglePause(): void {
    if (this.phase === 'INTRO' || this.phase === 'VICTORY') return;
    this.paused = !this.paused;
    this.emitSnapshot(true);
  }

  public pause(): void {
    if (this.phase === 'INTRO' || this.phase === 'VICTORY') return;
    this.paused = true;
    this.emitSnapshot(true);
  }

  public resume(): void {
    this.paused = false;
    this.emitSnapshot(true);
  }

  public advanceManualRound(): void {
    this.sound.unlock();
    if (this.phase === 'INTRO') {
      this.startMatch(false);
      return;
    }
    if (this.phase === 'VICTORY') return;
    this.paused = false;
    this.beginNextDraw();
  }

  public returnToIntro(): void {
    this.particles.clear();
    this.camera.focusOverview();
    this.paused = false;
    this.enterPhase('INTRO');
    this.emitSnapshot(true);
  }

  private enterPhase(next: GamePhase): void {
    this.phase = next;
    this.phaseTime = 0;
  }

  private beginNextDraw(): void {
    this.playerManager.clearRoundFlags();
    this.lastMatchedPlayerIds = [];
    this.missIndicator = 0;
    this.matchCheckedThisRound = false;
    this.drawSoundPlayed = false;
    this.revealSoundPlayed = false;

    const nextCard = this.cardDeck.drawNext();
    if (!nextCard) {
      // Deck exhausted safeguard: declare leader(s) winner
      const maxProg = ProgressManager.getLeaderProgress(this.playerManager.getPlayers());
      const topIds = this.playerManager
        .getPlayers()
        .filter((p) => p.progress === maxProg)
        .map((p) => p.id);
      this.finishWithWinners(topIds);
      return;
    }

    this.round += 1;
    this.currentCard = nextCard;
    this.drawAnim = 0;
    this.cardFocusScale = 1.08;
    this.camera.focusDeck();
    this.enterPhase('DRAWING');
    this.emitSnapshot(true);
  }

  private performMatchCheck(): void {
    if (!this.currentCard || this.matchCheckedThisRound) return;
    this.matchCheckedThisRound = true;

    const players = this.playerManager.getPlayers();
    const matches = MatchChecker.findMatches(players, this.currentCard);
    const matchedPlayerIds: number[] = [];

    if (matches.length > 0) {
      this.sound.playHit();
      this.sound.playMark();
      this.camera.triggerShake(7, 0.24);

      const isSquare = this.settings.stageFormat === 'instagram2p';
      for (const m of matches) {
        this.playerManager.markSlot(m.playerId, m.slotIndex);
        matchedPlayerIds.push(m.playerId);

        const p = this.playerManager.getPlayer(m.playerId);
        if (p) {
          let sx = 0;
          let sy = 0;
          if (isSquare) {
            const rect = SQUARE_LAYOUT.playerBoards[m.playerId] || SQUARE_LAYOUT.playerBoards[0];
            sx = rect.x + 28 + m.slotIndex * 178 + 80;
            sy = rect.y + 92 + 74;
          } else {
            sx = p.quadrant.x + 28 + m.slotIndex * 131 + 58;
            sy = p.quadrant.y + 124 + 100;
          }
          this.particles.spawnStarBurst(sx, sy, 20);
          this.particles.spawnFloatingText(sx, sy - 42, '+1 ★', '#FFD43B', 0.92);
        }
      }

      // Curious mood for non-matching players
      for (const p of players) {
        if (!matchedPlayerIds.includes(p.id)) {
          p.mood = ProgressManager.isAlmostWinning(p) ? 'almost_winning' : 'waiting';
        }
      }

      if (matches.length === 1) {
        const winner = this.playerManager.getPlayer(matches[0].playerId);
        if (winner) {
          if (isSquare) {
            const rect = SQUARE_LAYOUT.playerBoards[winner.id] || SQUARE_LAYOUT.playerBoards[0];
            this.camera.focusPoint(rect.x + rect.w / 2, rect.y + rect.h / 2, 1.04);
          } else {
            this.camera.focusPoint(
              winner.quadrant.x + winner.quadrant.w / 2,
              winner.quadrant.y + winner.quadrant.h / 2,
              1.05
            );
          }
          this.sound.speak(`${winner.name} acertou!`);
        }
      } else {
        this.camera.focusOverview();
        const names = matchedPlayerIds
          .map((id) => this.playerManager.getPlayer(id)?.name || '')
          .join(' e ');
        this.sound.speak(`${names} acertaram!`);
      }
      this.sound.playCheer();
    } else {
      // Nobody matched!
      this.missIndicator = 1;
      this.sound.playMiss();
      this.camera.focusOverview();
      for (const p of players) {
        p.mood = 'curious';
        p.moodTimer = 1.6;
      }
    }

    this.lastMatchedPlayerIds = matchedPlayerIds;
    this.history.push({
      round: this.round,
      card: { ...this.currentCard },
      matchedPlayerIds,
    });

    const winners = ProgressManager.getWinners(players);
    if (winners.length > 0) {
      // Short dramatic pause before victory finale
      this.winners = winners;
      this.isTie = winners.length > 1;
    }

    this.emitSnapshot(true);
  }

  private finishWithWinners(winnerIds: number[]): void {
    this.winners = winnerIds;
    this.isTie = winnerIds.length > 1;
    this.sound.playVictory();
    const dims = getStageDimensions(this.settings.stageFormat);
    this.particles.spawnConfettiRain(dims.w, 100);
    this.confettiTimer = 0;

    for (const p of this.playerManager.getPlayers()) {
      p.mood = winnerIds.includes(p.id) ? 'victory' : 'waiting';
    }

    if (this.isTie) {
      const names = winnerIds.map((id) => this.playerManager.getPlayer(id)?.name || '').join(' e ');
      this.sound.speak(`Empate incrível entre ${names}!`);
    } else {
      const name = this.playerManager.getPlayer(winnerIds[0])?.name || '';
      this.sound.speak(`Parabéns ${name}! Você venceu a Batalha dos Números e Cores!`);
    }

    this.camera.focusOverview();
    this.enterPhase('VICTORY');
    this.emitSnapshot(true);
  }

  private update(rawDt: number): void {
    const speed = this.settings.animationSpeed;
    const dt = this.paused ? 0 : rawDt * speed;

    this.time += rawDt; // keeps subtle background sparkles alive
    this.camera.update(rawDt);
    this.particles.update(rawDt);

    // Update per-slot animations and player mood timers
    for (const p of this.playerManager.getPlayers()) {
      for (const slot of p.board) {
        if (slot.marked && slot.markAnim < 1) {
          slot.markAnim = Math.min(1, slot.markAnim + rawDt * 3.4);
        }
        if (slot.pulseTime > 0) {
          slot.pulseTime = Math.max(0, slot.pulseTime - rawDt * 1.9);
        }
      }

      if (p.moodTimer > 0 && this.phase !== 'VICTORY') {
        p.moodTimer -= dt;
        if (p.moodTimer <= 0) {
          p.mood = ProgressManager.isAlmostWinning(p) ? 'almost_winning' : 'waiting';
        }
      }
    }

    if (this.paused) return;

    this.phaseTime += dt;

    if (this.phase === 'SHUFFLING') {
      this.shuffleAnim = Math.min(1, this.phaseTime / 1.15);
      if (this.shuffleAnim >= 1) {
        if (this.settings.mode === 'manual') {
          this.camera.focusOverview();
          this.enterPhase('IDLE_READY');
          this.emitSnapshot(true);
        } else {
          this.beginNextDraw();
        }
      }
    } else if (this.phase === 'DRAWING') {
      if (!this.drawSoundPlayed) {
        this.drawSoundPlayed = true;
        this.sound.playDraw();
        this.sound.playSuspense();
      }
      const drawDuration = 0.88;
      this.drawAnim = Math.min(1, this.phaseTime / drawDuration);
      if (this.drawAnim >= 1) {
        this.enterPhase('REVEALING');
      }
    } else if (this.phase === 'REVEALING') {
      if (!this.revealSoundPlayed && this.currentCard) {
        this.revealSoundPlayed = true;
        const col = COLORS[this.currentCard.color];
        const dc = this.settings.stageFormat === 'instagram2p' ? SQUARE_LAYOUT.deckCenter : LAYOUT.deckCenter;
        this.sound.playReveal();
        this.particles.spawnBurst(dc.x, dc.y - 20, col.fill, 26);
        this.sound.speak(`${this.currentCard.number} ${col.label.toLowerCase()}!`);
      }
      this.cardFocusScale = 1 + Math.sin(this.phaseTime * 5) * 0.03;
      const revealDur = Math.max(0.65, this.settings.revealDurationMs / 1000);
      if (this.phaseTime >= revealDur) {
        this.enterPhase('CHECKING');
      }
    } else if (this.phase === 'CHECKING') {
      this.performMatchCheck();
      if (this.phaseTime >= 0.85) {
        if (this.winners.length > 0) {
          this.finishWithWinners(this.winners);
        } else {
          this.camera.focusOverview();
          this.enterPhase('WAIT_NEXT');
        }
      }
    } else if (this.phase === 'WAIT_NEXT') {
      const waitDur = Math.max(0.45, (this.settings.roundDurationMs - this.settings.revealDurationMs) / 1000 + 0.55);
      if (this.missIndicator > 0 && this.phaseTime > waitDur * 0.65) {
        this.missIndicator = Math.max(0, 1 - (this.phaseTime - waitDur * 0.65) / 0.35);
      }

      if (this.settings.mode !== 'manual' && this.phaseTime >= waitDur) {
        this.beginNextDraw();
      }
    } else if (this.phase === 'VICTORY') {
      this.confettiTimer += rawDt;
      if (this.confettiTimer >= 0.32) {
        this.confettiTimer = 0;
        const dims = getStageDimensions(this.settings.stageFormat);
        this.particles.spawnConfettiRain(dims.w, 16);
      }
    }

    // Periodic UI snapshot sync (throttled)
    if (performance.now() - this.lastSnapshotEmit > 250) {
      this.emitSnapshot(false);
    }
  }

  private render(): void {
    this.renderer.render(
      this.ctx,
      {
        phase: this.phase,
        paused: this.paused,
        time: this.time,
        phaseTime: this.phaseTime,
        round: this.round,
        remainingCards: this.cardDeck.getRemainingCount(),
        totalCards: this.cardDeck.getTotalCount(),
        players: this.playerManager.getPlayers(),
        currentCard: this.currentCard,
        history: this.history,
        winners: this.winners,
        isTie: this.isTie,
        lastMatchedPlayerIds: this.lastMatchedPlayerIds,
        themeId: this.settings.theme,
        shuffleAnim: this.shuffleAnim,
        drawAnim: this.drawAnim,
        cardFocusScale: this.cardFocusScale,
        missIndicator: this.missIndicator,
        particles: this.particles,
        isRecording: this.isRecording,
        stageFormat: this.settings.stageFormat,
      },
      (c) => this.camera.apply(c)
    );
  }

  public getSnapshot(): GameSnapshot {
    return {
      phase: this.phase,
      paused: this.paused,
      round: this.round,
      remainingCards: this.cardDeck.getRemainingCount(),
      totalCards: this.cardDeck.getTotalCount(),
      players: this.playerManager.getPlayers().map((p) => ({
        id: p.id,
        name: p.name,
        avatar: p.avatar,
        progress: p.progress,
        themeColor: p.themeColor,
        lastRoundMatched: p.lastRoundMatched,
        board: p.board.map((s) => ({
          number: s.card.number,
          color: s.card.color,
          marked: s.marked,
        })),
      })),
      currentCard: this.currentCard ? { ...this.currentCard } : null,
      history: this.history.map((h) => ({ ...h, card: { ...h.card } })),
      winners: [...this.winners],
      isTie: this.isTie,
      lastMatchedPlayerIds: [...this.lastMatchedPlayerIds],
      settings: { ...this.settings },
    };
  }

  private emitSnapshot(force: boolean): void {
    if (!force && performance.now() - this.lastSnapshotEmit < 200) return;
    this.lastSnapshotEmit = performance.now();
    const snap = this.getSnapshot();
    this.listeners.forEach((fn) => fn(snap));
  }

  public dispose(): void {
    this.stopLoop();
    this.sound.dispose();
  }
}
