import {
  createDeck,
  isBlackThree,
  isJoker,
  isNatural,
  isRedThree,
  isWildCard,
  type Card,
} from './cards.js';
import { analyzeMeld, canastraOf, type MeldShape } from './melds.js';
import { shuffle } from './rng.js';
import { scoreHand, type HandResult } from './scoring.js';
import { getVariant, type CanastraType, type VariantConfig, type VariantId } from './variants.js';

export type GameMode = 'duplas' | 'individual';

export type Phase = 'comprar' | 'jogar' | 'fim-da-mao' | 'fim-de-jogo';

export interface Meld {
  readonly id: string;
  readonly cards: readonly Card[];
}

export interface PlayerState {
  readonly name: string;
  readonly isBot: boolean;
  readonly hand: readonly Card[];
}

export interface TeamState {
  readonly melds: readonly Meld[];
  readonly redThrees: readonly Card[];
  readonly mortoTaken: boolean;
}

export type GameEvent =
  | { readonly type: 'comprou'; readonly player: number }
  | { readonly type: 'pegou-lixo'; readonly player: number; readonly cards: number }
  | { readonly type: 'baixou'; readonly player: number; readonly cards: number }
  | { readonly type: 'descartou'; readonly player: number; readonly card: Card }
  | { readonly type: 'pegou-morto'; readonly player: number }
  | { readonly type: 'tres-vermelho'; readonly player: number }
  | { readonly type: 'bateu'; readonly player: number }
  | { readonly type: 'monte-acabou' };

export interface GameState {
  readonly variantId: VariantId;
  readonly mode: GameMode;
  readonly rngState: number;
  readonly players: readonly PlayerState[];
  readonly teams: readonly TeamState[];
  readonly stock: readonly Card[];
  readonly discard: readonly Card[];
  readonly mortos: readonly (readonly Card[])[];
  readonly currentPlayer: number;
  readonly dealer: number;
  readonly phase: Phase;
  readonly handNumber: number;
  readonly scores: readonly number[];
  readonly history: readonly HandResult[];
  readonly nextMeldId: number;
  readonly events: readonly GameEvent[];
}

export interface NewMeldInput {
  readonly cardIds: readonly string[];
}

export interface AdditionInput {
  readonly meldId: string;
  readonly cardIds: readonly string[];
}

export type Action =
  | { readonly type: 'comprar' }
  | {
      readonly type: 'pegar-lixo';
      /** Cartas da mão que formam jogo com a carta do topo. */
      readonly cardIds: readonly string[];
      /** Jogo da dupla onde a carta do topo entra (variantes que permitem). */
      readonly meldId?: string;
      /** Jogos baixados junto, para alcançar o mínimo de abertura. */
      readonly extraMelds?: readonly NewMeldInput[];
    }
  | {
      readonly type: 'baixar';
      readonly newMelds: readonly NewMeldInput[];
      readonly additions: readonly AdditionInput[];
    }
  | { readonly type: 'descartar'; readonly cardId: string };

export type ActionResult =
  | { readonly ok: true; readonly state: GameState }
  | { readonly ok: false; readonly error: string };

export interface NewGameOptions {
  readonly variantId: VariantId;
  readonly mode: GameMode;
  readonly playerNames: readonly string[];
  readonly humanSeats: readonly number[];
  readonly seed: number;
}

const fail = (error: string): ActionResult => ({ ok: false, error });

export const playerCount = (mode: GameMode): number => (mode === 'duplas' ? 4 : 2);

export const teamOf = (state: Pick<GameState, 'mode'>, player: number): number =>
  state.mode === 'duplas' ? player % 2 : player;

export const variantOf = (state: Pick<GameState, 'variantId'>): VariantConfig =>
  getVariant(state.variantId);

export const topOfDiscard = (state: GameState): Card | undefined => state.discard[state.discard.length - 1];

