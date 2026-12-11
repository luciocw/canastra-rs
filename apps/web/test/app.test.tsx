import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../src/App.js';

const waitForOurTurn = async (): Promise<void> => {
  for (let step = 0; step < 200; step += 1) {
    const buy = screen.queryByRole('button', { name: 'Comprar' });
    const summary = document.querySelector('.painel');
    if (buy || summary) return;
    await act(async () => {
      await vi.advanceTimersByTimeAsync(700);
    });
  }
  throw new Error('A vez nunca voltou para a pessoa.');
};

describe('mesa', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    localStorage.clear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('joga várias rodadas contra os bots comprando e descartando', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /Canastra só com 2/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Começar a partida' }));

    for (let round = 0; round < 6; round += 1) {
      await waitForOurTurn();
      if (document.querySelector('.painel')) break;
      fireEvent.click(screen.getByRole('button', { name: 'Comprar' }));
      const hand = document.querySelectorAll('.mao .carta');
      expect(hand.length).toBeGreaterThan(0);
      const first = hand[0];
      if (!first) throw new Error('Mão vazia');
      fireEvent.click(first);
      fireEvent.click(screen.getByRole('button', { name: 'Descartar' }));
      expect(screen.getByRole('status').textContent).not.toMatch(/Compre uma carta/);
    }
    expect(localStorage.getItem('canastra-rs:partida')).not.toBeNull();
  });

  it('explica o erro quando tenta pegar o lixo sem escolher cartas', async () => {
    render(<App />);
    fireEvent.click(screen.getByRole('radio', { name: /Canastra tradicional/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Começar a partida' }));
    await waitForOurTurn();
    const pickUp = screen.getByRole('button', { name: 'Pegar o lixo' });
    if (pickUp.hasAttribute('disabled')) return;
    fireEvent.click(pickUp);
    expect(screen.getByRole('status').textContent).toMatch(/Toque nas 2 cartas/);
  });

  it('oferece continuar a partida salva', async () => {
    const { unmount } = render(<App />);
    fireEvent.click(screen.getByRole('button', { name: 'Começar a partida' }));
    await waitForOurTurn();
    unmount();
    render(<App />);
    expect(screen.getByText('Continuar a partida')).toBeTruthy();
  });
});
