import type { VariantConfig } from '@canastra/engine';
import { useEffect, useRef } from 'react';

interface RulesSheetProps {
  readonly variant: VariantConfig;
  readonly open: boolean;
  readonly onClose: () => void;
}

/** As regras da variante numa folha que sobe de baixo. */
export const RulesSheet = ({ variant, open, onClose }: RulesSheetProps) => {
  const dialog = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const element = dialog.current;
    if (!element) return;
    if (open && !element.open) element.showModal();
    if (!open && element.open) element.close();
  }, [open]);

  return (
    <dialog ref={dialog} className="folha" onClose={onClose} aria-labelledby="regras-titulo">
      <div className="folha-topo">
        <h2 id="regras-titulo" className="painel-titulo">
          {variant.name}
        </h2>
        <button type="button" className="botao-icone" onClick={onClose} aria-label="Fechar as regras">
          ×
        </button>
      </div>
      <p className="painel-sub">{variant.summary}</p>
      <ul className="regras">
        {variant.rules.map((rule) => (
          <li key={rule}>{rule}</li>
        ))}
      </ul>
    </dialog>
  );
};
