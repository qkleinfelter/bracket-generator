import { getLogoUrl } from './bracketUtils';

export default function GameCard({ game, className = '' }) {
  const topTeam = game.teams?.find((t) => t.isTop);
  const bottomTeam = game.teams?.find((t) => !t.isTop);
  const isFinal = game.gameState === 'F';
  const isLive = game.gameState === 'I';
  const isPending = game.gameState === 'P' || !game.gameState;

  return (
    <div className={`game-card ${isFinal ? 'final' : ''} ${className}`}>
      {isFinal && <span className="game-status final">Final</span>}
      {isLive && <span className="game-status live">Live</span>}
      {isPending && game.startDate && (
        <span className="game-status upcoming">{game.startDate}</span>
      )}
      <TeamRow team={topTeam} isFinal={isFinal} />
      <TeamRow team={bottomTeam} isFinal={isFinal} />
    </div>
  );
}

function TeamRow({ team, isFinal }) {
  if (!team || !team.isVisible) {
    return (
      <div className="team-row tbd">
        <span className="team-seed">–</span>
        <span className="team-name">TBD</span>
        <span className="team-score"></span>
      </div>
    );
  }

  const isWinner = isFinal && team.isWinner;
  const isLoser = isFinal && !team.isWinner;
  const logoUrl = getLogoUrl(team);

  return (
    <div
      className={`team-row ${isWinner ? 'winner' : ''} ${isLoser ? 'loser' : ''}`}
    >
      <span className="team-seed">{team.seed}</span>
      {logoUrl && (
        <img
          className="team-logo"
          src={logoUrl}
          alt={team.nameShort}
          loading="lazy"
          onError={(e) => {
            e.target.style.display = 'none';
          }}
        />
      )}
      <span className="team-name" title={team.nameFull}>
        {team.nameShort || team.textOverride || 'TBD'}
      </span>
      <span className="team-score">{team.score || ''}</span>
    </div>
  );
}