/** Cria a partida e já distribui a primeira mão. */
export const createGame = (options: NewGameOptions): GameState => {
  const count = playerCount(options.mode);
  const players: PlayerState[] = Array.from({ length: count }, (_, seat) => ({
    name: options.playerNames[seat] ?? `Jogador ${seat + 1}`,
    isBot: !options.humanSeats.includes(seat),
    hand: [],
  }));
  const teamCount = options.mode === 'duplas' ? 2 : count;
  const base: GameState = {
    variantId: options.variantId,
    mode: options.mode,
    rngState: options.seed >>> 0,
    players,
    teams: Array.from({ length: teamCount }, () => emptyTeam()),
    stock: [],
    discard: [],
    mortos: [],
    currentPlayer: 0,
    dealer: count - 1,
    phase: 'comprar',
    handNumber: 0,
    scores: Array.from({ length: teamCount }, () => 0),
    history: [],
    nextMeldId: 1,
    events: [],
  };
  return dealHand(base);
};

const emptyTeam = (): TeamState => ({ melds: [], redThrees: [], mortoTaken: false });

/** Distribui uma nova mão. O jogador depois de quem deu começa. */
export const dealHand = (state: GameState): GameState => {
  const variant = variantOf(state);
  const shuffled = shuffle(createDeck(variant.jokers), state.rngState);
  const deck = [...shuffled.items];
  const take = (amount: number): Card[] => deck.splice(0, amount);
  const players = state.players.map((player) => ({ ...player, hand: take(variant.handSize) }));
  const mortos = variant.morto ? state.teams.map(() => take(11)) : [];
  const firstDiscard = take(1);
  const dealer = (state.dealer + 1) % state.players.length;
  let next: GameState = {
    ...state,
    rngState: shuffled.state,
    players,
    teams: state.teams.map(() => emptyTeam()),
    stock: deck,
    discard: firstDiscard,
    mortos,
    dealer,
    currentPlayer: (dealer + 1) % state.players.length,
    phase: 'comprar',
    handNumber: state.handNumber + 1,
    events: [],
  };
  for (let seat = 0; seat < next.players.length; seat += 1) {
    next = settleRedThrees(next, seat);
  }
  return next;
};

/** Põe na mesa os 3 vermelhos da mão (quando a variante pede) e compra outras no lugar. */
const settleRedThrees = (state: GameState, player: number): GameState => {
  const variant = variantOf(state);
  if (variant.redThree === 'comum') return state;
  let current = state;
  for (let guard = 0; guard < 16; guard += 1) {
    const hand = current.players[player]?.hand ?? [];
    const redThrees = hand.filter(isRedThree);
    if (redThrees.length === 0) return current;
    const team = teamOf(current, player);
    const replacements = current.stock.slice(0, redThrees.length);
    current = {
      ...current,
      stock: current.stock.slice(redThrees.length),
      players: updateAt(current.players, player, (p) => ({
        ...p,
        hand: [...p.hand.filter((card) => !isRedThree(card)), ...replacements],
      })),
      teams: updateAt(current.teams, team, (t) => ({ ...t, redThrees: [...t.redThrees, ...redThrees] })),
      events: [...current.events, { type: 'tres-vermelho', player }],
    };
  }
  return current;
};

export const applyAction = (state: GameState, player: number, action: Action): ActionResult => {
  if (state.phase === 'fim-da-mao' || state.phase === 'fim-de-jogo') return fail('A mão já terminou.');
  if (player !== state.currentPlayer) return fail('Não é a sua vez.');
  switch (action.type) {
    case 'comprar':
      return drawFromStock(state, player);
    case 'pegar-lixo':
      return pickUpDiscard(state, player, action);
    case 'baixar':
      return layDown(state, player, action.newMelds, action.additions);
    case 'descartar':
      return discardCard(state, player, action.cardId);
  }
};

