import { isJoker, isNatural, isRedThree, type Card } from './cards.js';

export type VariantId = 'tradicional' | 'buraco' | 'tranca' | 'so-com-2' | 'uruguaia';

export type CanastraType = 'real' | 'limpa' | 'suja';

export type RedThreeRule =
  /** Carta comum, sem bônus (buraco e só com 2). */
  | 'comum'
  /** 100 cada, 800 os quatro; positivo só se a dupla tem canastra real. */
  | 'tradicional'
  /** +100 se a dupla tem canastra, −100 se não tem. */
  | 'tranca'
  /** 100 cada, 800 os quatro; negativo se a dupla não baixou nada. */
  | 'uruguaia';

export interface SequenceRules {
  /** Menor posição permitida: 1 é o Ás embaixo (A-2-3), 4 começa no 4. */
  readonly lowest: 1 | 4;
  /** 14 permite o Ás depois do Rei. */
  readonly highest: 13 | 14;
}

export interface PickupRules {
  /** Cartas mínimas na mão antes de pegar o lixo. */
  readonly minHandSize: number;
  /** Coringa da mão pode ajudar a formar o jogo com a carta do topo. */
  readonly wildAllowed: boolean;
  /** A carta do topo pode entrar direto num jogo que a dupla já tem na mesa. */
  readonly ontoExistingMeld: boolean;
  /** Lixo congelado (uruguaia): com coringa dentro ou dupla sem baixar, só com 2 naturais. */
  readonly freezes: boolean;
}

export interface GoOutRules {
  /** Tipo mínimo de canastra que a dupla precisa ter para bater. */
  readonly needsCanastra: 'qualquer' | 'limpa' | 'real';
}

export interface VariantConfig {
  readonly id: VariantId;
  readonly name: string;
  readonly summary: string;
  readonly rules: readonly string[];
  readonly jokers: number;
  readonly handSize: number;
  readonly maxWildsPerMeld: number;
  readonly sequences: SequenceRules | null;
  readonly sets: 'nenhuma' | 'qualquer' | 'so-de-as';
  readonly setsAllowWilds: boolean;
  readonly oneSetPerRank: boolean;
  readonly threesMeldable: boolean;
  readonly redThree: RedThreeRule;
  readonly blackThreeBlocksPile: boolean;
  readonly wildDiscardBlocksPile: boolean;
  readonly morto: boolean;
  readonly pickup: PickupRules;
  readonly goOut: GoOutRules;
  readonly goOutBonus: number;
  readonly noMeldPenalty: number;
  readonly mortoNotTakenPenalty: number;
  readonly handCountsWhenStockRunsOut: boolean;
  readonly target: number;
  readonly cardValue: (card: Card) => number;
  readonly openingMinimum: (teamScore: number) => number;
  /** Se uma canastra na baixada dispensa o mínimo de abertura. */
  readonly canastraWaivesOpening: CanastraType | 'qualquer' | null;
  readonly canastraBonus: (canastra: CanastraInfo) => number;
  /** Na tradicional, limpa e suja só pontuam depois da primeira real. */
  readonly bonusNeedsReal: boolean;
}

export interface CanastraInfo {
  readonly type: CanastraType;
  readonly length: number;
  readonly isAceSet: boolean;
}

const rankValue = (card: Card, values: { joker: number; ace: number; two: number; high: number; low: number }): number => {
  if (isJoker(card)) return values.joker;
  if (card.rank === 1) return values.ace;
  if (card.rank === 2) return values.two;
  if (card.rank >= 8) return values.high;
  return values.low;
};

