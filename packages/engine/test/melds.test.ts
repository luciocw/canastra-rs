import { describe, expect, it } from 'vitest';
import { analyzeMeld, canastraOf, getVariant, type Card, type Rank, type Suit } from '../src/index.js';

let counter = 0;
const c = (rank: Rank, suit: Suit): Card => {
  counter += 1;
  return { id: `t${counter}`, kind: 'natural', rank, suit };
};
const joker = (): Card => {
  counter += 1;
  return { id: `j${counter}`, kind: 'joker' };
};

describe('sequências', () => {
  it('a tradicional começa no 4 e põe o Ás só depois do Rei', () => {
    const v = getVariant('tradicional');
    expect(analyzeMeld([c(4, 'copas'), c(5, 'copas'), c(6, 'copas')], v)).not.toBeNull();
    expect(analyzeMeld([c(3, 'copas'), c(4, 'copas'), c(5, 'copas')], v)).toBeNull();
    expect(analyzeMeld([c(12, 'paus'), c(13, 'paus'), c(1, 'paus')], v)).not.toBeNull();
    expect(analyzeMeld([c(1, 'paus'), c(4, 'paus'), c(5, 'paus')], v)).toBeNull();
  });

  it('não mistura naipes', () => {
    const v = getVariant('buraco');
    expect(analyzeMeld([c(4, 'copas'), c(5, 'ouros'), c(6, 'copas')], v)).toBeNull();
  });

  it('o coringa preenche buraco, mas só um por jogo', () => {
    const v = getVariant('tranca');
    const shape = analyzeMeld([c(7, 'espadas'), c(2, 'copas'), c(9, 'espadas')], v);
    expect(shape?.wildCount).toBe(1);
    expect(analyzeMeld([c(7, 'espadas'), c(2, 'copas'), c(2, 'ouros'), c(10, 'espadas')], v)).toBeNull();
  });

  it('no buraco o 2 do naipe certo é natural (A-2-3 limpo)', () => {
    const v = getVariant('buraco');
    const shape = analyzeMeld([c(1, 'ouros'), c(2, 'ouros'), c(3, 'ouros')], v);
    expect(shape?.wildCount).toBe(0);
  });

  it('o buraco aceita Ás nas duas pontas', () => {
    const v = getVariant('buraco');
    const cards: Card[] = [c(1, 'paus'), c(1, 'paus')];
    for (let rank = 2; rank <= 13; rank += 1) {
      const r = [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13].find((value) => value === rank);
      if (r === undefined) continue;
      cards.push(c(rankOf(r), 'paus'));
    }
    const shape = analyzeMeld(cards, v);
    expect(shape?.length).toBe(14);
    expect(shape && canastraOf(shape, v)?.type).toBe('limpa');
    expect(shape && v.canastraBonus({ type: 'limpa', length: 14, isAceSet: false })).toBe(1000);
  });

  it('a uruguaia não tem sequência', () => {
    const v = getVariant('uruguaia');
    expect(analyzeMeld([c(4, 'copas'), c(5, 'copas'), c(6, 'copas')], v)).toBeNull();
  });
});

describe('trincas', () => {
  it('a só com 2 aceita só trinca de Ás e sem coringa', () => {
    const v = getVariant('so-com-2');
    expect(analyzeMeld([c(1, 'copas'), c(1, 'paus'), c(1, 'ouros')], v)).not.toBeNull();
    expect(analyzeMeld([c(9, 'copas'), c(9, 'paus'), c(9, 'ouros')], v)).toBeNull();
    expect(analyzeMeld([c(1, 'copas'), c(1, 'paus'), c(2, 'ouros')], v)).toBeNull();
  });

  it('a uruguaia aceita até 3 coringas com 2 naturais', () => {
    const v = getVariant('uruguaia');
    expect(analyzeMeld([c(9, 'copas'), c(9, 'paus'), joker(), c(2, 'ouros'), joker()], v)).not.toBeNull();
    expect(analyzeMeld([c(9, 'copas'), joker(), joker()], v)).toBeNull();
    expect(analyzeMeld([c(9, 'copas'), c(9, 'paus'), joker(), joker(), joker(), joker()], v)).toBeNull();
  });

  it('os 3 não entram em jogo na tranca', () => {
    const v = getVariant('tranca');
    expect(analyzeMeld([c(3, 'paus'), c(3, 'espadas'), c(3, 'paus')], v)).toBeNull();
  });
});

describe('canastras', () => {
  it('na tradicional, 7 sem coringa é real; com curingão, limpa; com 2, suja', () => {
    const v = getVariant('tradicional');
    const run = (wild: Card | null): Card[] => {
      const cards = [c(4, 'copas'), c(5, 'copas'), c(6, 'copas'), c(7, 'copas'), c(8, 'copas'), c(9, 'copas')];
      cards.push(wild ?? c(10, 'copas'));
      return cards;
    };
    const real = analyzeMeld(run(null), v);
    const limpa = analyzeMeld(run(joker()), v);
    const suja = analyzeMeld(run(c(2, 'paus')), v);
    expect(real && canastraOf(real, v)?.type).toBe('real');
    expect(limpa && canastraOf(limpa, v)?.type).toBe('limpa');
    expect(suja && canastraOf(suja, v)?.type).toBe('suja');
  });
});

const rankOf = (value: number): Rank => {
  const ranks: readonly Rank[] = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13];
  const rank = ranks.find((r) => r === value);
  if (rank === undefined) throw new Error(`posição inválida ${value}`);
  return rank;
};
