import { BoardSlot, Card, Player } from './types';

export interface MatchResult {
  playerId: number;
  slotIndex: number;
  card: Card;
}

export class MatchChecker {
  /**
   * Strict match rule: BOTH number AND color must match identically.
   * Matching only the number OR only the color does NOT count.
   * Already-marked slots cannot be marked again.
   */
  public static isExactMatch(slot: BoardSlot, drawnCard: Card): boolean {
    if (slot.marked) return false;
    return slot.card.number === drawnCard.number && slot.card.color === drawnCard.color;
  }

  public static findMatches(players: Player[], drawnCard: Card): MatchResult[] {
    const matches: MatchResult[] = [];
    for (const player of players) {
      for (const slot of player.board) {
        if (MatchChecker.isExactMatch(slot, drawnCard)) {
          matches.push({
            playerId: player.id,
            slotIndex: slot.index,
            card: slot.card,
          });
        }
      }
    }
    return matches;
  }
}