const drawFromStock = (state: GameState, player: number): ActionResult => {
  if (state.phase !== 'comprar') return fail('Você já comprou nesta vez.');
  let current = state;
  if (current.stock.length === 0) {
    const spareMorto = current.mortos.findIndex((morto, team) => morto.length > 0 && !current.teams[team]?.mortoTaken);
    const morto = current.mortos[spareMorto];
    // No buraco e na tranca, o morto que ninguém pegou vira o monte e a mão continua.
    if (!variantOf(current).morto || spareMorto < 0 || !morto) {
      return { ok: true, state: endHand({ ...current, events: [...current.events, { type: 'monte-acabou' }] }, null) };
    }
    current = {
      ...current,
      stock: morto,
      mortos: updateAt(current.mortos, spareMorto, () => []),
    };
  }
  const [card, ...rest] = current.stock;
  if (!card) return { ok: true, state: endHand(current, null) };
  const drawn: GameState = {
    ...current,
    stock: rest,
    players: updateAt(current.players, player, (p) => ({ ...p, hand: [...p.hand, card] })),
    phase: 'jogar',
    events: [...current.events, { type: 'comprou', player }],
  };
  const settled = settleRedThrees(drawn, player);
  const handBefore = current.players[player]?.hand.length ?? 0;
  const handAfter = settled.players[player]?.hand.length ?? 0;
  if (handAfter <= handBefore) {
    // O monte acabou enquanto o jogador repunha 3 vermelhos: a mão termina aqui.
    return { ok: true, state: endHand(withEvent(settled, { type: 'monte-acabou' }), null) };
  }
  return { ok: true, state: settled };
};

/** Motivo pelo qual o lixo está trancado para quem vai jogar, ou null. */
export const pileBlockReason = (state: GameState): string | null => {
  const variant = variantOf(state);
  const top = topOfDiscard(state);
  if (!top) return 'O lixo está vazio.';
  if (variant.blackThreeBlocksPile && isBlackThree(top)) return 'Lixo trancado pelo 3 preto.';
  if (variant.wildDiscardBlocksPile && isWildCard(top)) return 'Lixo trancado pelo coringa descartado.';
  return null;
};

/** Na uruguaia, o lixo fica congelado com coringa dentro ou enquanto a dupla não baixou. */
export const isPileFrozen = (state: GameState, player: number): boolean => {
  const variant = variantOf(state);
  if (!variant.pickup.freezes) return false;
  const team = state.teams[teamOf(state, player)];
  if (!team || team.melds.length === 0) return true;
  return state.discard.some(isWildCard);
};

const pickUpDiscard = (
  state: GameState,
  player: number,
  action: Extract<Action, { type: 'pegar-lixo' }>,
): ActionResult => {
  if (state.phase !== 'comprar') return fail('Você já comprou nesta vez.');
  const variant = variantOf(state);
  const blocked = pileBlockReason(state);
  if (blocked) return fail(blocked);
  const top = topOfDiscard(state);
  if (!top) return fail('O lixo está vazio.');
  const hand = state.players[player]?.hand ?? [];
  if (hand.length < variant.pickup.minHandSize) {
    return fail(`Precisa ter pelo menos ${variant.pickup.minHandSize} cartas na mão para pegar o lixo.`);
  }
  const chosen = pickCards(hand, action.cardIds);
  if (!chosen) return fail('Escolha cartas que estão na sua mão.');
  if (!variant.pickup.wildAllowed && chosen.some(isWildCard)) {
    return fail('Nesta variante não dá para usar coringa para pegar o lixo.');
  }
  if (isPileFrozen(state, player) && (chosen.length < 2 || chosen.some(isWildCard) || action.meldId)) {
    return fail('Lixo congelado: só pega com 2 cartas naturais iguais à do topo.');
  }
  const pileRest = state.discard.slice(0, -1);

  let withPile: GameState;
  if (action.meldId) {
    if (!variant.pickup.ontoExistingMeld) return fail('Aqui a carta do topo precisa formar jogo novo com cartas da mão.');
    withPile = {
      ...state,
      discard: [],
      players: updateAt(state.players, player, (p) => ({ ...p, hand: [...p.hand, top, ...pileRest] })),
    };
    const result = layDown(
      { ...withPile, phase: 'jogar' },
      player,
      action.extraMelds ?? [],
      [{ meldId: action.meldId, cardIds: [top.id, ...action.cardIds] }],
    );
    if (!result.ok) return result;
    return { ok: true, state: logPickup(result.state, player, state.discard.length) };
  }

  if (chosen.length < 2) return fail('Escolha 2 cartas da mão que formem jogo com a carta do topo.');
  const naturalsInChosen = chosen.filter((card) => !isWildCard(card)).length;
  if (naturalsInChosen < 1) return fail('Use pelo menos uma carta natural para pegar o lixo.');
  const shape = analyzeMeld([top, ...chosen], variant);
  if (!shape) return fail('A carta do topo não forma jogo com as cartas escolhidas.');
  withPile = {
    ...state,
    discard: [],
    players: updateAt(state.players, player, (p) => ({ ...p, hand: [...p.hand, top, ...pileRest] })),
    phase: 'jogar',
  };
  const result = layDown(
    withPile,
    player,
    [{ cardIds: [top.id, ...action.cardIds] }, ...(action.extraMelds ?? [])],
    [],
  );
  if (!result.ok) return result;
  return { ok: true, state: logPickup(result.state, player, state.discard.length) };
};