const tradicional: VariantConfig = {
  id: 'tradicional',
  name: 'Canastra tradicional',
  summary: 'Curingão e curinguinha, sequência do 4 ao Ás e tudo gira em torno da canastra real.',
  rules: [
    '2 baralhos e 2 curingões, 15 cartas para cada jogador.',
    'Sequência do mesmo naipe, do 4 ao Ás. Trinca só de Ases.',
    'Coringas: curingão e 2 (curinguinha), no máximo 1 por jogo.',
    'Canastra real (7 cartas sem coringa) vale 500, ou 1.000 se for de Ases. Limpa (com curingão) 500 e suja (com 2) 300, e essas só contam depois de uma real.',
    '3 vermelho vai para a mesa e compra outra: 100 cada, 800 os quatro. Só é positivo com canastra real.',
    '3 preto, curingão ou 2 no lixo trancam o lixo para o próximo.',
    'Para pegar o lixo, a carta do topo forma jogo com 2 cartas da mão, sem coringa.',
    'Abertura: 75 pontos até 2.495 no placar, 120 a partir de 2.500. Com canastra real abre a qualquer momento.',
    'Para bater, a dupla precisa de uma canastra real. Meta: 5.000.',
  ],
  jokers: 2,
  handSize: 15,
  maxWildsPerMeld: 1,
  sequences: { lowest: 4, highest: 14 },
  sets: 'so-de-as',
  setsAllowWilds: true,
  oneSetPerRank: false,
  threesMeldable: false,
  redThree: 'tradicional',
  blackThreeBlocksPile: true,
  wildDiscardBlocksPile: true,
  morto: false,
  pickup: { minHandSize: 2, wildAllowed: false, ontoExistingMeld: false, freezes: false },
  goOut: { needsCanastra: 'real' },
  goOutBonus: 100,
  noMeldPenalty: 100,
  mortoNotTakenPenalty: 0,
  handCountsWhenStockRunsOut: true,
  target: 5000,
  cardValue: (card) => rankValue(card, { joker: 20, ace: 15, two: 10, high: 10, low: 5 }),
  openingMinimum: (score) => (score >= 2500 ? 120 : 75),
  canastraWaivesOpening: 'real',
  canastraBonus: ({ type, isAceSet }) => {
    if (type === 'real') return isAceSet ? 1000 : 500;
    if (type === 'limpa') return 500;
    return 300;
  },
  bonusNeedsReal: true,
};

const buraco: VariantConfig = {
  id: 'buraco',
  name: 'Buraco',
  summary: 'Só sequências, Ás nas duas pontas e o morto de 11 cartas para cada dupla.',
  rules: [
    '2 baralhos e 4 curingas, 11 cartas para cada jogador e 2 mortos de 11.',
    'Só sequência do mesmo naipe. O Ás vale nas duas pontas, e o 2 do naipe certo entra como carta natural.',
    'Coringas: curingas e 2, no máximo 1 por jogo.',
    'Para pegar o lixo, a carta do topo forma jogo com 2 cartas da mão, e o jogo vai direto para a mesa.',
    'Quem fica sem cartas pega o morto da dupla e continua.',
    'Se o monte acabar e ainda houver morto na mesa, ele vira o monte e a mão continua.',
    'Canastra limpa 200, suja 100, de Ás a Rei 500 e de Ás a Ás 1.000.',
    'Para bater, a dupla precisa ter pego o morto e ter uma canastra limpa. Batida vale 100, e quem não pegou o morto perde 100.',
    'Meta: 3.000.',
  ],
  jokers: 4,
  handSize: 11,
  maxWildsPerMeld: 1,
  sequences: { lowest: 1, highest: 14 },
  sets: 'nenhuma',
  setsAllowWilds: false,
  oneSetPerRank: false,
  threesMeldable: true,
  redThree: 'comum',
  blackThreeBlocksPile: false,
  wildDiscardBlocksPile: false,
  morto: true,
  pickup: { minHandSize: 2, wildAllowed: true, ontoExistingMeld: false, freezes: false },
  goOut: { needsCanastra: 'limpa' },
  goOutBonus: 100,
  noMeldPenalty: 0,
  mortoNotTakenPenalty: 100,
  handCountsWhenStockRunsOut: true,
  target: 3000,
  cardValue: (card) => rankValue(card, { joker: 20, ace: 15, two: 10, high: 10, low: 5 }),
  openingMinimum: () => 0,
  canastraWaivesOpening: null,
  canastraBonus: ({ type, length }) => {
    if (type === 'suja') return 100;
    if (length >= 14) return 1000;
    if (length === 13) return 500;
    return 200;
  },
  bonusNeedsReal: false,
};

