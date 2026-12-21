import { Player } from './types';

export class ProgressManager {
  public static updatePlayerProgress(player: Player): number {
    player.progress = player.board.filter((s) => s.marked).length;
    return player.progress;
  }

  public static getWinners(players: Player[]): number[] {
    return players.filter((p) => p.progress >= 5).map((p) => p.id);
  }

  public static getLeaderProgress(players: Player[]): number {
    return players.reduce((max, p) => Math.max(max, p.progress), 0);
  }

  public static isAlmostWinning(player: Player): boolean {
    return player.progress === 4;
  }
}