const logPickup = (state: GameState, player: number, cards: number): GameState => ({
  ...state,
  events: [...state.events, { type: 'pegou-lixo', player, cards }],
});

const pickCards = (hand: readonly Card[], ids: readonly string[]): Card[] | null => {
  if (new Set(ids).size !== ids.length) return null;
  const cards: Card[] = [];
  for (const id of ids) {
    const card = hand.find((candidate) => candidate.id === id);
    if (!card) return null;
    cards.push(card);
  }
  return cards;
};

/** Verifica se a dupla tem a canastra que a variante exige para bater. */
export const teamCanGoOut = (state: GameState, team: number): boolean => {
  const variant = variantOf(state);
  const teamState = state.teams[team];
  if (!teamState) return false;
  if (variant.morto && !teamState.mortoTaken) return false;
  return teamState.melds.some((meld) => meetsCanastraRequirement(meld, variant));
};

const meetsCanastraRequirement = (meld: Meld, variant: VariantConfig): boolean => {
  const shape = analyzeMeld(meld.cards, variant);
  if (!shape) return false;
  const canastra = canastraOf(shape, variant);
  if (!canastra) return false;
  const needed = variant.goOut.needsCanastra;
  if (needed === 'qualquer') return true;
  if (needed === 'real') return canastra.type === 'real';
  return canastra.type === 'limpa' || canastra.type === 'real';
};

const mortoAvailable = (state: GameState, team: number): boolean => {
  const variant = variantOf(state);
  if (!variant.morto) return false;
  const teamState = state.teams[team];
  const morto = state.mortos[team];
  return Boolean(teamState && !teamState.mortoTaken && morto && morto.length > 0);
};

const takeMorto = (state: GameState, player: number): GameState => {
  const team = teamOf(state, player);
  const morto = state.mortos[team] ?? [];
  const taken: GameState = {
    ...state,
    mortos: updateAt(state.mortos, team, () => []),
    teams: updateAt(state.teams, team, (t) => ({ ...t, mortoTaken: true })),
    players: updateAt(state.players, player, (p) => ({ ...p, hand: [...p.hand, ...morto] })),
    events: [...state.events, { type: 'pegou-morto', player }],
  };
  return settleRedThrees(taken, player);
};

