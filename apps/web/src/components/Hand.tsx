import type { Card } from '@canastra/engine';
import type { CSSProperties } from 'react';
import { PlayingCard } from './PlayingCard.js';

interface HandProps {
  readonly cards: readonly Card[];
  readonly selected: readonly string[];
  readonly onToggle: (cardId: string) => void;
  readonly disabled: boolean;
}

/**
 * A mão em leque. As colunas encolhem para caber na tela e as cartas se
 * sobrepõem; a carta escolhida sobe.
 */
export const Hand = ({ cards, selected, onToggle, disabled }: HandProps) => {
  const columns =
    cards.length > 1 ? `repeat(${cards.length - 1}, minmax(0, var(--carta-l))) var(--carta-l)` : 'var(--carta-l)';
  const style: CSSProperties = { gridTemplateColumns: columns };
  return (
    <div className={`mao${disabled ? ' mao-esperando' : ''}`} style={style}>
      {cards.map((card) => (
        <PlayingCard
          key={card.id}
          card={card}
          selected={selected.includes(card.id)}
          {...(disabled ? {} : { onPress: onToggle })}
        />
      ))}
    </div>
  );
};
