import { createGame } from '@canastra/engine';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { Table } from '../src/components/Table.js';
import { HUMAN_SEAT, playerNames } from '../src/labels.js';

const game = () =>
  createGame({ variantId: 'buraco', mode: 'duplas', seed: 3, playerNames: playerNames('duplas'), humanSeats: [HUMAN_SEAT] });

describe('jogos empilhados', () => {
  afterEach(() => {
    cleanup();
    localStorage.clear();
  });

  it('troca o jeito de mostrar os jogos e lembra a escolha', () => {
    render(<Table initial={game()} onLeave={() => {}} onNewGame={() => {}} />);
    const mesa = document.querySelector('.mesa');
    expect(mesa?.classList.contains('mesa-jogos-leque')).toBe(true);

    fireEvent.click(screen.getByRole('button', { name: 'Ver as jogadas e os ajustes da mesa' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Empilhados' }));
    expect(mesa?.classList.contains('mesa-jogos-empilhado')).toBe(true);
    expect(localStorage.getItem('canastra-rs:jogos')).toBe('empilhado');

    cleanup();
    render(<Table initial={game()} onLeave={() => {}} onNewGame={() => {}} />);
    expect(document.querySelector('.mesa')?.classList.contains('mesa-jogos-empilhado')).toBe(true);
  });
});