const layDown = (
  state: GameState,
  player: number,
  newMelds: readonly NewMeldInput[],
  additions: readonly AdditionInput[],
): ActionResult => {
  if (state.phase !== 'jogar') return fail('Compre uma carta antes de baixar.');
  if (newMelds.length === 0 && additions.length === 0) return fail('Escolha um jogo para baixar.');
  const variant = variantOf(state);
  const hand = state.players[player]?.hand ?? [];
  const allIds = [...newMelds.flatMap((meld) => meld.cardIds), ...additions.flatMap((addition) => addition.cardIds)];
  const used = pickCards(hand, allIds);
  if (!used) return fail('Cada carta só pode ser usada uma vez, e precisa estar na mão.');

  const teamIndex = teamOf(state, player);
  const team = state.teams[teamIndex];
  if (!team) return fail('Dupla inválida.');

  const shapes: MeldShape[] = [];
  const createdMelds: Meld[] = [];
  let nextMeldId = state.nextMeldId;
  for (const input of newMelds) {
    const cards = pickCards(hand, input.cardIds) ?? [];
    const shape = analyzeMeld(cards, variant);
    if (!shape) return fail(`Jogo inválido: ${describeCards(cards)}.`);
    shapes.push(shape);
    createdMelds.push({ id: `m${nextMeldId}`, cards: shape.ordered });
    nextMeldId += 1;
  }

  let melds: Meld[] = [...team.melds];
  for (const addition of additions) {
    const index = melds.findIndex((meld) => meld.id === addition.meldId);
    const meld = melds[index];
    if (!meld) return fail('Esse jogo não é da sua dupla.');
    const cards = pickCards(hand, addition.cardIds) ?? [];
    const shape = analyzeMeld([...meld.cards, ...cards], variant);
    if (!shape) return fail(`${describeCards(cards)} não entra nesse jogo.`);
    melds = updateAt(melds, index, (m) => ({ ...m, cards: shape.ordered }));
  }
  melds = [...melds, ...createdMelds];

  if (variant.oneSetPerRank) {
    const ranks = melds
      .map((meld) => analyzeMeld(meld.cards, variant))
      .filter((shape): shape is MeldShape => shape !== null && shape.kind === 'trinca')
      .map((shape) => shape.rank);
    if (new Set(ranks).size !== ranks.length) {
      return fail('A dupla só pode ter um jogo de cada valor: junte as cartas ao jogo que já está na mesa.');
    }
  }

  if (team.melds.length === 0) {
    const openingError = checkOpening(state, teamIndex, melds, variant);
    if (openingError) return fail(openingError);
  }

  const remaining = hand.filter((card) => !allIds.includes(card.id));
  const afterLayDown: GameState = {
    ...state,
    nextMeldId,
    teams: updateAt(state.teams, teamIndex, (t) => ({ ...t, melds })),
    players: updateAt(state.players, player, (p) => ({ ...p, hand: remaining })),
    events: [...state.events, { type: 'baixou', player, cards: allIds.length }],
  };

  if (remaining.length >= 2) return { ok: true, state: afterLayDown };
  if (mortoAvailable(afterLayDown, teamIndex)) {
    if (remaining.length === 0) return { ok: true, state: takeMorto(afterLayDown, player) };
    return { ok: true, state: afterLayDown };
  }
  if (!teamCanGoOut(afterLayDown, teamIndex)) {
    return fail(goOutRequirementMessage(variant));
  }
  if (remaining.length === 0) {
    return { ok: true, state: endHand(withEvent(afterLayDown, { type: 'bateu', player }), player) };
  }
  return { ok: true, state: afterLayDown };
};

const checkOpening = (state: GameState, teamIndex: number, melds: readonly Meld[], variant: VariantConfig): string | null => {
  const minimum = variant.openingMinimum(state.scores[teamIndex] ?? 0);
  if (minimum <= 0) return null;
  const waiver = variant.canastraWaivesOpening;
  if (waiver) {
    const hasWaiver = melds.some((meld) => {
      const shape = analyzeMeld(meld.cards, variant);
      const canastra = shape ? canastraOf(shape, variant) : null;
      if (!canastra) return false;
      return waiver === 'qualquer' || canastra.type === waiver;
    });
    if (hasWaiver) return null;
  }
  const points = melds.reduce(
    (sum, meld) => sum + meld.cards.reduce((meldSum, card) => meldSum + variant.cardValue(card), 0),
    0,
  );
  if (points >= minimum) return null;
  return `Para abrir, a dupla precisa baixar ${minimum} pontos de uma vez (agora são ${points}).`;
};

