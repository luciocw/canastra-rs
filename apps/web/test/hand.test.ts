import { describe, expect, it } from 'vitest';
import { MIN_VISIBLE, rowsFor, splitRows } from '../src/components/Hand.js';

describe('fileiras da mão', () => {
  it('cabe numa fileira quando sobra espaço para o dedo', () => {
    expect(rowsFor(15, 696, 64)).toBe(1);
    expect(rowsFor(11, 366, 51)).toBe(1);
  });

  it('quebra em fileiras no celular com mão cheia', () => {
    expect(rowsFor(15, 366, 51)).toBe(2);
    expect(rowsFor(15, 296, 46)).toBe(2);
    expect(rowsFor(25, 296, 46)).toBe(3);
  });

  it('deixa sempre pelo menos o mínimo à mostra de cada carta', () => {
    for (const [count, width, card] of [
      [15, 296, 46],
      [25, 296, 46],
      [40, 366, 51],
      [15, 275, 40],
    ] as const) {
      const perRow = Math.ceil(count / rowsFor(count, width, card));
      expect((width - card) / (perRow - 1)).toBeGreaterThanOrEqual(MIN_VISIBLE);
    }
  });

  it('não quebra sem medida, como antes da primeira pintura', () => {
    expect(rowsFor(15, 0, 0)).toBe(1);
  });

  it('divide em fileiras do mesmo tamanho na ordem da mão', () => {
    expect(splitRows([1, 2, 3, 4, 5], 2)).toEqual([
      [1, 2, 3],
      [4, 5],
    ]);
    expect(splitRows([1, 2], 1)).toEqual([[1, 2]]);
  });
});
