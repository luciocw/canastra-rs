import { isVariantId, type GameState } from '@canastra/engine';

const KEY = 'canastra-rs:partida';
const VERSION = 1;

const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

/**
 * Confere o formato do que veio do localStorage antes de usar. Partidas de
 * versões antigas ou corrompidas são descartadas.
 */
const isGameState = (value: unknown): value is GameState => {
  if (!isRecord(value)) return false;
  const { variantId, mode, players, teams, stock, discard, mortos, scores, history, phase, events } = value;
  return (
    typeof variantId === 'string' &&
    isVariantId(variantId) &&
    (mode === 'duplas' || mode === 'individual') &&
    Array.isArray(players) &&
    players.every((player) => isRecord(player) && Array.isArray(player['hand'])) &&
    Array.isArray(teams) &&
    teams.every((team) => isRecord(team) && Array.isArray(team['melds'])) &&
    Array.isArray(stock) &&
    Array.isArray(discard) &&
    Array.isArray(mortos) &&
    Array.isArray(scores) &&
    Array.isArray(history) &&
    Array.isArray(events) &&
    (phase === 'comprar' || phase === 'jogar' || phase === 'fim-da-mao' || phase === 'fim-de-jogo') &&
    typeof value['currentPlayer'] === 'number' &&
    typeof value['rngState'] === 'number'
  );
};

export const loadGame = (): GameState | null => {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed) || parsed['version'] !== VERSION) return null;
    const game = parsed['game'];
    if (!isGameState(game) || game.phase === 'fim-de-jogo') return null;
    return game;
  } catch {
    return null;
  }
};

export const saveGame = (game: GameState): void => {
  try {
    if (game.phase === 'fim-de-jogo') {
      localStorage.removeItem(KEY);
      return;
    }
    localStorage.setItem(KEY, JSON.stringify({ version: VERSION, game }));
  } catch {
    // Sem espaço ou modo privado: a partida só não fica salva.
  }
};

export const clearGame = (): void => {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Nada a fazer.
  }
};

export const BOT_SPEEDS = ['lenta', 'normal', 'rapida'] as const;
export type BotSpeed = (typeof BOT_SPEEDS)[number];

const SPEED_KEY = 'canastra-rs:velocidade';

/** Pausa, em ms, entre as ações de um bot em cada velocidade. */
export const BOT_DELAY_MS: Readonly<Record<BotSpeed, number>> = { lenta: 1100, normal: 650, rapida: 250 };

const isBotSpeed = (value: unknown): value is BotSpeed => BOT_SPEEDS.some((speed) => speed === value);

export const loadBotSpeed = (): BotSpeed => {
  try {
    const value = localStorage.getItem(SPEED_KEY);
    return isBotSpeed(value) ? value : 'normal';
  } catch {
    return 'normal';
  }
};

export const saveBotSpeed = (speed: BotSpeed): void => {
  try {
    localStorage.setItem(SPEED_KEY, speed);
  } catch {
    // Sem espaço ou modo privado: a velocidade só não fica salva.
  }
};
