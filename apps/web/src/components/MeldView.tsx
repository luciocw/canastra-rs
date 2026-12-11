import { canastraTypeOf, type Card, type Meld, type VariantConfig } from '@canastra/engine';
import { useState } from 'react';
import { PlayingCard } from './PlayingCard.js';

interface MeldViewProps {
  readonly meld: Meld;
  readonly variant: VariantConfig;
  /** Cartas da mão separadas para entrar neste jogo quando a pessoa baixar. */
  readonly pending?: readonly Card[];
  readonly onPress?: (meldId: string) => void;
  /** Destaca o jogo como lugar possível para a carta do lixo. */
  readonly highlight?: boolean;
}

const CANASTRA_LABEL = { real: 'Real', limpa: 'Limpa', suja: 'Suja' } satisfies Record<string, string>;

/** Um jogo baixado, com as cartas sobrepostas e a canastra marcada. */
export const MeldView = ({ meld, variant, pending = [], onPress, highlight = false }: MeldViewProps) => {
  const canastra = canastraTypeOf(meld, variant);
  // Quando o jogo vira canastra (ou muda de tipo) diante da pessoa, ele brilha uma vez.
  const [seen, setSeen] = useState({ canastra, glow: false });
  if (seen.canastra !== canastra) setSeen({ canastra, glow: canastra !== null });
  const kind = canastra ? ` jogo-canastra jogo-${canastra}${seen.glow ? ' jogo-completou' : ''}` : '';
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
  // A chave muda quando o jogo cresce: o elemento é recriado e a animação de destaque roda de novo.
  const grew = `${meld.id}-${meld.cards.length}`;
  if (!onPress)
    return (
      <div key={grew} className={`jogo jogo-mudou${kind}`}>
        {content}
      </div>
    );
  return (
    <button
      key={grew}
      type="button"
      className={`jogo jogo-mudou${kind} jogo-tocavel${pending.length > 0 ? ' jogo-com-pendente' : ''}${highlight ? ' jogo-alvo' : ''}`}
      onClick={() => onPress(meld.id)}
      aria-label={`Jogo de ${meld.cards.length} cartas${canastra ? `, canastra ${CANASTRA_LABEL[canastra].toLowerCase()}` : ''}. ${
        highlight ? 'Toque para pôr a carta do lixo neste jogo.' : 'Toque para juntar as cartas escolhidas.'
      }`}
    >
      {content}
    </button>
  );
};
