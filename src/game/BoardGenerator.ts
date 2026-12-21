import { CARD_NUMBERS, COLOR_ORDER } from './GameConfig';
import { BoardSlot, Card, CardColorId } from './types';

function shuffleArray<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function boardSignature(slots: BoardSlot[]): string {
  return slots.map((s) => `${s.card.number}-${s.card.color}`).join('|');
}

export class BoardGenerator {
  /**
   * Generates a single player board of 5 slots:
   * - Each of the 5 colors appears EXACTLY ONCE (no repeated colors inside a board).
   * - Numbers 1..5 are sampled independently (repeats ARE allowed).
   */
  public static generateBoard(playerIndex: number): BoardSlot[] {
    const colors: CardColorId[] = shuffleArray(COLOR_ORDER);

    return colors.map((color, slotIndex) => {
      const number = CARD_NUMBERS[Math.floor(Math.random() * CARD_NUMBERS.length)];
      const card: Card = {
        id: `p${playerIndex}_s${slotIndex}_${number}_${color}`,
        number,
        color,
        drawn: false,
      };
      return {
        index: slotIndex,
        card,
        marked: false,
        markAnim: 0,
        justMatched: false,
        pulseTime: 0,
      };
    });
  }

  /**
   * Generates boards for all 4 players ensuring no two players receive
   * the exact same ordered combination of number+color pairs.
   */
  public static generateAllBoards(playerCount = 4): BoardSlot[][] {
    const boards: BoardSlot[][] = [];
    const seenSignatures = new Set<string>();

    for (let p = 0; p < playerCount; p++) {
      let attempt = 0;
      let board = BoardGenerator.generateBoard(p);
      let sig = boardSignature(board);

      while (seenSignatures.has(sig) && attempt < 40) {
        board = BoardGenerator.generateBoard(p);
        sig = boardSignature(board);
        attempt++;
      }

      seenSignatures.add(sig);
      boards.push(board);
    }

    return boards;
  }
}
