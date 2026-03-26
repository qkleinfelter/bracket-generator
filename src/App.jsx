import { useState, useEffect, useCallback } from 'react';
import {
  fetchBracketData,
  organizeGames,
  buildRegionMap,
  decodeHtml,
  DEFAULT_SPORT,
  DEFAULT_DIVISION,
  DEFAULT_YEAR,
} from './bracketUtils';
import BracketSelector from './BracketSelector';
import GameCard from './GameCard';
import RegionBracket, { BracketMatchup } from './RegionBracket';

export default function App() {
  const [sport, setSport] = useState(DEFAULT_SPORT);
  const [division, setDivision] = useState(DEFAULT_DIVISION);
  const [year, setYear] = useState(DEFAULT_YEAR);

  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async (s, d, y) => {
    setLoading(true);
    setError(null);
    try {
      const champ = await fetchBracketData(s, d, y);
      setData(champ);
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load(sport, division, year);
  }, [sport, division, year, load]);

  function handleSelectorChange({ sport: s, division: d, year: y }) {
    setSport(s);
    setDivision(d);
    setYear(y);
  }

  // Render the selector + header regardless of state
  const title = data ? decodeHtml(data.title) : '';

  const selectorBar = (
    <BracketSelector
      sport={sport}
      division={division}
      year={year}
      onChange={handleSelectorChange}
      loading={loading}
    />
  );

  if (loading) {
    return (
      <div>
        <header className="bracket-header">
          <h1>NCAA Championship Bracket</h1>
          {selectorBar}
        </header>
        <div className="loading">
          <div className="loading-spinner" />
          Loading bracket...
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div>
        <header className="bracket-header">
          <h1>NCAA Championship Bracket</h1>
          {selectorBar}
        </header>
        <div className="error">
          <p>{error}</p>
          <button onClick={() => load(sport, division, year)}>Retry</button>
        </div>
      </div>
    );
  }

  const { isFlat, flatRoot, firstFour, regionRoots, finalFour, championship, feeders } = organizeGames(data);
  const regionMap = buildRegionMap(data);
  const regionSectionIds = Object.keys(regionRoots).map(Number).sort((a, b) => a - b);

  const rounds = (data.rounds || []).map((r) => ({
    ...r,
    title: decodeHtml(r.title),
  }));

  // Build four quadrant positions from available regions
  const quadrants = [
    { position: 'top-left', side: 'left' },
    { position: 'top-right', side: 'right' },
    { position: 'bottom-left', side: 'left' },
    { position: 'bottom-right', side: 'right' },
  ];

  // ── Flat bracket (no regions, e.g. football CFP) ──
  if (isFlat && flatRoot) {
    // Split the bracket at the championship: left half and right half
    const champChildren = feeders[flatRoot.bracketPositionId] || [];
    const leftRoot = champChildren[0] || null;
    const rightRoot = champChildren[1] || null;

    return (
      <div>
        <header className="bracket-header">
          <h1>{title || 'NCAA Championship Bracket'}</h1>
          {selectorBar}
        </header>

        <div className="flat-bracket">
          <div className="flat-bracket-half">
            {leftRoot && <BracketMatchup game={leftRoot} feeders={feeders} side="left" />}
          </div>
          <div className="flat-bracket-center">
            <div className="championship-label">
              {rounds[rounds.length - 1]?.title || 'Championship'}
            </div>
            <GameCard game={flatRoot} className="championship-card" />
          </div>
          <div className="flat-bracket-half">
            {rightRoot && <BracketMatchup game={rightRoot} feeders={feeders} side="right" />}
          </div>
        </div>
      </div>
    );
  }

  // ── Regional bracket (basketball-style) ──

  return (
    <div>
      <header className="bracket-header">
        <h1>{title || 'NCAA Championship Bracket'}</h1>
        {selectorBar}
      </header>

      {/* First Four */}
      {firstFour.length > 0 && (
        <div className="first-four-section">
          <div className="first-four-header">
            {rounds.find((r) => r.roundNumber === 1)?.title || 'First Four'}
          </div>
          <div className="first-four-games">
            {firstFour.map((game) => (
              <GameCard key={game.bracketPositionId} game={game} />
            ))}
          </div>
        </div>
      )}

      {/* Main Bracket Grid */}
      <div className="bracket-layout">
        {regionSectionIds.map((sectionId, idx) => {
          const q = quadrants[idx] || quadrants[0];
          const info = regionMap[sectionId] || { name: `Region ${sectionId}`, cssClass: 'east' };
          return (
            <div className={`bracket-quadrant ${q.position}`} key={sectionId}>
              <RegionBracket
                regionInfo={info}
                rootGame={regionRoots[sectionId]}
                feeders={feeders}
                side={q.side}
              />
            </div>
          );
        })}

        {/* Center: Semifinals + Championship */}
        <div className="bracket-center">
          <div className="final-four-section">
            {finalFour.length > 0 && (
              <div className="final-four-label">
                {rounds.length >= 2 ? rounds[rounds.length - 2]?.title || 'Semifinals' : 'Semifinals'}
              </div>
            )}
            {finalFour.map((game) => (
              <GameCard key={game.bracketPositionId} game={game} />
            ))}
            {championship && (
              <>
                <div className="championship-label">
                  {rounds.length >= 1 ? rounds[rounds.length - 1]?.title || 'Championship' : 'Championship'}
                </div>
                <GameCard game={championship} className="championship-card" />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
