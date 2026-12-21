import { CARD_NUMBERS, COLOR_ORDER } from './GameConfig';
import { CardShuffler } from './CardShuffler';
import { Card } from './types';

export class CardDeck {
  private cards: Card[] = [];
  private drawnIds: Set<string> = new Set();

  constructor() {
    this.reset();
  }

  /**
   * Builds all 25 unique combinations (5 numbers x 5 colors) and shuffles them.
   */
  public reset(): void {
    const fresh: Card[] = [];
    for (const color of COLOR_ORDER) {
      for (const number of CARD_NUMBERS) {
        fresh.push({
          id: `${number}_${color}`,
          number,
          color,
          drawn: false,
        });
      }
    }
    this.cards = CardShuffler.shuffle(fresh);
    this.drawnIds.clear();
  }

  public shuffleRemaining(): void {
    const remaining = this.cards.filter((c) => !c.drawn);
    const drawn = this.cards.filter((c) => c.drawn);
    this.cards = [...drawn, ...CardShuffler.shuffle(remaining)];
  }

  public drawNext(): Card | null {
    const next = this.cards.find((c) => !c.drawn && !this.drawnIds.has(c.id));
    if (!next) return null;
    next.drawn = true;
    this.drawnIds.add(next.id);
    return { ...next };
  }

  public getRemainingCount(): number {
    return this.cards.filter((c) => !c.drawn).length;
  }

  public getTotalCount(): number {
    return this.cards.length;
  }

  public getDrawnCount(): number {
    return this.drawnIds.size;
  }
}
