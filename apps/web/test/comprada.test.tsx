import { createGame, type Card, type GameState, type Rank, type Suit } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const card = (rank: Rank, suit: Suit): Card => ({ id: `teste-${rank}-${suit}`, kind: 'natural', rank, suit });

/** Buraco mano a mano, vez da pessoa comprar, com 7♥ no topo do monte. */
const setup = (): GameState => {
  const base = createGame({
    variantId: 'buraco',
    mode: 'individual',
    seed: 5,
    playerNames: playerNames('individual'),
    humanSeats: [HUMAN_SEAT],
  });
  const hand = [card(9, 'paus'), card(4, 'ouros'), card(12, 'espadas')];
  return {
    ...base,
    currentPlayer: HUMAN_SEAT,
    phase: 'comprar',
    stock: [card(7, 'copas'), ...base.stock],
    players: base.players.map((player, seat) => (seat === HUMAN_SEAT ? { ...player, hand } : player)),
  };
};

describe('carta comprada', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('ganha moldura e aviso até sair da mão', () => {
    render(<Table initial={setup()} onLeave={() => {}} onNewGame={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));

    const fresh = document.querySelectorAll('.mao .carta-nova');
    expect(fresh).toHaveLength(1);
    const bought = fresh[0];
    if (!bought) throw new Error('sem carta nova');
    expect(screen.getByRole('status').textContent).toMatch(/Você comprou/);

    fireEvent.click(bought);
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(document.querySelectorAll('.mao .carta-nova')).toHaveLength(0);
  });
});
