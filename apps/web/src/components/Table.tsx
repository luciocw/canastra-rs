import {
  isPileFrozen,
  pileBlockReason,
  sortByRank,
  sortBySuit,
  tablePoints,
  teamOf,
  topOfDiscard,
  variantOf,
  type Card,
  type GameState,
} from '@canastra/engine';
import { useEffect, useRef, useState } from 'react';
import { discardedBy, HUMAN_SEAT, teamName } from '../labels.js';
import {
  BOT_DELAY_MS,
  LEVEL_NAMES,
  levelFor,
  loadBotSpeed,
  loadDifficulty,
  loadMeldLayout,
  recordHand,
  saveBotSpeed,
  saveMeldLayout,
  type BotSpeed,
  type MeldLayout,
} from '../storage.js';
import { freshCards, stagedIds, useTable, type TableCommand, type TableState } from '../useTable.js';
import { Hand } from './Hand.js';
import { HandSummary } from './HandSummary.js';
import { HistorySheet } from './HistorySheet.js';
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
  const [speed, setSpeed] = useState<BotSpeed>(loadBotSpeed);
  const [difficulty] = useState(loadDifficulty);
  const [layout, setLayout] = useState<MeldLayout>(loadMeldLayout);
  const [level, setLevel] = useState(() => levelFor(difficulty, initial.variantId));
  const { state, dispatch } = useTable(initial, BOT_DELAY_MS[speed], level);
  useShowOurMeldsOnOurTurn(state.game);
  useHandResults(state.game, (won) => {
    const record = recordHand(state.game.variantId, won);
    if (difficulty === 'auto') setLevel(record.level);
  });
  const [order, setOrder] = useState<SortOrder>('naipe');
  const [rulesOpen, setRulesOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  // Mão cujo placar a pessoa fechou para olhar a mesa; o placar volta na mão seguinte.
  const [tableViewHand, setTableViewHand] = useState<number | null>(null);
  const { game } = state;
  const variant = variantOf(game);
  const ourTeam = teamOf(game, HUMAN_SEAT);
  const otherTeams = game.teams.map((_, index) => index).filter((index) => index !== ourTeam);

  return (
    <div className={`mesa mesa-jogos-${layout}`}>
      <header className="mesa-topo">
        <button type="button" className="botao-icone" onClick={onLeave} aria-label="Voltar ao início">
          ‹
        </button>
        <div className="mesa-titulo">
          <span className="mesa-variante">{variant.name}</span>
          <span className="mesa-mao">
            Mão {game.handNumber} · até {variant.target.toLocaleString('pt-BR')} · bots {LEVEL_NAMES[level]}
          </span>
        </div>
        <Scoreboard game={game} />
        <button
          type="button"
          className="botao-icone"
          onClick={() => setHistoryOpen(true)}
          aria-label="Ver as jogadas e os ajustes da mesa"
        >
          ≡
        </button>
        <button type="button" className="botao-icone" onClick={() => setRulesOpen(true)} aria-label="Ver as regras">
          ?
        </button>
      </header>

      <div className={`mesa-sala mesa-sala-${game.mode}`}>
        {/* A toalha verde com a borda de madeira; os jogadores sentam em volta. */}
        <div className="mesa-borda">
          <main className="mesa-feltro">
            {otherTeams.map((team) => (
              <TeamArea key={team} game={game} team={team} state={state} dispatch={dispatch} />
            ))}
            <Center game={game} />
            <TeamArea game={game} team={ourTeam} state={state} dispatch={dispatch} />
            <StagingTray state={state} dispatch={dispatch} />
          </main>
        </div>
        <Seats game={game} />
      </div>

      <footer className="mesa-base">
        <div className="mao-cabecalho">
          <StatusLine state={state} />
          <div className="mao-ferramentas">
            <span>{handCards(state).length} na mão</span>
            <button
              type="button"
              className="botao-texto"
              onClick={() => setOrder(order === 'naipe' ? 'valor' : 'naipe')}
              aria-label={`Ordenar por ${order === 'naipe' ? 'valor' : 'naipe'}`}
            >
              Por {order === 'naipe' ? 'valor' : 'naipe'}
            </button>
          </div>
        </div>
        <Hand
          cards={order === 'naipe' ? sortBySuit(handCards(state)) : sortByRank(handCards(state))}
          selected={state.selected}
          fresh={freshCards(state)}
          onToggle={(cardId) => dispatch({ type: 'alternar', cardId })}
          disabled={game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo'}
        />
        <ActionBar state={state} dispatch={dispatch} onShowSummary={() => setTableViewHand(null)} />
      </footer>

      {(game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo') && tableViewHand !== game.handNumber ? (
        <HandSummary
          game={game}
          onNextHand={() => dispatch({ type: 'proxima-mao' })}
          onNewGame={onNewGame}
          onShowTable={() => setTableViewHand(game.handNumber)}
        />
      ) : null}
      <RulesSheet variant={variant} open={rulesOpen} onClose={() => setRulesOpen(false)} />
      <HistorySheet
        game={game}
        open={historyOpen}
        onClose={() => setHistoryOpen(false)}
        speed={speed}
        onSpeed={(next) => {
          saveBotSpeed(next);
          setSpeed(next);
        }}
        layout={layout}
        onLayout={(next) => {
          saveMeldLayout(next);
          setLayout(next);
        }}
      />
    </div>
  );
};

/**
 * Avisa uma vez, quando uma mão jogada nesta tela termina, se a dupla (ou a
 * pessoa, no mano a mano) fez mais pontos que os adversários. Uma partida
 * retomada já com a mão encerrada não conta de novo.
 */
const useHandResults = (game: GameState, onResult: (won: boolean) => void): void => {
  const playing = useRef(game.phase === 'comprar' || game.phase === 'jogar');
  const report = useRef(onResult);
  useEffect(() => {
    report.current = onResult;
  });
  useEffect(() => {
    const ended = game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo';
    if (!ended) {
      playing.current = true;
      return;
    }
    if (!playing.current) return;
    playing.current = false;
    const result = game.history.at(-1);
    if (!result) return;
    const ours = teamOf(game, HUMAN_SEAT);
    const mine = result.teams[ours]?.total ?? 0;
    const best = Math.max(...result.teams.filter((_, team) => team !== ours).map((team) => team.total));
    report.current(mine > best);
  }, [game]);
};

/**
 * Quando chega a vez da pessoa e a toalha não mostra tudo (celular com muitos
 * jogos), rola até os jogos dela, que são os que ela vai tocar.
 */
const useShowOurMeldsOnOurTurn = (game: GameState): void => {
  const myTurn = game.currentPlayer === HUMAN_SEAT && game.phase === 'comprar';
  useEffect(() => {
    if (!myTurn) return;
    const ours = document.querySelector('.mesa-feltro > .area-nossa');
    if (ours && typeof ours.scrollIntoView === 'function') {
      ours.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    }
  }, [myTurn]);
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

const inHand = (game: GameState): boolean => game.phase === 'comprar' || game.phase === 'jogar';

/** Pontos com sinal: +350, −200, 0. */
export const signed = (points: number): string =>
  points > 0 ? `+${points.toLocaleString('pt-BR')}` : points < 0 ? `−${Math.abs(points).toLocaleString('pt-BR')}` : '0';

/**
 * Placar da partida e, durante a mão, quanto cada time já tem na mesa:
 * cartas baixadas, canastras e 3 vermelhos. É parcial: as cartas na mão, a
 * batida e o morto só entram no fim da mão.
 */
const Scoreboard = ({ game }: { readonly game: GameState }) => {
  const table = inHand(game) ? tablePoints(game) : null;
  return (
    <div className="placar" aria-label="Placar">
      {game.scores.map((score, team) => (
        <span key={team} className={`placar-time${team === teamOf(game, HUMAN_SEAT) ? ' placar-nosso' : ''}`}>
          <span className="placar-nome">{teamName(game, team)}</span>
          <span className="placar-pontos">{score.toLocaleString('pt-BR')}</span>
          {table ? (
            <span className="placar-parcial">
              <span className="sr-only">na mesa nesta mão: </span>
              {signed(table[team] ?? 0)}
            </span>
          ) : null}
        </span>
      ))}
    </div>
  );
};

/**
 * Lugar de cada jogador em volta da mesa, no sentido em que a vez anda:
 * você embaixo, quem joga depois à esquerda, a dupla em frente e o último à
 * direita. No mano a mano o adversário senta em frente.
 */
const seatPlace = (game: GameState, seat: number): string => {
  if (seat === HUMAN_SEAT) return 'baixo';
  if (game.mode === 'individual') return 'topo';
  return ['baixo', 'esquerda', 'topo', 'direita'][(seat - HUMAN_SEAT + 4) % 4] ?? 'topo';
};

const Seats = ({ game }: { readonly game: GameState }) => (
  <ul className="assentos">
    {game.players.map((player, seat) => {
      const you = seat === HUMAN_SEAT;
      const partner = !you && game.mode === 'duplas' && teamOf(game, seat) === teamOf(game, HUMAN_SEAT);
      const active = game.currentPlayer === seat && (game.phase === 'comprar' || game.phase === 'jogar');
      const count = `${player.hand.length} ${player.hand.length === 1 ? 'carta' : 'cartas'}`;
      return (
        <li
          key={seat}
          className={`assento assento-${seatPlace(game, seat)}${active ? ' assento-ativo' : ''}${partner ? ' assento-parceiro' : ''}`}
          aria-label={you ? `Você${active ? ', sua vez' : ''}` : `${player.name}${partner ? ', sua dupla' : ''}, ${count}`}
        >
          <span className="assento-nome">{player.name}</span>
          {partner ? (
            <span className="assento-dupla" aria-hidden="true">
              dupla
            </span>
          ) : null}
          {you ? (
            active ? (
              <span className="assento-vez" aria-hidden="true">
                sua vez
              </span>
            ) : null
          ) : (
            <span className="assento-cartas" aria-hidden="true">
              {player.hand.length}
            </span>
          )}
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
  const choosingPileTarget = ours && game.phase === 'comprar' && state.pileTargets.length > 0;
  const morto = game.mortos[team];
  return (
    <section className={`area${ours ? ' area-nossa' : ''}`} aria-label={`Jogos de ${teamName(game, team)}`}>
      <div className="area-cabecalho">
        <span className="area-nome">{ours && game.mode === 'duplas' ? 'Nossos jogos' : `Jogos de ${teamName(game, team)}`}</span>
        {teamState.melds.length > 0 || teamState.redThrees.length > 0 ? (
          <span className="area-pontos">{signed(tablePoints(game)[team] ?? 0)} pts</span>
        ) : null}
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
              highlight={choosingPileTarget && state.pileTargets.includes(meld.id)}
              {...(canAdd ? { onPress: (meldId: string) => dispatch({ type: 'separar-em', meldId }) } : {})}
              {...(choosingPileTarget && state.pileTargets.includes(meld.id)
                ? { onPress: (meldId: string) => dispatch({ type: 'lixo-em', meldId }) }
                : {})}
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
  const from = discardedBy(game);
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
        {from ? <span className="pilha-autor">de {from}</span> : null}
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
        return 'Sua vez: compre do monte. Lixo congelado: só sai com 2 naturais iguais à de cima.';
      }
      return 'Sua vez: compre do monte ou pegue o lixo.';
    }
    if (selected.length === 0) return 'Escolha cartas para baixar ou uma para descartar.';
    if (selected.length === 1) return 'Descarte essa carta ou toque num jogo seu.';
    return 'Separe como jogo novo ou toque num jogo seu.';
  };
  const showNotice =
    notice &&
    (notice.tone === 'erro' ||
      game.currentPlayer !== HUMAN_SEAT ||
      state.pileTargets.length > 0 ||
      (game.phase === 'jogar' && selected.length === 0));
  return (
    <p className={`status${showNotice && notice.tone === 'erro' ? ' status-erro' : ''}`} role="status" aria-live="polite">
      {showNotice ? notice.text : hint()}
    </p>
  );
};

const ActionBar = ({ state, dispatch, onShowSummary }: AreaProps & { readonly onShowSummary: () => void }) => {
  const { game, selected } = state;
  const myTurn = game.currentPlayer === HUMAN_SEAT && (game.phase === 'comprar' || game.phase === 'jogar');
  const staged = stagedIds(state.staged).length > 0;
  if (game.phase === 'fim-da-mao' || game.phase === 'fim-de-jogo') {
    return (
      <div className="acoes">
        <button type="button" className="botao botao-principal" onClick={onShowSummary}>
          Ver o placar
        </button>
      </div>
    );
  }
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
        {staged ? 'Baixar e descartar' : 'Descartar'}
      </button>
      {selected.length > 0 ? (
        <button type="button" className="botao botao-discreto" onClick={() => dispatch({ type: 'limpar' })}>
          Limpar
        </button>
      ) : null}
    </div>
  );
};
