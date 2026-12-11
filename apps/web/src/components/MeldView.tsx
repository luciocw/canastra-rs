import { canastraTypeOf, type Meld, type VariantConfig } from '@canastra/engine';
import { PlayingCard } from './PlayingCard.js';

interface MeldViewProps {
  readonly meld: Meld;
  readonly variant: VariantConfig;
  readonly pending?: number;
  readonly onPress?: (meldId: string) => void;
}

const CANASTRA_LABEL = { real: 'Real', limpa: 'Limpa', suja: 'Suja' } satisfies Record<string, string>;

/** Um jogo baixado, com as cartas sobrepostas e a canastra marcada. */
export const MeldView = ({ meld, variant, pending = 0, onPress }: MeldViewProps) => {
  const canastra = canastraTypeOf(meld, variant);
  const content = (
    <>
      <span className="jogo-cartas">
        {meld.cards.map((card) => (
          <PlayingCard key={card.id} card={card} size="mesa" />
        ))}
      </span>
      <span className="jogo-rodape">
        {canastra ? <span className={`selo selo-${canastra}`}>{CANASTRA_LABEL[canastra]}</span> : null}
        <span className="jogo-total">{meld.cards.length}</span>
        {pending > 0 ? <span className="jogo-pendente">+{pending}</span> : null}
      </span>
    </>
  );
  if (!onPress) return <div className="jogo">{content}</div>;
  return (
    <button
      type="button"
      className={`jogo jogo-tocavel${pending > 0 ? ' jogo-com-pendente' : ''}`}
      onClick={() => onPress(meld.id)}
      aria-label={`Jogo de ${meld.cards.length} cartas${canastra ? `, canastra ${CANASTRA_LABEL[canastra].toLowerCase()}` : ''}. Toque para juntar as cartas escolhidas.`}
    >
      {content}
    </button>
  );
};
