import exampleData from '../example_api_response.json';

const NCAA_LOGO_BASE = 'https://www.ncaa.com';

/* ── Sport / Division / Year configuration ── */

export const SPORTS = [
  { value: 'basketball-men', label: 'Men\'s Basketball' },
  { value: 'basketball-women', label: 'Women\'s Basketball' },
  { value: 'football', label: 'Football' },
];

export const DIVISIONS_BY_SPORT = {
  'basketball-men': [
    { value: 'd1', label: 'Division I' },
    { value: 'd2', label: 'Division II' },
    { value: 'd3', label: 'Division III' },
  ],
  'basketball-women': [
    { value: 'd1', label: 'Division I' },
    { value: 'd2', label: 'Division II' },
    { value: 'd3', label: 'Division III' },
  ],
  football: [
    { value: 'fbs', label: 'FBS' },
    { value: 'fcs', label: 'FCS' },
  ],
};

const CURRENT_YEAR = new Date().getFullYear();
export const MIN_YEAR = 2020;

export function getYearOptions(sport) {
  const years = [];
  // Football brackets are only available for 2025 in the API
  if (sport === 'football') {
    return [2025];
  }
  for (let y = CURRENT_YEAR; y >= MIN_YEAR; y--) {
    years.push(y);
  }
  return years;
}

export const DEFAULT_SPORT = 'basketball-men';
export const DEFAULT_DIVISION = 'd1';
export const DEFAULT_YEAR = 2026;

/* ── Helpers ── */

export function getRoundFromBracketId(bracketPositionId) {
  return Math.floor(bracketPositionId / 100);
}

export function getLogoUrl(team) {
  if (!team?.logoUrl) return null;
  return NCAA_LOGO_BASE + team.logoUrl;
}

