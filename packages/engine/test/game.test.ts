import { describe, expect, it } from 'vitest';
import {
  VARIANT_IDS,
  applyAction,
  chooseBotAction,
  createGame,
  isRedThree,
  pileBlockReason,
  type Card,
  nextHand,
  playerCount,
  type GameMode,
  type GameState,
  type VariantId,
  type BotLevel,
  BOT_LEVELS,
  scoreHand,
  tablePoints,
} from '../src/index.js';

const playOut = (
  state: GameState,
  maxActions = 20000,
  levelOf: (player: number) => BotLevel = () => 'medio',
): { state: GameState; actions: number } => {
  let current = state;
  let actions = 0;
  while (current.phase !== 'fim-de-jogo' && actions < maxActions) {
    if (current.phase === 'fim-da-mao') {
      current = nextHand(current);
      continue;
    }
    const player = current.currentPlayer;
    const action = chooseBotAction(current, player, levelOf(player));
    const result = applyAction(current, player, action);
    if (!result.ok) throw new Error(`Bot fez jogada inválida (${action.type}): ${result.error}`);
    current = result.state;
    actions += 1;
  }
  return { state: current, actions };
};

const newGame = (variantId: VariantId, mode: GameMode, seed: number): GameState =>
  createGame({ variantId, mode, seed, humanSeats: [], playerNames: [] });

describe('distribuição', () => {
  it('dá a quantidade certa de cartas e separa os mortos', () => {
    const buraco = newGame('buraco', 'duplas', 1);
    expect(buraco.players.every((p) => p.hand.length === 11)).toBe(true);
    expect(buraco.mortos.map((m) => m.length)).toEqual([11, 11]);
    expect(buraco.stock.length + buraco.discard.length).toBe(108 - 44 - 22);
    const tradicional = newGame('tradicional', 'duplas', 1);
    expect(tradicional.players.every((p) => p.hand.length === 15)).toBe(true);
  });

  it('tira os 3 vermelhos da mão onde eles têm função', () => {
    for (let seed = 1; seed < 30; seed += 1) {
      const game = newGame('uruguaia', 'duplas', seed);
      expect(game.players.some((p) => p.hand.some(isRedThree))).toBe(false);
      expect(game.players.every((p) => p.hand.length === 11)).toBe(true);
    }
  });
});

describe('regras de turno', () => {
  it('não deixa descartar antes de comprar nem jogar fora da vez', () => {
    const game = newGame('so-com-2', 'duplas', 7);
    const card = game.players[game.currentPlayer]?.hand[0];
    expect(card).toBeDefined();
    if (!card) return;
    expect(applyAction(game, game.currentPlayer, { type: 'descartar', cardId: card.id }).ok).toBe(false);
    const other = (game.currentPlayer + 1) % 4;
    expect(applyAction(game, other, { type: 'comprar' }).ok).toBe(false);
  });

  it('o 3 preto no lixo tranca a compra do lixo', () => {
    const game = newGame('tranca', 'duplas', 3);
    const blackThree: Card = { id: 'tres-preto', kind: 'natural', rank: 3, suit: 'paus' };
    const blocked: GameState = { ...game, discard: [...game.discard, blackThree] };
    expect(pileBlockReason(blocked)).toContain('3 preto');
    const result = applyAction(blocked, blocked.currentPlayer, { type: 'pegar-lixo', cardIds: [] });
    expect(result.ok).toBe(false);
  });

  it('não deixa ficar sem cartas sem a canastra exigida', () => {
    const game = newGame('so-com-2', 'duplas', 5);
    const player = game.currentPlayer;
    const drawn = applyAction(game, player, { type: 'comprar' });
    expect(drawn.ok).toBe(true);
    if (!drawn.ok) return;
    const lastCard: Card = { id: 'ultima', kind: 'natural', rank: 9, suit: 'copas' };
    const oneCard: GameState = {
      ...drawn.state,
      players: drawn.state.players.map((p, seat) => (seat === player ? { ...p, hand: [lastCard] } : p)),
    };
    const result = applyAction(oneCard, player, { type: 'descartar', cardId: 'ultima' });
    expect(result.ok).toBe(false);
  });
});

describe('partidas completas entre bots', () => {
  for (const variantId of VARIANT_IDS) {
    for (const mode of ['duplas', 'individual'] satisfies GameMode[]) {
      it(`${variantId} em ${mode} chega ao fim sem jogada inválida`, () => {
        for (const seed of [11, 42, 2026]) {
          const { state } = playOut(newGame(variantId, mode, seed));
          expect(state.phase).toBe('fim-de-jogo');
          expect(state.players.length).toBe(playerCount(mode));
          const totalCards = state.history.length;
          expect(totalCards).toBeGreaterThan(0);
        }
      });
    }
  }
});

describe('monte acabou com morto na mesa', () => {
  for (const variantId of ['buraco', 'tranca'] as const) {
    it(`${variantId}: o morto que ninguém pegou vira o monte e a mão continua`, () => {
      const start = newGame(variantId, 'duplas', 5);
      const player = start.currentPlayer;
      const result = applyAction({ ...start, stock: [], phase: 'comprar' }, player, { type: 'comprar' });
      if (!result.ok) throw new Error(result.error);
      expect(result.state.phase).toBe('jogar');
      expect(result.state.mortos.filter((morto) => morto.length > 0)).toHaveLength(1);
      expect(result.state.stock.length).toBeGreaterThanOrEqual(9);
    });
  }

  it('tranca: sem morto na mesa, o monte acabar encerra a mão', () => {
    const start = newGame('tranca', 'duplas', 5);
    const player = start.currentPlayer;
    const result = applyAction({ ...start, stock: [], mortos: [[], []], phase: 'comprar' }, player, { type: 'comprar' });
    if (!result.ok) throw new Error(result.error);
    expect(result.state.phase).not.toBe('jogar');
  });
});

describe('níveis dos bots', () => {
  it.each(BOT_LEVELS)('o nível %s só faz jogadas válidas até o fim da partida', (level) => {
    for (const variantId of VARIANT_IDS) {
      // Como na mesa: o nível vale para os adversários; a dupla joga no médio.
      const { state } = playOut(newGame(variantId, 'duplas', 7), 100000, (player) => (player % 2 === 1 ? level : 'medio'));
      expect(state.phase).toBe('fim-de-jogo');
    }
  });
});

describe('placar parcial', () => {
  it('soma cartas baixadas, bônus de canastra e 3 vermelhos, sem as cartas da mão', () => {
    const state = newGame('buraco', 'duplas', 1);
    const ranks = [4, 5, 6, 7, 8, 9, 10] as const;
    const canastra: Card[] = ranks.map((rank, index) => ({ id: `c${index}`, kind: 'natural', rank, suit: 'copas' }));
    const withMelds: GameState = {
      ...state,
      teams: state.teams.map((team, index) =>
        index === 0 ? { ...team, melds: [{ id: 'm1', cards: canastra }] } : team,
      ),
    };
    const [ours, theirs] = tablePoints(withMelds);
    const full = scoreHand(withMelds, null).teams[0];
    expect(ours).toBe((full?.meldPoints ?? 0) + (full?.canastraBonus ?? 0) + (full?.redThrees ?? 0));
    expect(full?.canastraBonus).toBeGreaterThan(0);
    expect(theirs).toBe(0);
  });
});
