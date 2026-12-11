import { afterEach, describe, expect, it } from 'vitest';
import { levelFor, loadRecord, nextRecord, recordHand, type VariantRecord } from '../src/storage.js';

const start: VariantRecord = { level: 'medio', streak: 0, wins: 0, losses: 0 };

describe('ajuste automático da dificuldade', () => {
  afterEach(() => localStorage.clear());

  it('sobe depois de 3 mãos ganhas seguidas', () => {
    const after = [true, true, true].reduce((record, won) => nextRecord(record, won), start);
    expect(after).toEqual({ level: 'dificil', streak: 0, wins: 3, losses: 0 });
  });

  it('desce depois de 2 perdidas seguidas e não passa do fácil', () => {
    const once = [false, false].reduce((record, won) => nextRecord(record, won), start);
    expect(once.level).toBe('facil');
    const again = [false, false].reduce((record, won) => nextRecord(record, won), once);
    expect(again.level).toBe('facil');
  });

  it('uma vitória zera a sequência de derrotas', () => {
    const after = [false, true, false].reduce((record, won) => nextRecord(record, won), start);
    expect(after.level).toBe('medio');
    expect(after.streak).toBe(-1);
  });

  it('guarda cada variante à parte', () => {
    recordHand('buraco', true);
    recordHand('buraco', true);
    recordHand('buraco', true);
    expect(loadRecord('buraco').level).toBe('dificil');
    expect(loadRecord('tranca').level).toBe('medio');
    expect(levelFor('auto', 'buraco')).toBe('dificil');
    expect(levelFor('facil', 'buraco')).toBe('facil');
  });
});
