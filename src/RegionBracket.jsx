import GameCard from './GameCard';

/**
 * Recursively renders a bracket matchup tree.
 * For left-side: feeders on left, game on right → flows left to right
 * For right-side: game on left, feeders on right → flows right to left
 */
function isByeGame(g) {
  return !g.teams || g.teams.length === 0;
}

export function BracketMatchup({ game, feeders, side, depth = 0 }) {
  const children = feeders[game.bracketPositionId] || [];
  const bye = isByeGame(game);

  // Leaf node or only 1 feeder (e.g., First Four play-in): render as leaf
  if (children.length < 2) {
    return (
      <div className={`matchup-leaf${bye ? ' bye-spacer' : ''}`}>
        <GameCard game={game} className={bye ? 'bye-game' : ''} />
      </div>
    );
  }

  const topChild = children[0];
  const bottomChild = children[1];
  const topIsBye = topChild && isByeGame(topChild);
  const bottomIsBye = bottomChild && isByeGame(bottomChild);

  const feederElements = (
    <div className="matchup-feeders">
      <div className={`matchup-feeder top ${side}${topIsBye ? ' bye' : ''}`}>
        {topChild && <BracketMatchup game={topChild} feeders={feeders} side={side} depth={depth + 1} />}
      </div>
      <div className={`matchup-feeder bottom ${side}${bottomIsBye ? ' bye' : ''}`}>
        {bottomChild && <BracketMatchup game={bottomChild} feeders={feeders} side={side} depth={depth + 1} />}
      </div>
    </div>
  );

  const gameElement = (
    <div className={`matchup-game ${side}`}>
      <GameCard game={game} />
    </div>
  );

  return (
    <div className={`bracket-matchup ${side}`}>
      {side === 'left' ? (
        <>
          {feederElements}
          {gameElement}
        </>
      ) : (
        <>
          {gameElement}
          {feederElements}
        </>
      )}
    </div>
  );
}

export default function RegionBracket({ regionInfo, rootGame, feeders, side }) {
  if (!rootGame) return null;

  return (
    <div className="region-bracket">
      <div className={`region-header ${regionInfo.cssClass}`}>{regionInfo.name}</div>
      <BracketMatchup game={rootGame} feeders={feeders} side={side} />
    </div>
  );
}
