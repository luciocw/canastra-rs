import { canastraTypeOf, type Card, type Meld, type VariantConfig } from '@canastra/engine';
import { PlayingCard } from './PlayingCard.js';

interface MeldViewProps {
  readonly meld: Meld;
  readonly variant: VariantConfig;
  /** Cartas da mão separadas para entrar neste jogo quando a pessoa baixar. */
  readonly pending?: readonly Card[];
  readonly onPress?: (meldId: string) => void;
}

const CANASTRA_LABEL = { real: 'Real', limpa: 'Limpa', suja: 'Suja' } satisfies Record<string, string>;

/** Um jogo baixado, com as cartas sobrepostas e a canastra marcada. */
export const MeldView = ({ meld, variant, pending = [], onPress }: MeldViewProps) => {
  const canastra = canastraTypeOf(meld, variant);
  const content = (
    <>
      <span className="jogo-cartas">
        {meld.cards.map((card) => (
          <PlayingCard key={card.id} card={card} size="mesa" />
        ))}
        {pending.map((card) => (
          <span key={card.id} className="carta-pendente">
            <PlayingCard card={card} size="mesa" />
          </span>
        ))}
      </span>
      <span className="jogo-rodape">
        {canastra ? <span className={`selo selo-${canastra}`}>{CANASTRA_LABEL[canastra]}</span> : null}
        <span className="jogo-total">{meld.cards.length}</span>
        {pending.length > 0 ? <span className="jogo-pendente">+{pending.length}</span> : null}
      </span>
    </>
  );
  if (!onPress) return <div className="jogo">{content}</div>;
  return (
    <button
      type="button"
      className={`jogo jogo-tocavel${pending.length > 0 ? ' jogo-com-pendente' : ''}`}
      onClick={() => onPress(meld.id)}
      aria-label={`Jogo de ${meld.cards.length} cartas${canastra ? `, canastra ${CANASTRA_LABEL[canastra].toLowerCase()}` : ''}. Toque para juntar as cartas escolhidas.`}
    >
      {content}
    </button>
  );
};
