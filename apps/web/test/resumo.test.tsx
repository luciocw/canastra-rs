import { applyAction, createGame } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { canastraDetail } from '../src/components/HandSummary.js';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

describe('placar da mão', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('descreve as canastras de cada tipo', () => {
    expect(canastraDetail({ real: 1, limpa: 0, suja: 2 })).toBe('1 real, 2 sujas');
    expect(canastraDetail({ real: 2, limpa: 1, suja: 0 })).toBe('2 reais, 1 limpa');
  });

  it('fecha o placar para ver a mesa e abre de novo', () => {
    const start = createGame({
      variantId: 'so-com-2',
      mode: 'individual',
      seed: 3,
      playerNames: playerNames('individual'),
      humanSeats: [HUMAN_SEAT],
    });
    // Monte vazio na vez da pessoa: comprar encerra a mão.
    const result = applyAction({ ...start, stock: [], currentPlayer: HUMAN_SEAT, phase: 'comprar' }, HUMAN_SEAT, {
      type: 'comprar',
    });
    if (!result.ok) throw new Error(result.error);
    const ended = result.state;
    expect(ended.phase).toBe('fim-da-mao');
    render(<Table initial={ended} onLeave={() => {}} onNewGame={() => {}} />);

    expect(screen.getByRole('dialog')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Ver a mesa' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ver o placar' }));
    expect(screen.getByRole('dialog')).toBeTruthy();
  });
});
