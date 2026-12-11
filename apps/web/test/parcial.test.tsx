import { createGame, tablePoints, type Card } from '@canastra/engine';
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { signed, Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const ranks = [4, 5, 6, 7, 8, 9, 10] as const;
const canastra: Card[] = ranks.map((rank, index) => ({ id: `t${index}`, kind: 'natural', rank, suit: 'copas' }));

const setup = () => {
  const base = createGame({
    variantId: 'buraco',
    mode: 'duplas',
    seed: 4,
    playerNames: playerNames('duplas'),
    humanSeats: [HUMAN_SEAT],
  });
  return {
    ...base,
    teams: base.teams.map((team, index) => (index === 0 ? { ...team, melds: [{ id: 'm1', cards: canastra }] } : team)),
  };
};

describe('placar parcial da mão', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('mostra no placar e na área o que cada dupla já tem na mesa', () => {
    const game = setup();
    const [ours] = tablePoints(game);
    render(<Table initial={game} onLeave={() => {}} onNewGame={() => {}} />);
    const placar = screen.getByLabelText('Placar');
    expect(placar.textContent).toContain(`na mesa nesta mão: ${signed(ours ?? 0)}`);
    const area = screen.getByRole('region', { name: 'Jogos de Nós' });
    expect(area.querySelector('.area-pontos')?.textContent).toBe(`${signed(ours ?? 0)} pts`);
    expect(screen.getByRole('region', { name: 'Jogos de Eles' }).querySelector('.area-pontos')).toBeNull();
  });

  it('escreve o sinal dos pontos', () => {
    expect(signed(1240)).toBe('+1.240');
    expect(signed(-200)).toBe('−200');
    expect(signed(0)).toBe('0');
  });
});
