import { cardLabel, isJoker, isRed, isWildCard, rankLabel, suitSymbol, type Card } from '@canastra/engine';

interface PlayingCardProps {
  readonly card: Card;
  readonly size?: 'mao' | 'mesa';
  readonly selected?: boolean;
  /** Carta que acabou de chegar do monte. */
  readonly fresh?: boolean;
  readonly onPress?: (cardId: string) => void;
}

const Face = ({ card }: { readonly card: Card }) => {
  if (isJoker(card)) {
    return (
      <>
        <span className="carta-canto">★</span>
        <span className="carta-centro carta-curinga">Curinga</span>
      </>
    );
  }
  return (
    <>
      <span className="carta-canto">
        {card.rank === 10 ? <span className="carta-dez">10</span> : rankLabel(card.rank)}
        <span className="carta-naipe">{suitSymbol(card.suit)}</span>
      </span>
      <span className="carta-centro" aria-hidden="true">
        {suitSymbol(card.suit)}
      </span>
    </>
  );
};

/** Carta desenhada em CSS. Vira botão quando dá para tocar nela. */
export const PlayingCard = ({ card, size = 'mao', selected = false, fresh = false, onPress }: PlayingCardProps) => {
  const red = isJoker(card) ? false : isRed(card.suit);
  const classes = [
    'carta',
    `carta-${size}`,
    red ? 'carta-vermelha' : 'carta-preta',
    isWildCard(card) ? 'carta-coringa' : '',
    selected ? 'carta-selecionada' : '',
    fresh ? 'carta-nova' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (!onPress) {
    return (
      <span className={classes} role="img" aria-label={cardLabel(card)}>
        <Face card={card} />
      </span>
    );
  }
  return (
    <button
      type="button"
      className={classes}
      aria-pressed={selected}
      aria-label={fresh ? `${cardLabel(card)}, comprada agora` : cardLabel(card)}
      onClick={() => onPress(card.id)}
    >
      <Face card={card} />
      {fresh ? (
        <span className="carta-nova-etiqueta" aria-hidden="true">
          nova
        </span>
      ) : null}
    </button>
  );
};

export const CardBack = ({ count, label }: { readonly count: number; readonly label: string }) => (
  <span className="carta carta-mesa carta-verso" role="img" aria-label={`${label}: ${count} cartas`}>
    <span className="verso-contagem">{count}</span>
  </span>
);
