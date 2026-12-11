import {
  applyAction,
  chooseBotAction,
  nextHand,
  teamOf,
  variantOf,
  type Action,
  type GameState,
} from '@canastra/engine';
import { useEffect, useReducer } from 'react';
import { describeEvent, HUMAN_SEAT } from './labels.js';
import { saveGame } from './storage.js';

export interface Staged {
  readonly newMelds: readonly (readonly string[])[];
  readonly additions: Readonly<Record<string, readonly string[]>>;
}

export interface Notice {
  readonly tone: 'info' | 'erro';
  readonly text: string;
}

export interface TableState {
  readonly game: GameState;
  readonly selected: readonly string[];
  readonly staged: Staged;
  readonly notice: Notice | null;
  /**
   * Jogos da mesa onde a carta do lixo pode entrar, esperando a pessoa
   * tocar num deles. Fica vazio quando não há escolha pendente.
   */
  readonly pileTargets: readonly string[];
}

export type TableCommand =
  | { readonly type: 'alternar'; readonly cardId: string }
  | { readonly type: 'limpar' }
  | { readonly type: 'separar-jogo' }
  | { readonly type: 'separar-em'; readonly meldId: string }
  | { readonly type: 'desfazer-separados' }
  | { readonly type: 'comprar' }
  | { readonly type: 'pegar-lixo' }
  | { readonly type: 'lixo-em'; readonly meldId: string }
  | { readonly type: 'baixar' }
  | { readonly type: 'descartar' }
  | { readonly type: 'vez-do-bot' }
  | { readonly type: 'proxima-mao' };

const EMPTY_STAGED: Staged = { newMelds: [], additions: {} };

export const stagedIds = (staged: Staged): string[] => [
  ...staged.newMelds.flat(),
  ...Object.values(staged.additions).flat(),
];

const hasStaged = (staged: Staged): boolean => stagedIds(staged).length > 0;

const fresh = (game: GameState, notice: Notice | null): TableState => ({
  game,
  selected: [],
  staged: EMPTY_STAGED,
  notice,
  pileTargets: [],
});

/** Aplica a jogada da pessoa e limpa a seleção quando dá certo. */
const play = (state: TableState, action: Action): TableState => {
  const result = applyAction(state.game, HUMAN_SEAT, action);
  if (!result.ok) return { ...state, notice: { tone: 'erro', text: result.error } };
  return fresh(result.state, null);
};

/** Baixa de uma vez os jogos novos e as cartas separadas para jogos da mesa. */
const layDownStaged = (state: TableState) => {
  const additions = Object.entries(state.staged.additions).map(([meldId, cardIds]) => ({ meldId, cardIds }));
  const newMelds = state.staged.newMelds.map((cardIds) => ({ cardIds }));
  return applyAction(state.game, HUMAN_SEAT, { type: 'baixar', newMelds, additions });
};

const pickUp = (state: TableState): TableState => {
  const { game, selected, staged } = state;
  const extraMelds = staged.newMelds.map((cardIds) => ({ cardIds }));
  if (selected.length > 0) {
    return play(state, { type: 'pegar-lixo', cardIds: selected, extraMelds });
  }
  const variant = variantOf(game);
  const team = game.teams[teamOf(game, HUMAN_SEAT)];
  const targets =
    variant.pickup.ontoExistingMeld && team
      ? team.melds
          .filter((meld) => applyAction(game, HUMAN_SEAT, { type: 'pegar-lixo', cardIds: [], meldId: meld.id, extraMelds }).ok)
          .map((meld) => meld.id)
      : [];
  if (targets.length > 0) {
    // A pessoa decide: tocar num dos jogos destacados ou escolher cartas para um jogo novo.
    return {
      ...state,
      pileTargets: targets,
      notice: {
        tone: 'info',
        text: 'Toque no jogo onde a carta do lixo vai entrar, ou escolha cartas da mão para um jogo novo e toque em Pegar o lixo.',
      },
    };
  }
  return {
    ...state,
    notice: { tone: 'erro', text: 'Toque nas 2 cartas da mão que formam jogo com a carta do lixo e tente de novo.' },
  };
};

/** Põe a carta do lixo no jogo da mesa que a pessoa tocou. */
const pickUpOnto = (state: TableState, meldId: string): TableState => {
  if (!state.pileTargets.includes(meldId)) return state;
  const extraMelds = state.staged.newMelds.map((cardIds) => ({ cardIds }));
  return play(state, { type: 'pegar-lixo', cardIds: [], meldId, extraMelds });
};