export function decodeHtml(str) {
  if (!str) return str;
  return str
    .replace(/&#174;/g, '®')
    .replace(/&#169;/g, '©')
    .replace(/&amp;/g, '&');
}

/* ── Bracket tree building ── */

export function buildBracketTree(games) {
  const byPosition = {};
  const feeders = {};

  for (const game of games) {
    byPosition[game.bracketPositionId] = game;
  }

  for (const game of games) {
    const target = game.victorBracketPositionId;
    if (target) {
      if (!feeders[target]) feeders[target] = [];
      feeders[target].push(game);
    }
  }

  for (const key of Object.keys(feeders)) {
    feeders[key].sort((a, b) => a.bracketPositionId - b.bracketPositionId);
  }

  return { byPosition, feeders };
}

/**
 * Build region map dynamically from the championship's `regions` array.
 * Handles brackets where region titles may be empty (D2, D3, FCS).
 * Skips the "center" region (CC) and the play-in region (TT) if present.
 */
const REGION_CSS_CLASSES = ['east', 'west', 'south', 'midwest', 'region-5', 'region-6'];
const DEFAULT_REGION_NAMES = ['Region 1', 'Region 2', 'Region 3', 'Region 4', 'Region 5', 'Region 6'];
export function buildRegionMap(championship) {
  const regions = championship.regions || [];
  const map = {};
  // Filter to only bracket regions (skip center CC and play-in TT)
  const bracketRegions = regions.filter(
    (r) => r.regionCode !== 'CC' && r.regionCode !== 'TT'
  );

  for (const r of bracketRegions) {
    const name = (r.title || '').trim();
    const idx = Object.keys(map).length;
    map[r.sectionId] = {
      name: name || DEFAULT_REGION_NAMES[idx] || `Region ${r.sectionId}`,
      cssClass: REGION_CSS_CLASSES[idx] || `region-${idx}`,
    };
  }

  return map;
}

/**
 * Organize games into structural groups.
 * Handles three bracket shapes:
 *
 * 1. Flat brackets (FBS CFP): no sectionIds at all → isFlat=true, single tree.
 * 2. Region-based brackets (D1 basketball): sectionIds map to spatial regions
 *    (multiple rounds share a sectionId). Rendered as 4-quadrant + center.
 * 3. Round-based brackets (D2, D3, FCS): sectionIds map 1-to-1 with rounds
 *    (each section is a single round). These are rendered as flat brackets.
 *    For "reseed" brackets (D2) where the tree is disconnected, we
 *    synthetically link orphan roots to the lowest-round unlinked games.
 */
export function organizeGames(championship) {
  const games = championship.games || [];
  const { byPosition, feeders } = buildBracketTree(games);

  // Find root games (no victorBracketPositionId)
  const roots = games.filter((g) => !g.victorBracketPositionId);

  // Detect if any game has a non-null sectionId
  const hasRegions = games.some((g) => g.sectionId != null);

  // ── Flat bracket (no sectionIds at all, e.g. FBS CFP) ──
  if (!hasRegions) {
    const flatRoot = roots[0] || null;
    return {
      isFlat: true,
      flatRoot,
      firstFour: [],
      regionRoots: {},
      finalFour: [],
      championship: flatRoot,
      feeders,
      byPosition,
    };
  }

  // ── Check whether sectionIds map to rounds (round-based) or regions ──
  // Round-based: each sectionId corresponds to exactly one round number.
  const sectionRounds = {};
  for (const g of games) {
    if (g.sectionId == null) continue;
    const round = getRoundFromBracketId(g.bracketPositionId);
    if (!sectionRounds[g.sectionId]) sectionRounds[g.sectionId] = new Set();
    sectionRounds[g.sectionId].add(round);
  }
  const isRoundBased = Object.values(sectionRounds).every((s) => s.size === 1);

  // ── Round-based bracket (D2, D3, FCS) → treat as flat ──
  if (isRoundBased) {
    // Find the single overall root (highest-round root game)
    const overallRoot = roots.reduce((best, g) => {
      if (!best) return g;
      return getRoundFromBracketId(g.bracketPositionId) > getRoundFromBracketId(best.bracketPositionId)
        ? g : best;
    }, null);

    // For disconnected/reseed brackets (e.g. D2): some games have no feeders
    // and are not themselves fed by anyone in the tree below the root. Synthetically
    // link orphan root games (lower rounds) to the lowest-round leaf games in the
    // final bracket that have no feeders.
    if (roots.length > 1 && overallRoot) {
      // Collect the "final bracket" games: everything reachable from overallRoot
      const finalBracketIds = new Set();
      const queue = [overallRoot.bracketPositionId];
      while (queue.length > 0) {
        const id = queue.pop();
        finalBracketIds.add(id);
        for (const child of (feeders[id] || [])) {
          queue.push(child.bracketPositionId);
        }
      }

      // Find leaf games in the final bracket (games with no feeders)
      const finalLeaves = [];
      for (const id of finalBracketIds) {
        if (!feeders[id] || feeders[id].length === 0) {
          finalLeaves.push(byPosition[id]);
        }
      }
      finalLeaves.sort((a, b) => a.bracketPositionId - b.bracketPositionId);

      // Orphan roots = roots not in the final bracket, sorted by bracketPositionId
      const orphanRoots = roots
        .filter((g) => !finalBracketIds.has(g.bracketPositionId))
        .sort((a, b) => a.bracketPositionId - b.bracketPositionId);

      // Link orphans to final leaves: distribute evenly
      if (orphanRoots.length > 0 && finalLeaves.length > 0) {
        const perLeaf = Math.ceil(orphanRoots.length / finalLeaves.length);
        let orphanIdx = 0;
        for (const leaf of finalLeaves) {
          const synthFeeders = [];
          for (let i = 0; i < perLeaf && orphanIdx < orphanRoots.length; i++, orphanIdx++) {
            synthFeeders.push(orphanRoots[orphanIdx]);
          }
          if (synthFeeders.length > 0) {
            feeders[leaf.bracketPositionId] = synthFeeders;
          }
        }
      }
    }

    return {
      isFlat: true,
      flatRoot: overallRoot,
      firstFour: [],
      regionRoots: {},
      finalFour: [],
      championship: overallRoot,
      feeders,
      byPosition,
    };
  }

  // ── Region-based bracket (D1 basketball) ──

  // Determine the play-in sectionId (TT region) if it exists
  const regions = championship.regions || [];
  const playInRegion = regions.find((r) => r.regionCode === 'TT');
  const centerRegion = regions.find((r) => r.regionCode === 'CC');
  const playInSectionId = playInRegion?.sectionId ?? null;
  const centerSectionId = centerRegion?.sectionId ?? null;

  // Collect the "real" region sectionIds (not play-in, not center)
  const regionSectionIds = new Set();
  for (const g of games) {
    if (g.sectionId != null && g.sectionId !== playInSectionId && g.sectionId !== centerSectionId) {
      regionSectionIds.add(g.sectionId);
    }
  }

  // Group games by round
  const roundBuckets = {};
  for (const game of games) {
    const round = getRoundFromBracketId(game.bracketPositionId);
    if (!roundBuckets[round]) roundBuckets[round] = [];
    roundBuckets[round].push(game);
  }
  const roundNumbers = Object.keys(roundBuckets).map(Number).sort((a, b) => a - b);

  // Find the championship game
  const champGame = roots[0] || null;
  const champRound = champGame
    ? getRoundFromBracketId(champGame.bracketPositionId)
    : roundNumbers[roundNumbers.length - 1];

  // Semifinal round: the round that feeds into championship
  const semiRound = roundNumbers.length > 1
    ? roundNumbers[roundNumbers.indexOf(champRound) - 1] ?? null
    : null;

  // Find region roots: walk from each semi's feeders into the region sections
  const regionRoots = {};
  if (semiRound != null) {
    const semis = roundBuckets[semiRound] || [];
    function findRegionRoot(game) {
      if (game.sectionId != null && regionSectionIds.has(game.sectionId)) {
        return game;
      }
      const children = feeders[game.bracketPositionId] || [];
      for (const child of children) {
        const found = findRegionRoot(child);
        if (found) return found;
      }
      return null;
    }

    for (const semi of semis) {
      const children = feeders[semi.bracketPositionId] || [];
      for (const child of children) {
        const regionRoot = findRegionRoot(child);
        if (regionRoot && regionRoot.sectionId != null) {
          regionRoots[regionRoot.sectionId] = regionRoot;
        }
      }
    }
  }

  // Fallback: find the deepest game in each region section
  if (Object.keys(regionRoots).length === 0) {
    for (const game of games) {
      if (game.sectionId != null && regionSectionIds.has(game.sectionId)) {
        const existing = regionRoots[game.sectionId];
        if (!existing || getRoundFromBracketId(game.bracketPositionId) > getRoundFromBracketId(existing.bracketPositionId)) {
          regionRoots[game.sectionId] = game;
        }
      }
    }
  }

  // First Four: games in the play-in section
  const firstFour = playInSectionId != null
    ? games.filter((g) => g.sectionId === playInSectionId).sort((a, b) => a.bracketPositionId - b.bracketPositionId)
    : [];

  // Semifinals
  const finalFour = semiRound != null
    ? (roundBuckets[semiRound] || []).sort((a, b) => a.bracketPositionId - b.bracketPositionId)
    : [];

  return { isFlat: false, flatRoot: null, firstFour, regionRoots, finalFour, championship: champGame, feeders, byPosition };
}

/* ── Data fetching ── */

export async function fetchBracketData(sport, division, year) {
  const isDefault = sport === DEFAULT_SPORT && division === DEFAULT_DIVISION && year === DEFAULT_YEAR;

  try {
    const resp = await fetch(`/brackets/${encodeURIComponent(sport)}/${encodeURIComponent(division)}/${encodeURIComponent(year)}`);
    if (resp.ok) {
      const data = await resp.json();
      return data.championships?.[0] || data;
    }
  } catch {
    // API not available
  }

  // Fall back to bundled JSON only for the default selection
  if (isDefault) {
    return exampleData.championships[0];
  }

  throw new Error(`Could not load bracket for ${sport} ${division} ${year}. Is the API running on localhost:3000?`);
}
