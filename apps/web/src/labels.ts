import { cardLabel, teamOf, type GameEvent, type GameMode, type GameState } from '@canastra/engine';

export const HUMAN_SEAT = 0;

export const playerNames = (mode: GameMode): string[] =>
  mode === 'duplas' ? ['Você', 'Rui', 'Lia', 'Teo'] : ['Você', 'Rui'];

export const teamName = (state: Pick<GameState, 'mode'>, team: number): string => {
  const ours = teamOf(state, HUMAN_SEAT) === team;
  if (state.mode === 'duplas') return ours ? 'Nós' : 'Eles';
  return ours ? 'Você' : 'Rui';
};

export const describeEvent = (state: GameState, event: GameEvent): string => {
  if (event.type === 'monte-acabou') return 'O monte acabou.';
  const name = state.players[event.player]?.name ?? 'Alguém';
  const who = event.player === HUMAN_SEAT ? 'Você' : name;
  switch (event.type) {
    case 'comprou':
      return `${who} comprou do monte.`;
    case 'pegou-lixo':
      return `${who} pegou o lixo (${event.cards} ${event.cards === 1 ? 'carta' : 'cartas'}).`;
    case 'baixou':
      return `${who} baixou ${event.cards} ${event.cards === 1 ? 'carta' : 'cartas'}.`;
    case 'descartou':
      return `${who} descartou ${cardLabel(event.card)}.`;
    case 'pegou-morto':
      return `${who} pegou o morto.`;
    case 'tres-vermelho':
      return `${who} pôs um 3 vermelho na mesa.`;
    case 'bateu':
      return `${who} bateu!`;
  }
};
