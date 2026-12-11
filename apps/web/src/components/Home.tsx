import { getVariant, VARIANT_IDS, type GameMode, type GameState, type VariantId } from '@canastra/engine';
import { useState } from 'react';
import {
  DIFFICULTIES,
  LEVEL_NAMES,
  loadDifficulty,
  loadRecord,
  saveDifficulty,
  type Difficulty,
} from '../storage.js';
import { RulesSheet } from './RulesSheet.js';

interface HomeProps {
  readonly saved: GameState | null;
  readonly onStart: (variantId: VariantId, mode: GameMode) => void;
  readonly onResume: () => void;
}

const MODES: ReadonlyArray<{ readonly id: GameMode; readonly label: string; readonly detail: string }> = [
  { id: 'duplas', label: 'Em dupla', detail: 'Você e a Lia contra o Rui e o Teo' },
  { id: 'individual', label: 'Mano a mano', detail: 'Você contra o Rui' },
];

const DIFFICULTY_DETAIL: Readonly<Record<Difficulty, string>> = {
  auto: 'Sobe depois de 3 mãos ganhas seguidas e desce depois de 2 perdidas',
  facil: 'Compram mais do monte e gastam coringas à toa',
  medio: 'Pegam o lixo quando dá e guardam os coringas',
  dificil: 'Lembram o que saiu no lixo e evitam dar jogo a você',
};

const capitalize = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const Home = ({ saved, onStart, onResume }: HomeProps) => {
  const [variantId, setVariantId] = useState<VariantId>(saved?.variantId ?? 'so-com-2');
  const [mode, setMode] = useState<GameMode>(saved?.mode ?? 'duplas');
  const [difficulty, setDifficulty] = useState<Difficulty>(loadDifficulty);
  const [rulesOpen, setRulesOpen] = useState(false);
  const variant = getVariant(variantId);
  const record = loadRecord(variantId);
  const difficultyLabel = (option: Difficulty): string =>
    option === 'auto' ? `Automático (agora: ${LEVEL_NAMES[record.level]})` : capitalize(LEVEL_NAMES[option]);

  return (
    <div className="inicio">
      <header className="inicio-topo">
        <h1 className="inicio-titulo">Canastra</h1>
        <p className="inicio-sub">As cinco do Rio Grande, contra os bots, mesmo sem internet.</p>
      </header>

      {saved ? (
        <button type="button" className="continuar" onClick={onResume}>
          <span className="continuar-titulo">Continuar a partida</span>
          <span className="continuar-detalhe">
            {getVariant(saved.variantId).name}, mão {saved.handNumber}, placar {saved.scores.join(' a ')}
          </span>
        </button>
      ) : null}

      <fieldset className="escolha">
        <legend className="escolha-titulo">Qual canastra?</legend>
        {VARIANT_IDS.map((id) => {
          const option = getVariant(id);
          return (
            <label key={id} className={`variante${id === variantId ? ' variante-escolhida' : ''}`}>
              <input
                type="radio"
                name="variante"
                value={id}
                checked={id === variantId}
                onChange={() => setVariantId(id)}
              />
              <span className="variante-nome">{option.name}</span>
              <span className="variante-resumo">{option.summary}</span>
            </label>
          );
        })}
      </fieldset>

      <fieldset className="escolha">
        <legend className="escolha-titulo">Como?</legend>
        <div className="modos">
          {MODES.map((option) => (
            <label key={option.id} className={`modo${option.id === mode ? ' modo-escolhido' : ''}`}>
              <input
                type="radio"
                name="modo"
                value={option.id}
                checked={option.id === mode}
                onChange={() => setMode(option.id)}
              />
              <span className="modo-nome">{option.label}</span>
              <span className="modo-detalhe">{option.detail}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="escolha">
        <legend className="escolha-titulo">Dificuldade dos adversários</legend>
        <div className="modos dificuldades">
          {DIFFICULTIES.map((option) => (
            <label key={option} className={`modo${option === difficulty ? ' modo-escolhido' : ''}`}>
              <input
                type="radio"
                name="dificuldade"
                value={option}
                checked={option === difficulty}
                onChange={() => {
                  saveDifficulty(option);
                  setDifficulty(option);
                }}
              />
              <span className="modo-nome">{difficultyLabel(option)}</span>
              <span className="modo-detalhe">{DIFFICULTY_DETAIL[option]}</span>
            </label>
          ))}
        </div>
        {record.wins + record.losses > 0 ? (
          <p className="dificuldade-historico">
            Na {variant.name.toLowerCase()}: {record.wins} {record.wins === 1 ? 'mão ganha' : 'mãos ganhas'} e{' '}
            {record.losses} {record.losses === 1 ? 'perdida' : 'perdidas'}.
          </p>
        ) : null}
      </fieldset>

      <div className="inicio-acoes">
        <button type="button" className="botao-texto" onClick={() => setRulesOpen(true)}>
          Ver as regras da {variant.name.toLowerCase()}
        </button>
      </div>
      {/* Fica preso no pé da tela enquanto a pessoa rola as variantes. */}
      <div className="inicio-comecar">
        <button type="button" className="botao botao-principal botao-grande" onClick={() => onStart(variantId, mode)}>
          {saved ? 'Começar outra partida' : 'Começar a partida'}
        </button>
      </div>
      <RulesSheet variant={variant} open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};
