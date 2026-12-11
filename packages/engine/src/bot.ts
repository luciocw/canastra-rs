import { isBlackThree, isNatural, isWildCard, type Card, type NaturalCard } from './cards.js';
import {
  applyAction,
  canastraTypeOf,
  pileBlockReason,
  teamOf,
  topOfDiscard,
  variantOf,
  type Action,
  type AdditionInput,
  type GameState,
  type NewMeldInput,
} from './game.js';
import { analyzeMeld } from './melds.js';
import type { VariantConfig } from './variants.js';

/**
 * Escolhe a próxima ação de um bot. Heurísticas simples: pega o lixo quando
 * forma jogo, baixa o que tem pronto, guarda coringas e descarta a carta que
 * menos ajuda a dupla e mais atrapalha os adversários.
 */
export const chooseBotAction = (state: GameState, player: number): Action => {
  if (state.phase === 'comprar') return chooseDraw(state, player);
  const layDown = chooseLayDown(state, player);
  if (layDown) return layDown;
  return chooseDiscard(state, player);
};

const works = (state: GameState, player: number, action: Action): boolean => applyAction(state, player, action).ok;

const chooseDraw = (state: GameState, player: number): Action => {
  const draw: Action = { type: 'comprar' };
  if (pileBlockReason(state)) return draw;
  const top = topOfDiscard(state);
  if (!top) return draw;
  const variant = variantOf(state);
  const hand = state.players[player]?.hand ?? [];
  const team = state.teams[teamOf(state, player)];

  if (variant.pickup.ontoExistingMeld && team) {
    for (const meld of team.melds) {
      const action: Action = { type: 'pegar-lixo', cardIds: [], meldId: meld.id };
      if (works(state, player, action)) return action;
    }
  }

  const candidates: Card[][] = [];
  for (let i = 0; i < hand.length; i += 1) {
    for (let j = i + 1; j < hand.length; j += 1) {
      const a = hand[i];
      const b = hand[j];
      if (!a || !b) continue;
      if (!analyzeMeld([top, a, b], variant)) continue;
      candidates.push([a, b]);
    }
  }
  candidates.sort((x, y) => x.filter(isWildCard).length - y.filter(isWildCard).length);

  for (const pair of candidates) {
    const cardIds = pair.map((card) => card.id);
    const action: Action = { type: 'pegar-lixo', cardIds };
    if (works(state, player, action)) return action;
    const rest = hand.filter((card) => !cardIds.includes(card.id));
    const extraMelds = findMelds(rest, variant).map((ids) => ({ cardIds: ids }));
    if (extraMelds.length === 0) continue;
    const withExtras: Action = { type: 'pegar-lixo', cardIds, extraMelds };
    if (works(state, player, withExtras)) return withExtras;
  }
  return draw;
};

const chooseLayDown = (state: GameState, player: number): Action | null => {
  const variant = variantOf(state);
  const hand = state.players[player]?.hand ?? [];
  const team = state.teams[teamOf(state, player)];
  if (!team) return null;

  const additions: AdditionInput[] = [];
  const usedIds = new Set<string>();
  const needsReal = variant.goOut.needsCanastra === 'real';
  const hasReal = team.melds.some((meld) => canastraTypeOf(meld, variant) === 'real');
  // Na tradicional, coringa num jogo impede a canastra real; guarda até ter uma.
  const handIsSmall = needsReal && !hasReal ? hand.length <= 2 : hand.length <= 4;
  for (const meld of team.melds) {
    let cards: Card[] = [...meld.cards];
    const added: string[] = [];
    for (const card of hand) {
      if (usedIds.has(card.id)) continue;
      const isWild = isWildCard(card);
      const shape = analyzeMeld([...cards, card], variant);
      if (!shape) continue;
      const shapeWithoutWild = analyzeMeld(cards, variant);
      if (isWild && shape.wildCount > (shapeWithoutWild?.wildCount ?? 0)) {
        const completesCanastra = shape.length >= 7 && cards.length < 7;
        const wildAllowed = needsReal && !hasReal ? handIsSmall : completesCanastra || handIsSmall;
        if (!wildAllowed) continue;
      }
      cards = [...cards, card];
      added.push(card.id);
      usedIds.add(card.id);
    }
    if (added.length > 0) additions.push({ meldId: meld.id, cardIds: added });
  }

  const rest = hand.filter((card) => !usedIds.has(card.id));
  const newMelds: NewMeldInput[] = findMelds(rest, variant).map((ids) => ({ cardIds: ids }));

  const attempts: Array<{ newMelds: NewMeldInput[]; additions: AdditionInput[] }> = [];
  for (let keepMelds = newMelds.length; keepMelds >= 0; keepMelds -= 1) {
    for (let keepAdditions = additions.length; keepAdditions >= 0; keepAdditions -= 1) {
      attempts.push({ newMelds: newMelds.slice(0, keepMelds), additions: additions.slice(0, keepAdditions) });
    }
  }
  for (const attempt of attempts) {
    if (attempt.newMelds.length === 0 && attempt.additions.length === 0) continue;
    const action: Action = { type: 'baixar', newMelds: attempt.newMelds, additions: attempt.additions };
    if (works(state, player, action)) return action;
  }
  return null;
};

