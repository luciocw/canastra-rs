import { createGame, type Card, type GameState, type Rank, type Suit } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const card = (rank: Rank, suit: Suit): Card => ({ id: `teste-${rank}-${suit}`, kind: 'natural', rank, suit });

/** Partida mano a mano na vez da pessoa, já depois de comprar, com uma mão conhecida. */
const gameWithHand = (hand: Card[]): GameState => {
  const game = createGame({
    variantId: 'so-com-2',
    mode: 'individual',
    seed: 7,
    playerNames: playerNames('individual'),
    humanSeats: [HUMAN_SEAT],
  });
  return {
    ...game,
    currentPlayer: HUMAN_SEAT,
    phase: 'jogar',
    players: game.players.map((player, seat) => (seat === HUMAN_SEAT ? { ...player, hand } : player)),
  };
};

const tap = (label: string): void => {
  const target = document.querySelector(`.mao button[aria-label="${label}"]`);
  if (!target) throw new Error(`Carta ${label} não está na mão`);
  fireEvent.click(target);
};

describe('descartar com jogos separados', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('baixa o que foi separado antes de descartar', () => {
    const hand = [card(5, 'copas'), card(6, 'copas'), card(7, 'copas'), card(13, 'espadas'), card(9, 'paus')];
    render(<Table initial={gameWithHand(hand)} onLeave={() => {}} onNewGame={() => {}} />);

    tap('5♥');
    tap('6♥');
    tap('7♥');
    fireEvent.click(screen.getByRole('button', { name: 'Separar jogo' }));
    tap('K♠');
    fireEvent.click(screen.getByRole('button', { name: 'Baixar e descartar' }));

    const ourMelds = screen.getByRole('region', { name: 'Jogos de Você' });
    expect(ourMelds.querySelectorAll('.jogo .carta')).toHaveLength(3);
    expect(document.querySelectorAll('.mao .carta')).toHaveLength(1);
    expect(screen.getByRole('region', { name: 'Monte e lixo' }).querySelector('[aria-label="K♠"]')).not.toBeNull();
  });

  it('não descarta quando o que foi separado não pode ser baixado', () => {
    const hand = [card(5, 'copas'), card(9, 'paus'), card(12, 'ouros'), card(13, 'espadas'), card(4, 'paus')];
    render(<Table initial={gameWithHand(hand)} onLeave={() => {}} onNewGame={() => {}} />);

    tap('5♥');
    tap('9♣');
    tap('Q♦');
    fireEvent.click(screen.getByRole('button', { name: 'Separar jogo' }));
    tap('K♠');
    fireEvent.click(screen.getByRole('button', { name: 'Baixar e descartar' }));

    expect(screen.getByRole('status').className).toContain('status-erro');
    expect(document.querySelectorAll('.mao .carta')).toHaveLength(2);
    expect(screen.getByRole('button', { name: 'Baixar' })).toBeTruthy();
  });
});