export const goOutRequirementMessage = (variant: VariantConfig): string => {
  const canastra: Record<'qualquer' | 'limpa' | 'real', string> = {
    qualquer: 'uma canastra',
    limpa: 'uma canastra limpa',
    real: 'uma canastra real',
  };
  const morto = variant.morto ? ' e ter pego o morto' : '';
  return `Para ficar sem cartas, a dupla precisa de ${canastra[variant.goOut.needsCanastra]}${morto}. Guarde pelo menos 2 cartas.`;
};

const discardCard = (state: GameState, player: number, cardId: string): ActionResult => {
  if (state.phase !== 'jogar') return fail('Compre uma carta antes de descartar.');
  const hand = state.players[player]?.hand ?? [];
  const card = hand.find((candidate) => candidate.id === cardId);
  if (!card) return fail('Essa carta não está na sua mão.');
  const remaining = hand.filter((candidate) => candidate.id !== cardId);
  const teamIndex = teamOf(state, player);
  const discarded: GameState = {
    ...state,
    discard: [...state.discard, card],
    players: updateAt(state.players, player, (p) => ({ ...p, hand: remaining })),
    events: [...state.events, { type: 'descartou', player, card }],
  };
  const passTurn = (next: GameState): GameState => ({
    ...next,
    currentPlayer: (player + 1) % next.players.length,
    phase: 'comprar',
  });
  if (remaining.length > 0) return { ok: true, state: passTurn(discarded) };
  if (mortoAvailable(discarded, teamIndex)) return { ok: true, state: passTurn(takeMorto(discarded, player)) };
  if (!teamCanGoOut(discarded, teamIndex)) return fail(goOutRequirementMessage(variantOf(state)));
  return { ok: true, state: endHand(withEvent(discarded, { type: 'bateu', player }), player) };
};

const withEvent = (state: GameState, event: GameEvent): GameState => ({
  ...state,
  events: [...state.events, event],
});

const endHand = (state: GameState, wentOut: number | null): GameState => {
  const result = scoreHand(state, wentOut);
  const scores = state.scores.map((score, team) => score + (result.teams[team]?.total ?? 0));
  const variant = variantOf(state);
  const best = Math.max(...scores);
  const gameOver = best >= variant.target && scores.filter((score) => score === best).length === 1;
  return {
    ...state,
    scores,
    history: [...state.history, result],
    phase: gameOver ? 'fim-de-jogo' : 'fim-da-mao',
  };
};

/** Começa a próxima mão depois do placar. */
export const nextHand = (state: GameState): GameState => {
  if (state.phase !== 'fim-da-mao') return state;
  return dealHand(state);
};

export const winningTeam = (state: GameState): number | null => {
  if (state.phase !== 'fim-de-jogo') return null;
  const best = Math.max(...state.scores);
  return state.scores.indexOf(best);
};

export const describeCards = (cards: readonly Card[]): string =>
  cards
    .map((card) => {
      if (isJoker(card)) return 'curinga';
      if (!isNatural(card)) return '?';
      const labels: Record<number, string> = { 1: 'A', 11: 'J', 12: 'Q', 13: 'K' };
      return `${labels[card.rank] ?? String(card.rank)}`;
    })
    .join(' ');

export const canastraTypeOf = (meld: Meld, variant: VariantConfig): CanastraType | null => {
  const shape = analyzeMeld(meld.cards, variant);
  if (!shape) return null;
  return canastraOf(shape, variant)?.type ?? null;
};

const updateAt = <T>(items: readonly T[], index: number, update: (item: T) => T): T[] =>
  items.map((item, position) => (position === index ? update(item) : item));
