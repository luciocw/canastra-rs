import {
  isPileFrozen,
  pileBlockReason,
  sortByRank,
  sortBySuit,
  teamOf,
  topOfDiscard,
  variantOf,
  type Card,
  type GameState,
} from '@canastra/engine';
import { useState } from 'react';
import { HUMAN_SEAT, teamName } from '../labels.js';
import { stagedIds, useTable, type TableCommand, type TableState } from '../useTable.js';
import { Hand } from './Hand.js';
import { HandSummary } from './HandSummary.js';
import { MeldView } from './MeldView.js';
import { CardBack, PlayingCard } from './PlayingCard.js';
import { RulesSheet } from './RulesSheet.js';

interface TableProps {
  readonly initial: GameState;
  readonly onLeave: () => void;
  readonly onNewGame: () => void;
}

type SortOrder = 'naipe' | 'valor';

export const Table = ({ initial, onLeave, onNewGame }: TableProps) => {
  const { state, dispatch } = useTable(initial);
  const [order, setOrder] = useState<SortOrder>('naipe');
  const [rulesOpen, setRulesOpen] = useState(false);
  const { game } = state;
  const variant = variantOf(game);
  const ourTeam = teamOf(game, HUMAN_SEAT);
  const otherTeams = game.teams.map((_, index) => index).filter((index) => index !== ourTeam);

  return (
    <div className="mesa">
      <header className="mesa-topo">
        <button type="button" className="botao-icone" onClick={onLeave} aria-label="Voltar ao início">
          ‹
        </button>
        <div className="mesa-titulo">
          <span className="mesa-variante">{variant.name}</span>
          <span className="mesa-mao">Mão {game.handNumber} · até {variant.target.toLocaleString('pt-BR')}</span>
        </div>
        <Scoreboard game={game} />
        <button type="button" className="botao-icone" onClick={() => setRulesOpen(true)} aria-label="Ver as regras">
          ?
        </button>
      </header>

      <Seats game={game} />

      <main className="mesa-feltro">
        {otherTeams.map((team) => (
          <TeamArea key={team} game={game} team={team} state={state} dispatch={dispatch} />
        ))}
        <Center game={game} />
        <TeamArea game={game} team={ourTeam} state={state} dispatch={dispatch} />
        <StagingTray state={state} dispatch={dispatch} />
      </main>

      <footer className="mesa-base">
        <StatusLine state={state} />
        <div className="mao-cabecalho">
          <span>Sua mão · {handCards(state).length}</span>
          <button
            type="button"
            className="botao-texto"
            onClick={() => setOrder(order === 'naipe' ? 'valor' : 'naipe')}
          >
            Ordenar por {order === 'naipe' ? 'valor' : 'naipe'}
          </button>
        </div>
        <Hand
          cards={order === 'naipe' ? sortBySuit(handCards(state)) : sortByRank(handCards(state))}
          selected={state.selected}
          onToggle={(cardId) => dispatch({ type: 'alternar', cardId })}
          disabled={game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo'}
        />
        <ActionBar state={state} dispatch={dispatch} />
      </footer>

      {game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo' ? (
        <HandSummary
          game={game}
          onNextHand={() => dispatch({ type: 'proxima-mao' })}
          onNewGame={onNewGame}
        />
      ) : null}
      <RulesSheet variant={variant} open={rulesOpen} onClose={() => setRulesOpen(false)} />
    </div>
  );
};

/** Cartas da mão separadas para entrar no jogo `meldId` da mesa. */
const stagedCards = (state: TableState, meldId: string): Card[] => {
  const ids = state.staged.additions[meldId] ?? [];
  const hand = state.game.players[HUMAN_SEAT]?.hand ?? [];
  return ids.flatMap((id) => hand.filter((card) => card.id === id));
};

const handCards = (state: TableState): Card[] => {
  const hidden = new Set(stagedIds(state.staged));
  const hand = state.game.players[HUMAN_SEAT]?.hand ?? [];
  return hand.filter((card) => !hidden.has(card.id));
};

const Scoreboard = ({ game }: { readonly game: GameState }) => (
  <div className="placar" aria-label="Placar">
    {game.scores.map((score, team) => (
      <span key={team} className={`placar-time${team === teamOf(game, HUMAN_SEAT) ? ' placar-nosso' : ''}`}>
        <span className="placar-nome">{teamName(game, team)}</span>
        <span className="placar-pontos">{score.toLocaleString('pt-BR')}</span>
      </span>
    ))}
  </div>
);