const tranca: VariantConfig = {
  id: 'tranca',
  name: 'Tranca',
  summary: 'O buraco com função para os 3: o preto tranca o lixo e o vermelho vale 100 a favor ou contra.',
  rules: [
    '2 baralhos sem curinga, 11 cartas para cada jogador e 2 mortos de 11.',
    'Só o 2 é coringa, no máximo 1 por jogo.',
    'Sequência do mesmo naipe, do 4 ao Ás. Trinca de qualquer valor também vale.',
    'Os 3 nunca entram em jogo. O 3 preto no lixo tranca o lixo para o próximo.',
    '3 vermelho vai para a mesa e compra outra: +100 se a dupla tiver canastra, −100 se não tiver.',
    'Para pegar o lixo, a carta do topo forma jogo com 2 cartas da mão (uma pode ser coringa).',
    'Quem fica sem cartas pega o morto da dupla e continua.',
    'Se o monte acabar e ainda houver morto na mesa, ele vira o monte e a mão continua.',
    'Canastra limpa 200, suja 100. Para bater, a dupla precisa do morto e de uma canastra limpa.',
    'Meta: 3.000.',
  ],
  jokers: 0,
  handSize: 11,
  maxWildsPerMeld: 1,
  sequences: { lowest: 4, highest: 14 },
  sets: 'qualquer',
  setsAllowWilds: true,
  oneSetPerRank: false,
  threesMeldable: false,
  redThree: 'tranca',
  blackThreeBlocksPile: true,
  wildDiscardBlocksPile: false,
  morto: true,
  pickup: { minHandSize: 2, wildAllowed: true, ontoExistingMeld: false, freezes: false },
  goOut: { needsCanastra: 'limpa' },
  goOutBonus: 100,
  noMeldPenalty: 0,
  mortoNotTakenPenalty: 100,
  handCountsWhenStockRunsOut: true,
  target: 3000,
  cardValue: (card) => rankValue(card, { joker: 20, ace: 15, two: 10, high: 10, low: 5 }),
  openingMinimum: () => 0,
  canastraWaivesOpening: null,
  canastraBonus: ({ type }) => (type === 'suja' ? 100 : 200),
  bonusNeedsReal: false,
};

const soCom2: VariantConfig = {
  id: 'so-com-2',
  name: 'Canastra só com 2',
  summary: 'Sem curingão: o 2 é o único coringa, o 3 preto tranca o lixo e o 3 vermelho não vale nada.',
  rules: [
    '2 baralhos sem curinga, 13 cartas para cada jogador, sem morto.',
    'Só o 2 é coringa, no máximo 1 por jogo. O 2 do naipe certo no seu lugar conta como natural.',
    'Sequência do mesmo naipe, com o Ás nas duas pontas. Trinca só de Ás, sem coringa.',
    '3 preto, ou 2 descartado, tranca o lixo para o próximo. 3 vermelho é carta comum.',
    'Para pegar o lixo precisa ter pelo menos 2 cartas na mão, e a carta do topo forma jogo com 2 delas ou entra num jogo da mesa.',
    'Canastra limpa 200, suja 100 e de Ás a Ás 500.',
    'Abertura livre até 1.000 pontos; depois, 75. Com canastra abre a qualquer momento.',
    'Para bater, a dupla precisa de uma canastra. Batida vale 100. Meta: 2.000.',
  ],
  jokers: 0,
  handSize: 13,
  maxWildsPerMeld: 1,
  sequences: { lowest: 1, highest: 14 },
  sets: 'so-de-as',
  setsAllowWilds: false,
  oneSetPerRank: false,
  threesMeldable: true,
  redThree: 'comum',
  blackThreeBlocksPile: true,
  wildDiscardBlocksPile: true,
  morto: false,
  pickup: { minHandSize: 2, wildAllowed: true, ontoExistingMeld: true, freezes: false },
  goOut: { needsCanastra: 'qualquer' },
  goOutBonus: 100,
  noMeldPenalty: 0,
  mortoNotTakenPenalty: 0,
  handCountsWhenStockRunsOut: false,
  target: 2000,
  cardValue: (card) => rankValue(card, { joker: 20, ace: 15, two: 20, high: 10, low: 5 }),
  openingMinimum: (score) => (score >= 1000 ? 75 : 0),
  canastraWaivesOpening: 'qualquer',
  canastraBonus: ({ type, length }) => {
    if (length >= 14) return 500;
    return type === 'suja' ? 100 : 200;
  },
  bonusNeedsReal: false,
};

