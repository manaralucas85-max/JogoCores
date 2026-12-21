import { Card } from './types';

export class CardShuffler {
  /**
   * Fisher-Yates unbiased shuffle for the 25-card deck.
   */
  public static shuffle(cards: Card[]): Card[] {
    const result = cards.map((c) => ({ ...c }));
    for (let i = result.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [result[i], result[j]] = [result[j], result[i]];
    }
    return result;
  }
}
