import { isJoker, isNatural, type Card, type NaturalCard, type Rank, type Suit } from './cards.js';
import type { CanastraInfo, VariantConfig } from './variants.js';

export interface MeldShape {
  readonly kind: 'sequencia' | 'trinca';
  readonly suit: Suit | null;
  readonly rank: Rank | null;
  readonly length: number;
  readonly naturalCount: number;
  readonly wildCount: number;
  readonly jokerCount: number;
  /** Primeira e última posição da sequência (1 = Ás baixo, 14 = Ás alto). */
  readonly low: number;
  readonly high: number;
  /** Cartas na ordem em que aparecem na mesa, com os coringas nos buracos. */
  readonly ordered: readonly Card[];
}

interface Placement {
  readonly card: NaturalCard;
  readonly position: number;
}

/** Valida um jogo e devolve a melhor leitura dele (a com menos coringas), ou null. */
export const analyzeMeld = (cards: readonly Card[], variant: VariantConfig): MeldShape | null => {
  if (cards.length < 3) return null;
  return analyzeSequence(cards, variant) ?? analyzeSet(cards, variant);
};

const analyzeSet = (cards: readonly Card[], variant: VariantConfig): MeldShape | null => {
  if (variant.sets === 'nenhuma') return null;
  const naturals = cards.filter(isNatural).filter((card) => card.rank !== 2);
  const wilds = cards.filter((card) => isJoker(card) || (isNatural(card) && card.rank === 2));
  const first = naturals[0];
  if (!first || naturals.length < 2) return null;
  if (naturals.some((card) => card.rank !== first.rank)) return null;
  if (variant.sets === 'so-de-as' && first.rank !== 1) return null;
  if (first.rank === 3 && !variant.threesMeldable) return null;
  if (wilds.length > 0 && !variant.setsAllowWilds) return null;
  if (wilds.length > variant.maxWildsPerMeld) return null;
  return {
    kind: 'trinca',
    suit: null,
    rank: first.rank,
    length: cards.length,
    naturalCount: naturals.length,
    wildCount: wilds.length,
    jokerCount: wilds.filter(isJoker).length,
    low: first.rank,
    high: first.rank,
    ordered: [...naturals, ...wilds],
  };
};

const analyzeSequence = (cards: readonly Card[], variant: VariantConfig): MeldShape | null => {
  const rules = variant.sequences;
  if (!rules) return null;
  const jokers = cards.filter(isJoker);
  const naturals = cards.filter(isNatural);
  const deuces = naturals.filter((card) => card.rank === 2);
  const others = naturals.filter((card) => card.rank !== 2);
  const first = others[0];
  if (!first) return null;
  const suit = first.suit;
  if (others.some((card) => card.suit !== suit)) return null;
  if (!variant.threesMeldable && others.some((card) => card.rank === 3)) return null;

  let best: MeldShape | null = null;
  const deuceCount = deuces.length;
  for (let mask = 0; mask < 1 << deuceCount; mask += 1) {
    const naturalDeuces = deuces.filter((_, index) => (mask & (1 << index)) !== 0);
    const wildDeuces = deuces.filter((_, index) => (mask & (1 << index)) === 0);
    if (naturalDeuces.some((card) => card.suit !== suit)) continue;
    if (naturalDeuces.length > 0 && rules.lowest > 2) continue;
    const wilds: Card[] = [...wildDeuces, ...jokers];
    if (wilds.length > variant.maxWildsPerMeld) continue;
    const seqNaturals = [...others, ...naturalDeuces];
    if (seqNaturals.length < 2) continue;
    const shape = placeSequence(seqNaturals, wilds, suit, rules.lowest, rules.highest);
    if (!shape) continue;
    if (!best || shape.wildCount < best.wildCount) best = shape;
  }
  return best;
};

/** Tenta cada leitura possível dos Ases (baixo ou alto) e encaixa os coringas. */
const placeSequence = (
  naturals: readonly NaturalCard[],
  wilds: readonly Card[],
  suit: Suit,
  lowest: number,
  highest: number,
): MeldShape | null => {
  const aces = naturals.filter((card) => card.rank === 1);
  const rest = naturals.filter((card) => card.rank !== 1);
  for (let mask = 0; mask < 1 << aces.length; mask += 1) {
    const placements: Placement[] = [
      ...rest.map((card) => ({ card, position: card.rank })),
      ...aces.map((card, index) => ({ card, position: (mask & (1 << index)) !== 0 ? 14 : 1 })),
    ];
    const shape = fitPlacements(placements, wilds, suit, lowest, highest);
    if (shape) return shape;
  }
  return null;
};

const fitPlacements = (
  placements: readonly Placement[],
  wilds: readonly Card[],
  suit: Suit,
  lowest: number,
  highest: number,
): MeldShape | null => {
  const positions = placements.map((placement) => placement.position);
  if (new Set(positions).size !== positions.length) return null;
  if (positions.some((position) => position < lowest || position > highest)) return null;
  const min = Math.min(...positions);
  const max = Math.max(...positions);
  const span = max - min + 1;
  const gaps = span - placements.length;
  if (gaps > wilds.length) return null;
  const extra = wilds.length - gaps;
  const roomAbove = highest - max;
  const roomBelow = min - lowest;
  if (extra > roomAbove + roomBelow) return null;
  const above = Math.min(extra, roomAbove);
  const below = extra - above;
  const low = min - below;
  const high = max + above;

  const byPosition = new Map(placements.map((placement) => [placement.position, placement.card]));
  const spareWilds = [...wilds];
  const ordered: Card[] = [];
  for (let position = low; position <= high; position += 1) {
    const natural = byPosition.get(position);
    if (natural) {
      ordered.push(natural);
      continue;
    }
    const wild = spareWilds.shift();
    if (!wild) return null;
    ordered.push(wild);
  }
  return {
    kind: 'sequencia',
    suit,
    rank: null,
    length: ordered.length,
    naturalCount: placements.length,
    wildCount: wilds.length,
    jokerCount: wilds.filter(isJoker).length,
    low,
    high,
    ordered,
  };
};

/** Diz se o jogo é canastra e de que tipo, conforme a variante. */
export const canastraOf = (shape: MeldShape, variant: VariantConfig): CanastraInfo | null => {
  if (shape.length < 7) return null;
  const isAceSet = shape.kind === 'trinca' && shape.rank === 1;
  if (variant.id === 'tradicional') {
    if (shape.wildCount === 0) {
      return { type: shape.length === 7 ? 'real' : 'suja', length: shape.length, isAceSet };
    }
    return { type: shape.jokerCount > 0 ? 'limpa' : 'suja', length: shape.length, isAceSet };
  }
  return { type: shape.wildCount === 0 ? 'limpa' : 'suja', length: shape.length, isAceSet };
};