const uruguaia: VariantConfig = {
  id: 'uruguaia',
  name: 'Canastra uruguaia',
  summary: 'A canasta clássica: só trinca, canastra limpa de 500 e mínimo de abertura que sobe com o placar.',
  rules: [
    '2 baralhos e 4 curingas, 11 cartas para cada jogador.',
    'Só trinca, sem sequência. Cada dupla tem um único jogo por valor.',
    'Coringas: curingas e 2. Cada jogo precisa de 2 naturais e aceita até 3 coringas.',
    'Canastra limpa 500, suja 300.',
    '3 vermelho vai para a mesa e compra outra: 100 cada, 800 os quatro; negativo se a dupla não baixou nada.',
    '3 preto no lixo tranca o lixo para o próximo e não entra em jogo.',
    'Lixo congelado (com coringa dentro ou dupla sem baixar): só pega com 2 naturais iguais ao topo.',
    'Abertura: 15 com placar negativo, 50 até 1.495, 90 até 2.995 e 120 a partir de 3.000.',
    'Para bater, a dupla precisa de uma canastra. Batida vale 100. Meta: 5.000.',
  ],
  jokers: 4,
  handSize: 11,
  maxWildsPerMeld: 3,
  sequences: null,
  sets: 'qualquer',
  setsAllowWilds: true,
  oneSetPerRank: true,
  threesMeldable: false,
  redThree: 'uruguaia',
  blackThreeBlocksPile: true,
  wildDiscardBlocksPile: false,
  morto: false,
  pickup: { minHandSize: 1, wildAllowed: true, ontoExistingMeld: true, freezes: true },
  goOut: { needsCanastra: 'qualquer' },
  goOutBonus: 100,
  noMeldPenalty: 0,
  mortoNotTakenPenalty: 0,
  handCountsWhenStockRunsOut: true,
  target: 5000,
  cardValue: (card) => {
    if (isJoker(card)) return 50;
    if (!isNatural(card)) return 0;
    if (card.rank === 1 || card.rank === 2) return 20;
    if (card.rank >= 8) return 10;
    if (isRedThree(card)) return 100;
    return 5;
  },
  openingMinimum: (score) => {
    if (score < 0) return 15;
    if (score < 1500) return 50;
    if (score < 3000) return 90;
    return 120;
  },
  canastraWaivesOpening: null,
  canastraBonus: ({ type }) => (type === 'suja' ? 300 : 500),
  bonusNeedsReal: false,
};

export const VARIANTS: Readonly<Record<VariantId, VariantConfig>> = {
  tradicional,
  buraco,
  tranca,
  'so-com-2': soCom2,
  uruguaia,
};

export const VARIANT_IDS: readonly VariantId[] = ['so-com-2', 'tradicional', 'buraco', 'tranca', 'uruguaia'];

export const getVariant = (id: VariantId): VariantConfig => VARIANTS[id];

export const isVariantId = (value: string): value is VariantId =>
  VARIANT_IDS.some((id) => id === value);
