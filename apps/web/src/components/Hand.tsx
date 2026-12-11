import type { Card } from '@canastra/engine';
import { useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { PlayingCard } from './PlayingCard.js';

interface HandProps {
  readonly cards: readonly Card[];
  readonly selected: readonly string[];
  /** Cartas recém-compradas, com moldura própria. */
  readonly fresh?: readonly string[];
  readonly onToggle: (cardId: string) => void;
  readonly disabled: boolean;
}

/** Largura mínima, em px, da parte de cada carta que fica à mostra para o dedo. */
export const MIN_VISIBLE = 30;

/**
 * Quantas fileiras a mão precisa para que cada carta deixe pelo menos
 * `MIN_VISIBLE` px à mostra numa largura `width`.
 */
export const rowsFor = (count: number, width: number, cardWidth: number): number => {
  if (count <= 1 || width <= 0 || cardWidth <= 0) return 1;
  const perRow = Math.max(2, Math.floor((width - cardWidth) / MIN_VISIBLE) + 1);
  return Math.ceil(count / perRow);
};

/** Divide as cartas em `rows` fileiras do mesmo tamanho, mantendo a ordem. */
export const splitRows = <T,>(items: readonly T[], rows: number): T[][] => {
  const perRow = Math.ceil(items.length / Math.max(1, rows));
  const result: T[][] = [];
  for (let start = 0; start < items.length; start += perRow) result.push(items.slice(start, start + perRow));
  return result;
};

const fan = (count: number): CSSProperties => ({
  gridTemplateColumns:
    count > 1 ? `repeat(${count - 1}, minmax(0, var(--carta-l))) var(--carta-l)` : 'var(--carta-l)',
});

/**
 * A mão em leque. As colunas encolhem para caber na tela e as cartas se
 * sobrepõem; a carta escolhida sobe. Quando a parte à mostra de cada carta
 * ficaria estreita demais para o dedo, a mão quebra em fileiras que se
 * sobrepõem, deixando à mostra o canto de cima de cada carta.
 */
export const Hand = ({ cards, selected, fresh = [], onToggle, disabled }: HandProps) => {
  const container = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, cardWidth: 0 });
  // Mede de novo quando a mão deixa de estar vazia: sem carta, não há largura de carta.
  const hasCards = cards.length > 0;

  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return undefined;
    const measure = (): void => {
      const card = element.querySelector('.carta');
      const width = element.clientWidth;
      const cardWidth = card ? card.getBoundingClientRect().width : 0;
      setSize((current) =>
        current.width === width && current.cardWidth === cardWidth ? current : { width, cardWidth },
      );
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [hasCards]);

  const rows = splitRows(cards, rowsFor(cards.length, size.width, size.cardWidth));
  return (
    <div ref={container} className={`mao${disabled ? ' mao-esperando' : ''}`}>
      {rows.map((row, index) => (
        <div key={index} className="mao-fileira" style={fan(row.length)}>
          {row.map((card) => (
            <PlayingCard
              key={card.id}
              card={card}
              selected={selected.includes(card.id)}
              fresh={fresh.includes(card.id)}
              {...(disabled ? {} : { onPress: onToggle })}
            />
          ))}
        </div>
      ))}
    </div>
  );
};
