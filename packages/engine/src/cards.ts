export type Suit = 'espadas' | 'copas' | 'ouros' | 'paus';

export type Rank = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12 | 13;

export interface NaturalCard {
  readonly id: string;
  readonly kind: 'natural';
  readonly rank: Rank;
  readonly suit: Suit;
}

export interface JokerCard {
  readonly id: string;
  readonly kind: 'joker';
}

export type Card = NaturalCard | JokerCard;

export const SUITS: readonly Suit[] = ['espadas', 'copas', 'ouros', 'paus'];

export const RANKS: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];

const RANK_LABELS: Readonly<Record<Rank, string>> = {
  1: 'A',
  2: '2',
  3: '3',
  4: '4',
  5: '5',
  6: '6',
  7: '7',
  8: '8',
  9: '9',
  10: '10',
  11: 'J',
  12: 'Q',
  13: 'K',
};

const SUIT_SYMBOLS: Readonly<Record<Suit, string>> = {
  espadas: '♠',
  copas: '♥',
  ouros: '♦',
  paus: '♣',
};

export const isJoker = (card: Card): card is JokerCard => card.kind === 'joker';

export const isNatural = (card: Card): card is NaturalCard => card.kind === 'natural';

export const isRed = (suit: Suit): boolean => suit === 'copas' || suit === 'ouros';

/** O 2 e o curinga são coringas em todas as variantes implementadas. */
export const isWildCard = (card: Card): boolean => {
  if (isJoker(card)) return true;
  return card.rank === 2;
};

export const isRedThree = (card: Card): boolean =>
  isNatural(card) && card.rank === 3 && isRed(card.suit);

export const isBlackThree = (card: Card): boolean =>
  isNatural(card) && card.rank === 3 && !isRed(card.suit);

export const rankLabel = (rank: Rank): string => RANK_LABELS[rank];

export const suitSymbol = (suit: Suit): string => SUIT_SYMBOLS[suit];

export const cardLabel = (card: Card): string => {
  if (isJoker(card)) return 'Curinga';
  return `${rankLabel(card.rank)}${suitSymbol(card.suit)}`;
};

/** Dois baralhos de 52 cartas mais `jokers` curingas, com ids estáveis. */
export const createDeck = (jokers: number): Card[] => {
  const cards: Card[] = [];
  for (const deck of [0, 1]) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({ id: `${rank}-${suit}-${deck}`, kind: 'natural', rank, suit });
      }
    }
  }
  for (let index = 0; index < jokers; index += 1) {
    cards.push({ id: `joker-${index}`, kind: 'joker' });
  }
  return cards;
};

const SUIT_ORDER: Readonly<Record<Suit, number>> = { espadas: 0, copas: 1, paus: 2, ouros: 3 };

/** Ordena por naipe e depois por valor, com os coringas no fim. */
export const sortBySuit = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => suitSortKey(a) - suitSortKey(b));

/** Ordena por valor (Ás alto) e depois por naipe, com os coringas no fim. */
export const sortByRank = (cards: readonly Card[]): Card[] =>
  [...cards].sort((a, b) => rankSortKey(a) - rankSortKey(b));

const suitSortKey = (card: Card): number => {
  if (isJoker(card)) return 1000;
  if (card.rank === 2) return 900 + SUIT_ORDER[card.suit];
  const rank = card.rank === 1 ? 14 : card.rank;
  return SUIT_ORDER[card.suit] * 20 + rank;
};

const rankSortKey = (card: Card): number => {
  if (isJoker(card)) return 1000;
  if (card.rank === 2) return 900 + SUIT_ORDER[card.suit];
  const rank = card.rank === 1 ? 14 : card.rank;
  return rank * 10 + SUIT_ORDER[card.suit];
};
