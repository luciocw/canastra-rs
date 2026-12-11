import { createGame, type GameMode, type GameState, type VariantId } from '@canastra/engine';
import { useState } from 'react';
import { Home } from './components/Home.js';
import { Table } from './components/Table.js';
import { HUMAN_SEAT, playerNames } from './labels.js';
import { clearGame, loadGame } from './storage.js';

type Screen = { readonly name: 'inicio' } | { readonly name: 'mesa'; readonly game: GameState; readonly key: number };

const newSeed = (): number => crypto.getRandomValues(new Uint32Array(1))[0] ?? Date.now();

export const App = () => {
  const [screen, setScreen] = useState<Screen>({ name: 'inicio' });
  const [saved, setSaved] = useState<GameState | null>(() => loadGame());

  const start = (variantId: VariantId, mode: GameMode): void => {
    clearGame();
    const game = createGame({
      variantId,
      mode,
      seed: newSeed(),
      playerNames: playerNames(mode),
      humanSeats: [HUMAN_SEAT],
    });
    setScreen({ name: 'mesa', game, key: Date.now() });
  };

  const leave = (): void => {
    setSaved(loadGame());
    setScreen({ name: 'inicio' });
  };

  if (screen.name === 'mesa') {
    return (
      <Table
        key={screen.key}
        initial={screen.game}
        onLeave={leave}
        onNewGame={() => {
          clearGame();
          setSaved(null);
          setScreen({ name: 'inicio' });
        }}
      />
    );
  }
  return (
    <Home
      saved={saved}
      onStart={start}
      onResume={() => {
        if (saved) setScreen({ name: 'mesa', game: saved, key: Date.now() });
      }}
    />
  );
};
