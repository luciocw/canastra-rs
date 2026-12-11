import { teamOf, variantOf, winningTeam, type GameState, type TeamHandScore } from '@canastra/engine';
import { HUMAN_SEAT, teamName } from '../labels.js';

interface HandSummaryProps {
  readonly game: GameState;
  readonly onNextHand: () => void;
  readonly onNewGame: () => void;
  readonly onShowTable: () => void;
}

const ROWS: ReadonlyArray<{ readonly key: keyof Omit<TeamHandScore, 'canastras'>; readonly label: string }> = [
  { key: 'meldPoints', label: 'Cartas na mesa' },
  { key: 'canastraBonus', label: 'Canastras' },
  { key: 'redThrees', label: '3 vermelhos' },
  { key: 'goOut', label: 'Batida' },
  { key: 'morto', label: 'Morto' },
  { key: 'noMeld', label: 'Sem baixar' },
  { key: 'hand', label: 'Cartas na mão' },
];

const signed = (value: number): string => (value > 0 ? `+${value}` : String(value));

const plural = (count: number, one: string, many: string): string => `${count} ${count === 1 ? one : many}`;

/** "1 real, 2 sujas": quantas canastras de cada tipo a dupla fez. */
export const canastraDetail = (canastras: TeamHandScore['canastras']): string =>
  [
    canastras.real > 0 ? plural(canastras.real, 'real', 'reais') : '',
    canastras.limpa > 0 ? plural(canastras.limpa, 'limpa', 'limpas') : '',
    canastras.suja > 0 ? plural(canastras.suja, 'suja', 'sujas') : '',
  ]
    .filter(Boolean)
    .join(', ');

/** Placar do fim da mão, com o que cada dupla somou e perdeu. */
export const HandSummary = ({ game, onNextHand, onNewGame, onShowTable }: HandSummaryProps) => {
  const result = game.history.at(-1);
  if (!result) return null;
  const variant = variantOf(game);
  const winner = winningTeam(game);
  const ourTeam = teamOf(game, HUMAN_SEAT);
  const wentOutName =
    result.wentOut === null
      ? 'O monte acabou.'
      : result.wentOut === HUMAN_SEAT
        ? 'Você bateu.'
        : `${game.players[result.wentOut]?.name ?? 'Alguém'} bateu.`;
  const title =
    winner === null
      ? `Fim da mão ${result.handNumber}`
      : winner === ourTeam
        ? game.mode === 'duplas'
          ? 'Vocês ganharam a partida'
          : 'Você ganhou a partida'
        : `${teamName(game, winner)} ${game.mode === 'duplas' ? 'ganharam' : 'ganhou'} a partida`;
  const hasCanastra = (team: TeamHandScore): boolean =>
    team.canastras.real + team.canastras.limpa + team.canastras.suja > 0;
  const rows = ROWS.filter((row) =>
    result.teams.some((team) => team[row.key] !== 0 || (row.key === 'canastraBonus' && hasCanastra(team))),
  );
  // Na tradicional, sem canastra real as limpas e sujas não somam bônus.
  const unpaid = (team: TeamHandScore): boolean =>
    variant.bonusNeedsReal && team.canastras.real === 0 && hasCanastra(team);

  return (
    <div className="painel-fundo" role="dialog" aria-modal="true" aria-labelledby="resumo-titulo">
      <div className="painel">
        <h2 id="resumo-titulo" className="painel-titulo">
          {title}
        </h2>
        <p className="painel-sub">{wentOutName}</p>
        <table className="resumo">
          <thead>
            <tr>
              <th scope="col">
                <span className="sr-only">Item</span>
              </th>
              {result.teams.map((_, team) => (
                <th key={team} scope="col">
                  {teamName(game, team)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <th scope="row">{row.label}</th>
                {result.teams.map((team, index) => (
                  <td key={index}>
                    {signed(team[row.key])}
                    {row.key === 'canastraBonus' && hasCanastra(team) ? (
                      <span className="resumo-detalhe">
                        {canastraDetail(team.canastras)}
                        {unpaid(team) ? ', sem real não valem' : ''}
                      </span>
                    ) : null}
                  </td>
                ))}
              </tr>
            ))}
            <tr className="resumo-mao">
              <th scope="row">Nesta mão</th>
              {result.teams.map((team, index) => (
                <td key={index}>{signed(team.total)}</td>
              ))}
            </tr>
            <tr className="resumo-total">
              <th scope="row">Placar</th>
              {game.scores.map((score, index) => (
                <td key={index}>{score.toLocaleString('pt-BR')}</td>
              ))}
            </tr>
          </tbody>
        </table>
        {winner === null ? (
          <p className="painel-sub">Ganha quem passar de {variant.target.toLocaleString('pt-BR')} pontos.</p>
        ) : null}
        <div className="painel-acoes">
          <button type="button" className="botao" onClick={onShowTable}>
            Ver a mesa
          </button>
          {winner === null ? (
            <button type="button" className="botao botao-principal" onClick={onNextHand}>
              Dar a próxima mão
            </button>
          ) : (
            <button type="button" className="botao botao-principal" onClick={onNewGame}>
              Jogar de novo
            </button>
          )}
        </div>
      </div>
    </div>
  );
};
