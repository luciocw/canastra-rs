import type { GameState } from '@canastra/engine';
import { useEffect, useRef } from 'react';
import { describeTurns } from '../labels.js';
import { BOT_SPEEDS, type BotSpeed } from '../storage.js';

interface HistorySheetProps {
  readonly game: GameState;
  readonly open: boolean;
  readonly onClose: () => void;
  readonly speed: BotSpeed;
  readonly onSpeed: (speed: BotSpeed) => void;
}

const SPEED_LABEL: Readonly<Record<BotSpeed, string>> = { normal: 'Normal', rapida: 'Rápida', lenta: 'Lenta' };

/** O que cada um fez na mão, da vez mais nova para a mais antiga, e a velocidade dos bots. */
export const HistorySheet = ({ game, open, onClose, speed, onSpeed }: HistorySheetProps) => {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  const turns = describeTurns(game).reverse();

  return (
    <dialog ref={dialog} className="folha" onClose={onClose} aria-labelledby="jogadas-titulo">
      <div className="folha-topo">
        <h2 id="jogadas-titulo" className="painel-titulo">
          Jogadas da mão {game.handNumber}
        </h2>
        <button type="button" className="botao-icone" onClick={onClose} aria-label="Fechar as jogadas">
          ×
        </button>
      </div>
      <fieldset className="velocidade">
        <legend className="velocidade-titulo">Velocidade dos bots</legend>
        {BOT_SPEEDS.map((option) => (
          <label key={option} className={`velocidade-opcao${option === speed ? ' velocidade-escolhida' : ''}`}>
            <input
              type="radio"
              name="velocidade"
              value={option}
              checked={option === speed}
              onChange={() => onSpeed(option)}
            />
            {SPEED_LABEL[option]}
          </label>
        ))}
      </fieldset>
      {turns.length === 0 ? (
        <p className="painel-sub">Ninguém jogou ainda nesta mão.</p>
      ) : (
        <ol className="jogadas">
          {turns.map((turn) => (
            <li key={turn.start}>{turn.text}</li>
          ))}
        </ol>
      )}
    </dialog>
  );
};
