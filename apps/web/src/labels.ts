import { cardLabel, teamOf, type GameEvent, type GameMode, type GameState } from '@canastra/engine';

export const HUMAN_SEAT = 0;

export const playerNames = (mode: GameMode): string[] =>
  mode === 'duplas' ? ['Você', 'Rui', 'Lia', 'Teo'] : ['Você', 'Rui'];

export const teamName = (state: Pick<GameState, 'mode'>, team: number): string => {
  const ours = teamOf(state, HUMAN_SEAT) === team;
  if (state.mode === 'duplas') return ours ? 'Nós' : 'Eles';
  return ours ? 'Você' : 'Rui';
};

type PlayerEvent = Exclude<GameEvent, { readonly type: 'monte-acabou' }>;

/** A ação de um evento, sem o nome de quem jogou: "comprou do monte". */
export const describeAction = (event: PlayerEvent): string => {
  switch (event.type) {
    case 'comprou':
      return 'comprou do monte';
    case 'pegou-lixo':
      return `pegou o lixo (${event.cards} ${event.cards === 1 ? 'carta' : 'cartas'})`;
    case 'baixou':
      return `baixou ${event.cards} ${event.cards === 1 ? 'carta' : 'cartas'}`;
    case 'descartou':
      return `descartou ${cardLabel(event.card)}`;
    case 'pegou-morto':
      return 'pegou o morto';
    case 'tres-vermelho':
      return 'pôs um 3 vermelho na mesa';
    case 'bateu':
      return 'bateu!';
  }
};

export const playerLabel = (state: GameState, player: number): string =>
  player === HUMAN_SEAT ? 'Você' : (state.players[player]?.name ?? 'Alguém');

export const describeEvent = (state: GameState, event: GameEvent): string => {
  if (event.type === 'monte-acabou') return 'O monte acabou.';
  const action = describeAction(event);
  return `${playerLabel(state, event.player)} ${action}${action.endsWith('!') ? '' : '.'}`;
};

export interface Turn {
  /** Posição do primeiro evento da vez em `state.events`, estável para usar como chave. */
  readonly start: number;
  readonly text: string;
}

/** Junta os eventos seguidos do mesmo jogador numa vez: "Teo comprou do monte, baixou 3 cartas e descartou 7♥." */
export const describeTurns = (state: GameState): Turn[] => {
  const turns: { start: number; player: number | null; actions: string[] }[] = [];
  state.events.forEach((event, index) => {
    if (event.type === 'monte-acabou') {
      turns.push({ start: index, player: null, actions: [] });
      return;
    }
    const last = turns.at(-1);
    if (last && last.player === event.player) last.actions.push(describeAction(event));
    else turns.push({ start: index, player: event.player, actions: [describeAction(event)] });
  });
  return turns.map(({ start, player, actions }) => {
    if (player === null) return { start, text: 'O monte acabou.' };
    const list = actions.length > 1 ? `${actions.slice(0, -1).join(', ')} e ${actions.at(-1) ?? ''}` : (actions[0] ?? '');
    return { start, text: `${playerLabel(state, player)} ${list}${list.endsWith('!') ? '' : '.'}` };
  });
};

/** Quem pôs no lixo a carta que está em cima, para a mesa mostrar de onde ela veio. */
export const discardedBy = (state: GameState): string | null => {
  const top = state.discard.at(-1);
  if (!top) return null;
  for (let index = state.events.length - 1; index >= 0; index -= 1) {
    const event = state.events[index];
    if (event?.type === 'descartou' && event.card.id === top.id) {
      return event.player === HUMAN_SEAT ? 'você' : (state.players[event.player]?.name ?? null);
    }
  }
  return null;
};