const chooseDiscard = (state: GameState, player: number): Action => {
  const variant = variantOf(state);
  const hand = state.players[player]?.hand ?? [];
  const ownTeam = teamOf(state, player);
  const opponentMelds = state.teams.filter((_, index) => index !== ownTeam).flatMap((team) => team.melds);
  const ownMelds = state.teams[ownTeam]?.melds ?? [];

  const scored = hand.map((card) => {
    let keep = variant.cardValue(card) / 5;
    if (isWildCard(card)) keep += 100;
    if (isBlackThree(card) && variant.blackThreeBlocksPile) keep -= 30;
    if (ownMelds.some((meld) => analyzeMeld([...meld.cards, card], variant))) keep += 40;
    if (opponentMelds.some((meld) => analyzeMeld([...meld.cards, card], variant))) keep += 25;
    if (isNatural(card)) {
      for (const other of hand) {
        if (other.id === card.id || !isNatural(other) || isWildCard(other)) continue;
        keep += affinity(card, other, variant);
      }
    }
    return { card, keep };
  });
  scored.sort((a, b) => a.keep - b.keep);
  for (const { card } of scored) {
    const action: Action = { type: 'descartar', cardId: card.id };
    if (works(state, player, action)) return action;
  }
  const fallback = hand[0];
  return { type: 'descartar', cardId: fallback?.id ?? '' };
};

const affinity = (card: NaturalCard, other: NaturalCard, variant: VariantConfig): number => {
  let score = 0;
  if (variant.sequences && card.suit === other.suit) {
    const distance = Math.min(Math.abs(card.rank - other.rank), Math.abs(rankHigh(card) - rankHigh(other)));
    if (distance === 0) score += 2;
    if (distance === 1) score += 12;
    if (distance === 2) score += 7;
  }
  if (variant.sets !== 'nenhuma' && card.rank === other.rank) {
    if (variant.sets === 'qualquer' || card.rank === 1) score += 10;
  }
  return score;
};

const rankHigh = (card: NaturalCard): number => (card.rank === 1 ? 14 : card.rank);

/** Acha jogos prontos na mão, sem repetir carta e sem gastar coringa à toa. */
export const findMelds = (cards: readonly Card[], variant: VariantConfig): string[][] => {
  const melds: string[][] = [];
  const used = new Set<string>();
  const naturals = cards.filter(isNatural).filter((card) => !isWildCard(card));

  if (variant.sequences) {
    const lowest = variant.sequences.lowest;
    const highest = variant.sequences.highest;
    const suits = new Set(naturals.map((card) => card.suit));
    for (const suit of suits) {
      const byPosition = new Map<number, NaturalCard>();
      for (const card of naturals) {
        if (card.suit !== suit || used.has(card.id)) continue;
        if (card.rank === 3 && !variant.threesMeldable) continue;
        const positions = card.rank === 1 ? [1, 14] : [card.rank];
        for (const position of positions) {
          if (position < lowest || position > highest) continue;
          if (!byPosition.has(position)) byPosition.set(position, card);
        }
      }
      let run: NaturalCard[] = [];
      const flush = (): void => {
        const unique = run.filter((card, index) => run.findIndex((other) => other.id === card.id) === index);
        if (unique.length >= 3 && analyzeMeld(unique, variant)) {
          melds.push(unique.map((card) => card.id));
          for (const card of unique) used.add(card.id);
        }
        run = [];
      };
      for (let position = lowest; position <= highest + 1; position += 1) {
        const card = byPosition.get(position);
        if (card && !used.has(card.id) && !run.some((other) => other.id === card.id)) {
          run.push(card);
          continue;
        }
        flush();
      }
    }
  }

  if (variant.sets !== 'nenhuma') {
    const byRank = new Map<number, NaturalCard[]>();
    for (const card of naturals) {
      if (used.has(card.id)) continue;
      byRank.set(card.rank, [...(byRank.get(card.rank) ?? []), card]);
    }
    const wilds = cards.filter(isWildCard).filter((card) => !used.has(card.id));
    for (const group of byRank.values()) {
      if (group.length >= 3 && analyzeMeld(group, variant)) {
        melds.push(group.map((card) => card.id));
        for (const card of group) used.add(card.id);
        continue;
      }
      const wild = wilds[0];
      if (variant.oneSetPerRank && group.length === 2 && wild && analyzeMeld([...group, wild], variant)) {
        wilds.shift();
        melds.push([...group, wild].map((card) => card.id));
        for (const card of group) used.add(card.id);
        used.add(wild.id);
      }
    }
  }
  return melds;
};