const Seats = ({ game }: { readonly game: GameState }) => (
  <ul className="assentos">
    {game.players.map((player, seat) => {
      if (seat === HUMAN_SEAT) return null;
      const partner = game.mode === 'duplas' && teamOf(game, seat) === teamOf(game, HUMAN_SEAT);
      const active = game.currentPlayer === seat && (game.phase === 'comprar' || game.phase === 'jogar');
      return (
        <li key={seat} className={`assento${active ? ' assento-ativo' : ''}${partner ? ' assento-parceiro' : ''}`}>
          <span className="assento-nome">{player.name}</span>
          <span className="assento-info">
            {partner ? 'sua dupla · ' : ''}
            {player.hand.length} {player.hand.length === 1 ? 'carta' : 'cartas'}
          </span>
        </li>
      );
    })}
  </ul>
);

interface AreaProps {
  readonly state: TableState;
  readonly dispatch: (command: TableCommand) => void;
}

const TeamArea = ({ game, team, state, dispatch }: AreaProps & { readonly game: GameState; readonly team: number }) => {
  const variant = variantOf(game);
  const teamState = game.teams[team];
  if (!teamState) return null;
  const ours = team === teamOf(game, HUMAN_SEAT);
  const canAdd = ours && game.currentPlayer === HUMAN_SEAT && game.phase === 'jogar' && state.selected.length > 0;
  const morto = game.mortos[team];
  return (
    <section className={`area${ours ? ' area-nossa' : ''}`} aria-label={`Jogos de ${teamName(game, team)}`}>
      <div className="area-cabecalho">
        <span className="area-nome">{ours && game.mode === 'duplas' ? 'Nossos jogos' : `Jogos de ${teamName(game, team)}`}</span>
        {teamState.redThrees.length > 0 ? (
          <span className="area-tres">
            {teamState.redThrees.map((card) => (
              <PlayingCard key={card.id} card={card} size="mesa" />
            ))}
          </span>
        ) : null}
        {variant.morto ? (
          <span className="area-morto">{teamState.mortoTaken || !morto?.length ? 'pegou o morto' : 'morto na mesa'}</span>
        ) : null}
      </div>
      {teamState.melds.length === 0 ? (
        <p className="area-vazia">{ours ? 'Nada baixado ainda.' : 'Ainda não baixaram.'}</p>
      ) : (
        <div className="area-jogos">
          {teamState.melds.map((meld) => (
            <MeldView
              key={meld.id}
              meld={meld}
              variant={variant}
              pending={ours ? stagedCards(state, meld.id) : []}
              {...(canAdd ? { onPress: (meldId: string) => dispatch({ type: 'separar-em', meldId }) } : {})}
            />
          ))}
        </div>
      )}
    </section>
  );
};

const Center = ({ game }: { readonly game: GameState }) => {
  const top = topOfDiscard(game);
  const blocked = top ? pileBlockReason(game) : null;
  const frozen = top !== undefined && isPileFrozen(game, HUMAN_SEAT);
  return (
    <section className="centro" aria-label="Monte e lixo">
      <div className="pilha">
        <CardBack count={game.stock.length} label="Monte" />
        <span className="pilha-nome">Monte</span>
      </div>
      <div className="pilha">
        {top ? (
          <span className="lixo">
            <PlayingCard card={top} size="mesa" />
            {game.discard.length > 1 ? <span className="lixo-contagem">+{game.discard.length - 1}</span> : null}
          </span>
        ) : (
          <span className="carta carta-mesa carta-vazia" aria-label="Lixo vazio" />
        )}
        <span className="pilha-nome">{blocked ? 'Trancado' : frozen ? 'Congelado' : 'Lixo'}</span>
      </div>
    </section>
  );
};

