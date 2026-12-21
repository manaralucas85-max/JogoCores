import { BoardGenerator } from './BoardGenerator';
import { DEFAULT_PLAYERS, LAYOUT } from './GameConfig';
import { ProgressManager } from './ProgressManager';
import { AvatarId, Player } from './types';

export class PlayerManager {
  private players: Player[] = [];
  private activeCount = 4;

  constructor() {
    this.players = DEFAULT_PLAYERS.map((cfg, idx) => ({
      id: cfg.id,
      name: cfg.name,
      avatar: cfg.avatar,
      themeColor: cfg.themeColor,
      themeColorDark: cfg.themeColorDark,
      themeColorLight: cfg.themeColorLight,
      board: [],
      markedCards: [],
      progress: 0,
      mood: 'waiting',
      moodTimer: 0,
      lastRoundMatched: false,
      quadrant: LAYOUT.playerQuadrants[idx],
    }));
    this.regenerateBoards();
  }

  public setActiveCount(count: 2 | 4): void {
    this.activeCount = count;
  }

  public getActiveCount(): number {
    return this.activeCount;
  }

  public getPlayers(): Player[] {
    return this.players.slice(0, this.activeCount);
  }

  public getAllPlayers(): Player[] {
    return this.players;
  }

  public getPlayer(id: number): Player | undefined {
    return this.players.find((p) => p.id === id);
  }

  public setPlayerName(id: number, name: string): void {
    const p = this.getPlayer(id);
    if (p) {
      p.name = name.trim().slice(0, 14) || DEFAULT_PLAYERS[id].name;
    }
  }

  public setPlayerAvatar(id: number, avatar: AvatarId): void {
    const p = this.getPlayer(id);
    if (p) {
      p.avatar = avatar;
    }
  }

  public regenerateBoards(): void {
    const boards = BoardGenerator.generateAllBoards(this.players.length);
    this.players.forEach((player, idx) => {
      player.board = boards[idx];
      player.markedCards = [];
      player.progress = 0;
      player.mood = 'waiting';
      player.moodTimer = 0;
      player.lastRoundMatched = false;
    });
  }

  public resetMarks(): void {
    this.players.forEach((player) => {
      player.board.forEach((slot) => {
        slot.marked = false;
        slot.markAnim = 0;
        slot.justMatched = false;
        slot.pulseTime = 0;
      });
      player.markedCards = [];
      player.progress = 0;
      player.mood = 'waiting';
      player.moodTimer = 0;
      player.lastRoundMatched = false;
    });
  }

  public clearRoundFlags(): void {
    this.players.forEach((player) => {
      player.lastRoundMatched = false;
      player.board.forEach((slot) => {
        slot.justMatched = false;
      });
    });
  }

  public markSlot(playerId: number, slotIndex: number): void {
    const player = this.getPlayer(playerId);
    if (!player) return;
    const slot = player.board[slotIndex];
    if (!slot || slot.marked) return;

    slot.marked = true;
    slot.markAnim = 0.01;
    slot.justMatched = true;
    slot.pulseTime = 1.0;
    player.markedCards.push(slot.card.id);
    player.lastRoundMatched = true;
    player.mood = 'celebrating';
    player.moodTimer = 2.0;
    ProgressManager.updatePlayerProgress(player);
  }
}
