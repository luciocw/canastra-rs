import { createGame, type Card, type GameState, type Rank, type Suit } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const card = (rank: Rank, suit: Suit): Card => ({ id: `teste-${rank}-${suit}`, kind: 'natural', rank, suit });

/** Só com 2, mano a mano, vez da pessoa comprar, com um jogo 5♥ 6♥ 7♥ na mesa e 8♥ no lixo. */
const setup = (): GameState => {
  const base = createGame({
    variantId: 'so-com-2',
    mode: 'individual',
    seed: 21,
    playerNames: playerNames('individual'),
    humanSeats: [HUMAN_SEAT],
  });
  const hand = [card(9, 'copas'), card(10, 'copas'), card(13, 'ouros'), card(4, 'paus')];
  return {
    ...base,
    currentPlayer: HUMAN_SEAT,
    phase: 'comprar',
    discard: [card(9, 'ouros'), card(8, 'copas')],
    players: base.players.map((player, seat) => (seat === HUMAN_SEAT ? { ...player, hand } : player)),
    teams: base.teams.map((team, index) =>
      index === 0
        ? { ...team, melds: [{ id: 'm1', cards: [card(5, 'copas'), card(6, 'copas'), card(7, 'copas')] }] }
        : team,
    ),
    nextMeldId: 2,
  };
};

describe('pegar o lixo', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('pergunta onde a carta vai em vez de escolher sozinho', () => {
    render(<Table initial={setup()} onLeave={() => {}} onNewGame={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pegar o lixo' }));

    expect(screen.getByRole('status').textContent).toMatch(/Toque no jogo/);
    const area = screen.getByRole('region', { name: 'Jogos de Você' });
    expect(area.querySelectorAll('.jogo .carta')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: /pôr a carta do lixo neste jogo/ }));
    expect(area.querySelectorAll('.jogo .carta')).toHaveLength(4);
  });

  it('deixa formar um jogo novo com cartas da mão', () => {
    render(<Table initial={setup()} onLeave={() => {}} onNewGame={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Pegar o lixo' }));
    for (const label of ['9♥', '10♥']) {
      const target = document.querySelector(`.mao button[aria-label="${label}"]`);
      if (!target) throw new Error(`${label} não está na mão`);
      fireEvent.click(target);
    }
    expect(document.querySelector('.jogo-alvo')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Pegar o lixo' }));

    const area = screen.getByRole('region', { name: 'Jogos de Você' });
    expect(area.querySelectorAll('.jogo')).toHaveLength(2);
  });
});
