import type { GameState } from './game.js';
import { analyzeMeld, canastraOf } from './melds.js';
import { getVariant, type CanastraInfo } from './variants.js';

export interface TeamHandScore {
  readonly meldPoints: number;
  readonly canastraBonus: number;
  readonly redThrees: number;
  readonly goOut: number;
  readonly morto: number;
  readonly noMeld: number;
  readonly hand: number;
  readonly total: number;
  readonly canastras: { readonly real: number; readonly limpa: number; readonly suja: number };
}

export interface HandResult {
  readonly handNumber: number;
  readonly wentOut: number | null;
  readonly teams: readonly TeamHandScore[];
}

const playerTeam = (state: GameState, player: number): number =>
  state.mode === 'duplas' ? player % 2 : player;

/** Conta a mão: jogos, canastras, 3 vermelhos, batida, morto e cartas que sobraram. */
export const scoreHand = (state: GameState, wentOut: number | null): HandResult => {
  const variant = getVariant(state.variantId);
  const stockRanOut = wentOut === null;
  const teams = state.teams.map((team, teamIndex): TeamHandScore => {
    const canastras: CanastraInfo[] = [];
    let meldPoints = 0;
    for (const meld of team.melds) {
      meldPoints += meld.cards.reduce((sum, card) => sum + variant.cardValue(card), 0);
      const shape = analyzeMeld(meld.cards, variant);
      const canastra = shape ? canastraOf(shape, variant) : null;
      if (canastra) canastras.push(canastra);
    }
    const hasReal = canastras.some((canastra) => canastra.type === 'real');
    const bonusCounts = !variant.bonusNeedsReal || hasReal;
    const canastraBonus = canastras.reduce((sum, canastra) => {
      if (canastra.type !== 'real' && !bonusCounts) return sum;
      return sum + variant.canastraBonus(canastra);
    }, 0);

    const redCount = team.redThrees.length;
    const redBase = redCount === 4 ? 800 : redCount * 100;
    let redThrees = 0;
    if (variant.redThree === 'tradicional') redThrees = hasReal ? redBase : -redBase;
    if (variant.redThree === 'uruguaia') redThrees = team.melds.length > 0 ? redBase : -redBase;
    if (variant.redThree === 'tranca') redThrees = canastras.length > 0 ? redCount * 100 : -redCount * 100;

    const goOut = wentOut !== null && playerTeam(state, wentOut) === teamIndex ? variant.goOutBonus : 0;
    const morto = variant.morto && !team.mortoTaken ? -variant.mortoNotTakenPenalty : 0;
    const noMeld = team.melds.length === 0 ? -variant.noMeldPenalty : 0;

    const handCounts = !stockRanOut || variant.handCountsWhenStockRunsOut;
    const hand = handCounts
      ? -state.players.reduce((sum, player, seat) => {
          if (playerTeam(state, seat) !== teamIndex) return sum;
          return sum + player.hand.reduce((handSum, card) => handSum + variant.cardValue(card), 0);
        }, 0)
      : 0;

    const total = meldPoints + canastraBonus + redThrees + goOut + morto + noMeld + hand;
    return {
      meldPoints,
      canastraBonus,
      redThrees,
      goOut,
      morto,
      noMeld,
      hand,
      total,
      canastras: {
        real: canastras.filter((canastra) => canastra.type === 'real').length,
        limpa: canastras.filter((canastra) => canastra.type === 'limpa').length,
        suja: canastras.filter((canastra) => canastra.type === 'suja').length,
      },
    };
  });
  return { handNumber: state.handNumber, wentOut, teams };
};

/**
 * Pontos que cada time já garantiu na mesa durante a mão: cartas baixadas,
 * bônus das canastras e 3 vermelhos, contados com as mesmas regras do fim da
 * mão. Ficam de fora as cartas na mão, a batida e o morto, que só se definem
 * no fechamento; por isso o número é parcial.
 */
export const tablePoints = (state: GameState): number[] =>
  scoreHand(state, null).teams.map((team) => team.meldPoints + team.canastraBonus + team.redThrees);
