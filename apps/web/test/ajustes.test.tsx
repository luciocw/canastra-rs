import { applyAction, createGame, type Card, type GameState, type Rank, type Suit, type VariantId } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const card = (rank: Rank, suit: Suit): Card => ({ id: `teste-${rank}-${suit}`, kind: 'natural', rank, suit });

const game = (variantId: VariantId, patch: Partial<GameState>): GameState => {
  const base = createGame({
    variantId,
    mode: 'individual',
    seed: 11,
    playerNames: playerNames('individual'),
    humanSeats: [HUMAN_SEAT],
  });
  return { ...base, currentPlayer: HUMAN_SEAT, ...patch };
};

const withHand = (state: GameState, hand: Card[]): GameState => ({
  ...state,
  players: state.players.map((player, seat) => (seat === HUMAN_SEAT ? { ...player, hand } : player)),
});

describe('ajustes da mesa', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('mostra no jogo da mesa a carta separada para entrar nele', () => {
    const hand = [card(5, 'copas'), card(6, 'copas'), card(7, 'copas'), card(8, 'copas'), card(13, 'paus'), card(9, 'paus')];
    const start = withHand(game('so-com-2', { phase: 'jogar' }), hand);
    const laid = applyAction(start, HUMAN_SEAT, {
      type: 'baixar',
      newMelds: [{ cardIds: ['teste-5-copas', 'teste-6-copas', 'teste-7-copas'] }],
      additions: [],
    });
    if (!laid.ok) throw new Error(laid.error);
    render(<Table initial={laid.state} onLeave={() => {}} onNewGame={() => {}} />);

    const eight = document.querySelector('.mao button[aria-label="8♥"]');
    if (!eight) throw new Error('8♥ não está na mão');
    fireEvent.click(eight);
    fireEvent.click(screen.getByRole('button', { name: /Jogo de 3 cartas/ }));

    const pending = document.querySelector('.carta-pendente [aria-label="8♥"]');
    expect(pending).not.toBeNull();
    expect(document.querySelector('.mao button[aria-label="8♥"]')).toBeNull();
  });

  it('explica o lixo congelado na uruguaia', () => {
    const top = card(7, 'copas');
    render(
      <Table
        initial={game('uruguaia', { phase: 'comprar', discard: [card(9, 'paus'), top] })}
        onLeave={() => {}}
        onNewGame={() => {}}
      />,
    );
    expect(screen.getByRole('status').textContent).toMatch(/congelado/);
    expect(screen.getByText('Congelado')).toBeTruthy();
  });
});