/** Jogada de um bot. Se a heurística errar, compra ou descarta para o jogo não travar. */
const botTurn = (state: TableState): TableState => {
  const { game } = state;
  const player = game.currentPlayer;
  const before = game.events.length;
  const chosen = applyAction(game, player, chooseBotAction(game, player));
  let next = chosen.ok ? chosen.state : null;
  if (!next) {
    const hand = game.players[player]?.hand ?? [];
    const fallback: Action =
      game.phase === 'comprar' ? { type: 'comprar' } : { type: 'descartar', cardId: hand[0]?.id ?? '' };
    const retry = applyAction(game, player, fallback);
    next = retry.ok ? retry.state : game;
  }
  const latest = next.events.slice(before).at(-1);
  return {
    ...state,
    game: next,
    notice: latest ? { tone: 'info', text: describeEvent(next, latest) } : state.notice,
  };
};

const reduce = (state: TableState, command: TableCommand): TableState => {
  switch (command.type) {
    case 'alternar': {
      const selected = state.selected.includes(command.cardId)
        ? state.selected.filter((id) => id !== command.cardId)
        : [...state.selected, command.cardId];
      return { ...state, selected, notice: null, pileTargets: [] };
    }
    case 'limpar':
      return { ...state, selected: [], notice: null };
    case 'separar-jogo':
      if (state.selected.length === 0) return state;
      return {
        ...state,
        staged: { ...state.staged, newMelds: [...state.staged.newMelds, state.selected] },
        selected: [],
        notice: null,
      };
    case 'separar-em': {
      if (state.selected.length === 0) return state;
      const current = state.staged.additions[command.meldId] ?? [];
      return {
        ...state,
        staged: {
          ...state.staged,
          additions: { ...state.staged.additions, [command.meldId]: [...current, ...state.selected] },
        },
        selected: [],
        notice: null,
      };
    }
    case 'desfazer-separados':
      return { ...state, staged: EMPTY_STAGED, notice: null };
    case 'comprar':
      return play({ ...state, staged: EMPTY_STAGED }, { type: 'comprar' });
    case 'pegar-lixo':
      return pickUp(state);
    case 'lixo-em':
      return pickUpOnto(state, command.meldId);
    case 'baixar': {
      if (!hasStaged(state.staged)) {
        return { ...state, notice: { tone: 'erro', text: 'Separe um jogo novo ou toque num jogo da mesa para juntar cartas.' } };
      }
      const result = layDownStaged(state);
      if (!result.ok) return { ...state, notice: { tone: 'erro', text: result.error } };
      return fresh(result.state, null);
    }
    case 'descartar': {
      const [cardId] = state.selected;
      if (state.selected.length !== 1 || !cardId) {
        return { ...state, notice: { tone: 'erro', text: 'Escolha uma carta só para descartar.' } };
      }
      if (!hasStaged(state.staged)) return play(state, { type: 'descartar', cardId });
      // O que foi separado vai para a mesa antes do descarte; se não puder
      // baixar, nada muda e a pessoa vê o motivo.
      const laid = layDownStaged(state);
      if (!laid.ok) return { ...state, notice: { tone: 'erro', text: laid.error } };
      const discarded = applyAction(laid.state, HUMAN_SEAT, { type: 'descartar', cardId });
      if (!discarded.ok) return { ...fresh(laid.state, null), notice: { tone: 'erro', text: discarded.error } };
      return fresh(discarded.state, null);
    }
    case 'vez-do-bot':
      return botTurn(state);
    case 'proxima-mao':
      return fresh(nextHand(state.game), null);
  }
};

export const isBotTurn = (game: GameState): boolean =>
  (game.phase === 'comprar' || game.phase === 'jogar') && game.players[game.currentPlayer]?.isBot === true;

export interface TableController {
  readonly state: TableState;
  readonly dispatch: (command: TableCommand) => void;
}

export const useTable = (initial: GameState, botDelayMs = 650): TableController => {
  const [state, dispatch] = useReducer(reduce, initial, (game) => fresh(game, null));

  useEffect(() => {
    saveGame(state.game);
  }, [state.game]);

  useEffect(() => {
    if (!isBotTurn(state.game)) return undefined;
    const timer = window.setTimeout(() => dispatch({ type: 'vez-do-bot' }), botDelayMs);
    return () => window.clearTimeout(timer);
  }, [state.game, botDelayMs]);

  return { state, dispatch };
};