const StagingTray = ({ state, dispatch }: AreaProps) => {
  const hand = state.game.players[HUMAN_SEAT]?.hand ?? [];
  const byId = new Map(hand.map((card) => [card.id, card]));
  const additions = Object.values(state.staged.additions).reduce((sum, ids) => sum + ids.length, 0);
  if (state.staged.newMelds.length === 0 && additions === 0) return null;
  return (
    <section className="separados" aria-label="Cartas separadas para baixar">
      <div className="area-cabecalho">
        <span className="area-nome">Separado para baixar</span>
        <button type="button" className="botao-texto" onClick={() => dispatch({ type: 'desfazer-separados' })}>
          Devolver à mão
        </button>
      </div>
      <div className="area-jogos">
        {state.staged.newMelds.map((ids) => (
          <div key={ids.join('|')} className="jogo jogo-separado">
            <span className="jogo-cartas">
              {ids.map((id) => {
                const card = byId.get(id);
                return card ? <PlayingCard key={id} card={card} size="mesa" /> : null;
              })}
            </span>
            <span className="jogo-rodape">
              <span className="jogo-total">jogo novo</span>
            </span>
          </div>
        ))}
        {additions > 0 ? (
          <p className="separados-nota">
            {additions} {additions === 1 ? 'carta vai' : 'cartas vão'} para jogos que já estão na mesa.
          </p>
        ) : null}
      </div>
    </section>
  );
};

const StatusLine = ({ state }: { readonly state: TableState }) => {
  const { game, notice, selected } = state;
  const hint = (): string => {
    if (game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo') return 'A mão terminou.';
    if (game.currentPlayer !== HUMAN_SEAT) {
      return `Vez de ${game.players[game.currentPlayer]?.name ?? 'outro jogador'}.`;
    }
    if (game.phase === 'comprar') {
      const blocked = pileBlockReason(game);
      if (blocked) return `Sua vez: compre do monte. ${blocked}`;
      if (isPileFrozen(game, HUMAN_SEAT)) {
        return 'Sua vez: compre do monte. O lixo está congelado: só sai com 2 cartas naturais iguais à de cima.';
      }
      return 'Sua vez: compre do monte, ou escolha as cartas que formam jogo com o lixo e pegue o lixo.';
    }
    if (selected.length === 0) return 'Escolha cartas para baixar, ou uma carta para descartar.';
    if (selected.length === 1) return 'Descarte essa carta ou toque num jogo seu para juntar.';
    return 'Separe as cartas como jogo novo, ou toque num jogo seu para juntar.';
  };
  const showNotice = notice && (notice.tone === 'erro' || game.currentPlayer !== HUMAN_SEAT);
  return (
    <p className={`status${showNotice && notice.tone === 'erro' ? ' status-erro' : ''}`} role="status" aria-live="polite">
      {showNotice ? notice.text : hint()}
    </p>
  );
};

const ActionBar = ({ state, dispatch }: AreaProps) => {
  const { game, selected } = state;
  const myTurn = game.currentPlayer === HUMAN_SEAT && (game.phase === 'comprar' || game.phase === 'jogar');
  const staged = stagedIds(state.staged).length > 0;
  if (!myTurn) {
    return (
      <div className="acoes">
        <button type="button" className="botao" disabled>
          Aguarde a sua vez
        </button>
      </div>
    );
  }
  if (game.phase === 'comprar') {
    const reason = pileBlockReason(game);
    const blocked = reason !== null;
    return (
      <div className="acoes">
        <button type="button" className="botao botao-principal" onClick={() => dispatch({ type: 'comprar' })}>
          Comprar
        </button>
        <button
          type="button"
          className="botao"
          disabled={blocked}
          title={reason ?? undefined}
          onClick={() => dispatch({ type: 'pegar-lixo' })}
        >
          Pegar o lixo
        </button>
        {selected.length >= 3 ? (
          <button type="button" className="botao" onClick={() => dispatch({ type: 'separar-jogo' })}>
            Separar jogo
          </button>
        ) : null}
      </div>
    );
  }
  return (
    <div className="acoes">
      {selected.length >= 3 ? (
        <button type="button" className="botao" onClick={() => dispatch({ type: 'separar-jogo' })}>
          Separar jogo
        </button>
      ) : null}
      {staged ? (
        <button type="button" className="botao botao-principal" onClick={() => dispatch({ type: 'baixar' })}>
          Baixar
        </button>
      ) : null}
      <button
        type="button"
        className={`botao${staged ? '' : ' botao-principal'}`}
        disabled={selected.length !== 1}
        onClick={() => dispatch({ type: 'descartar' })}
      >
        Descartar
      </button>
      {selected.length > 0 ? (
        <button type="button" className="botao botao-discreto" onClick={() => dispatch({ type: 'limpar' })}>
          Limpar
        </button>
      ) : null}
    </div>
  );
};
