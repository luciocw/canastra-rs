import { BOT_LEVELS, isVariantId, type BotLevel, type GameState, type VariantId } from '@canastra/engine';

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

export const DIFFICULTIES = ['auto', ...BOT_LEVELS] as const;
export type Difficulty = (typeof DIFFICULTIES)[number];

const DIFFICULTY_KEY = 'canastra-rs:dificuldade';
const RESULTS_KEY = 'canastra-rs:resultados';

const isDifficulty = (value: unknown): value is Difficulty => DIFFICULTIES.some((option) => option === value);
const isBotLevel = (value: unknown): value is BotLevel => BOT_LEVELS.some((level) => level === value);

export const loadDifficulty = (): Difficulty => {
  try {
    const value = localStorage.getItem(DIFFICULTY_KEY);
    return isDifficulty(value) ? value : 'auto';
  } catch {
    return 'auto';
  }
};

export const saveDifficulty = (difficulty: Difficulty): void => {
  try {
    localStorage.setItem(DIFFICULTY_KEY, difficulty);
  } catch {
    // Sem espaço ou modo privado: a escolha só não fica salva.
  }
};

/**
 * O que o ajuste automático guarda de cada variante: o nível atual, a
 * sequência de mãos ganhas (positiva) ou perdidas (negativa) e os totais.
 */
export interface VariantRecord {
  readonly level: BotLevel;
  readonly streak: number;
  readonly wins: number;
  readonly losses: number;
}

/** Mãos ganhas seguidas para os bots subirem de nível, e perdidas para descerem. */
export const WINS_TO_LEVEL_UP = 3;
export const LOSSES_TO_LEVEL_DOWN = 2;

const FIRST_RECORD: VariantRecord = { level: 'medio', streak: 0, wins: 0, losses: 0 };

const loadRecords = (): Partial<Record<VariantId, VariantRecord>> => {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(RESULTS_KEY) ?? '{}');
    if (!isRecord(parsed)) return {};
    const records: Partial<Record<VariantId, VariantRecord>> = {};
    for (const [id, value] of Object.entries(parsed)) {
      if (!isVariantId(id) || !isRecord(value)) continue;
      const { level, streak, wins, losses } = value;
      if (!isBotLevel(level) || typeof streak !== 'number' || typeof wins !== 'number' || typeof losses !== 'number') {
        continue;
      }
      records[id] = { level, streak, wins, losses };
    }
    return records;
  } catch {
    return {};
  }
};

export const loadRecord = (variantId: VariantId): VariantRecord => loadRecords()[variantId] ?? FIRST_RECORD;

/** Próximo registro depois de uma mão ganha ou perdida pela pessoa. */
export const nextRecord = (record: VariantRecord, won: boolean): VariantRecord => {
  const streak = won ? Math.max(record.streak, 0) + 1 : Math.min(record.streak, 0) - 1;
  const index = BOT_LEVELS.indexOf(record.level);
  const move = streak >= WINS_TO_LEVEL_UP ? 1 : -streak >= LOSSES_TO_LEVEL_DOWN ? -1 : 0;
  const level = BOT_LEVELS[Math.min(BOT_LEVELS.length - 1, Math.max(0, index + move))] ?? record.level;
  return {
    level,
    streak: move === 0 ? streak : 0,
    wins: record.wins + (won ? 1 : 0),
    losses: record.losses + (won ? 0 : 1),
  };
};

/** Guarda o resultado de uma mão e devolve o registro novo. */
export const recordHand = (variantId: VariantId, won: boolean): VariantRecord => {
  const record = nextRecord(loadRecord(variantId), won);
  try {
    localStorage.setItem(RESULTS_KEY, JSON.stringify({ ...loadRecords(), [variantId]: record }));
  } catch {
    // Sem espaço ou modo privado: o ajuste só não fica salvo.
  }
  return record;
};

/** Nível em que os adversários jogam com a dificuldade escolhida. */
export const levelFor = (difficulty: Difficulty, variantId: VariantId): BotLevel =>
  difficulty === 'auto' ? loadRecord(variantId).level : difficulty;

export const LEVEL_NAMES: Readonly<Record<BotLevel, string>> = { facil: 'fácil', medio: 'médio', dificil: 'difícil' };

/** Como os jogos baixados aparecem: cartas lado a lado (leque) ou empilhadas em coluna. */
export const MELD_LAYOUTS = ['leque', 'empilhado'] as const;
export type MeldLayout = (typeof MELD_LAYOUTS)[number];

const LAYOUT_KEY = 'canastra-rs:jogos';

const isMeldLayout = (value: unknown): value is MeldLayout => MELD_LAYOUTS.some((layout) => layout === value);

export const loadMeldLayout = (): MeldLayout => {
  try {
    const value = localStorage.getItem(LAYOUT_KEY);
    return isMeldLayout(value) ? value : 'leque';
  } catch {
    return 'leque';
  }
};

export const saveMeldLayout = (layout: MeldLayout): void => {
  try {
    localStorage.setItem(LAYOUT_KEY, layout);
  } catch {
    // Sem espaço ou modo privado: a escolha só não fica salva.
  }
};
