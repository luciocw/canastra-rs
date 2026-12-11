import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.js';

describe('registro das jogadas', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('lista o que os bots fizeram, a mais nova primeiro, e diz quem descartou', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /Mano a mano/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Começar a partida' }));
    // Com o Rui começando ou não, depois de comprar e descartar o Rui joga.
    for (let step = 0; step < 20 && !screen.queryByRole('button', { name: 'Comprar' }); step += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(700);
      });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
    const first = document.querySelector('.mao .carta');
    if (!first) throw new Error('Mão vazia');
    fireEvent.click(first);
    fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(screen.getByText('de você')).toBeTruthy();

    for (let step = 0; step < 20 && !screen.queryByRole('button', { name: 'Comprar' }); step += 1) {
      await act(async () => {
        await vi.advanceTimersByTimeAsync(700);
      });
    }
    fireEvent.click(screen.getByRole('button', { name: 'Ver as jogadas e os ajustes da mesa' }));
    const items = [...document.querySelectorAll('.jogadas li')].map((item) => item.textContent ?? '');
    expect(items.some((text) => text.startsWith('Rui'))).toBe(true);
    expect(items.some((text) => /^Você comprou do monte e descartou .+\.$/.test(text))).toBe(true);
    expect(items[0]?.startsWith('Rui')).toBe(true);
  });

  it('guarda a velocidade dos bots escolhida', () => {
    render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar a partida' }));
    fireEvent.click(screen.getByRole('button', { name: 'Ver as jogadas e os ajustes da mesa' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Rápida' }));
    expect(localStorage.getItem('canastra-rs:velocidade')).toBe('rapida');
  });
});

describe('vezes no registro', () => {
  it('junta as ações seguidas do mesmo jogador numa frase', async () => {
    const { createGame } = await import('@canastra/engine');
    const { describeTurns } = await import('../src/labels.js');
    const game = createGame({ variantId: 'buraco', mode: 'individual', seed: 1, playerNames: ['Você', 'Rui'], humanSeats: [0] });
    const card = { id: 'x', kind: 'natural', rank: 7, suit: 'copas' } as const;
    const turns = describeTurns({
      ...game,
      events: [
        { type: 'comprou', player: 1 },
        { type: 'baixou', player: 1, cards: 3 },
        { type: 'descartou', player: 1, card },
        { type: 'comprou', player: 0 },
        { type: 'bateu', player: 0 },
      ],
    });
    expect(turns.map((turn) => turn.text)).toEqual([
      'Rui comprou do monte, baixou 3 cartas e descartou 7♥.',
      'Você comprou do monte e bateu!',
    ]);
  });
});
