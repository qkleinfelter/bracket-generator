// Standalone test - inlines the key detection logic
const BRACKETS = [
  ['basketball-men', 'd1', 2026],
  ['basketball-men', 'd2', 2026],
  ['basketball-men', 'd3', 2026],
  ['football', 'fbs', 2025],
  ['football', 'fcs', 2025],
];

function getRound(bpid) { return Math.floor(bpid / 100); }

function buildFeeders(games) {
  const byPos = {};
  const feeders = {};
  for (const g of games) byPos[g.bracketPositionId] = g;
  for (const g of games) {
    const t = g.victorBracketPositionId;
    if (t) { if (!feeders[t]) feeders[t] = []; feeders[t].push(g); }
  }
  for (const k of Object.keys(feeders)) feeders[k].sort((a,b) => a.bracketPositionId - b.bracketPositionId);
  return { byPos, feeders };
}

function treeDepth(bpid, feeders) {
  const ch = feeders[bpid] || [];
  if (ch.length === 0) return 1;
  return 1 + Math.max(...ch.map(c => treeDepth(c.bracketPositionId, feeders)));
}

function countReachable(bpid, feeders) {
  let count = 0;
  const q = [bpid];
  while (q.length > 0) { count++; const id = q.pop(); for (const c of (feeders[id] || [])) q.push(c.bracketPositionId); }
  return count;
}

for (const [sport, div, year] of BRACKETS) {
  const label = `${sport}/${div}/${year}`;
  try {
    const resp = await fetch(`http://localhost:3000/brackets/${sport}/${div}/${year}`);
    const data = await resp.json();
    const champ = data.championships[0];
    const games = champ.games;
    const { byPos, feeders } = buildFeeders(games);

    // Detect round-based sections
    const sectionRounds = {};
    for (const g of games) {
      if (g.sectionId == null) continue;
      const r = getRound(g.bracketPositionId);
      if (!sectionRounds[g.sectionId]) sectionRounds[g.sectionId] = new Set();
      sectionRounds[g.sectionId].add(r);
    }
    const isRoundBased = Object.values(sectionRounds).every(s => s.size === 1);
    const hasRegions = games.some(g => g.sectionId != null);
    const isFlat = !hasRegions || isRoundBased;

    const roots = games.filter(g => !g.victorBracketPositionId);
    const overallRoot = roots.reduce((best, g) => !best || getRound(g.bracketPositionId) > getRound(best.bracketPositionId) ? g : best, null);

    console.log(`\n=== ${label} ===`);
    console.log(`  Games: ${games.length}, isRoundBased: ${isRoundBased}, isFlat: ${isFlat}, roots: ${roots.length}`);

    if (isFlat && isRoundBased && roots.length > 1) {
      // Simulate synthetic linking for reseed brackets
      const finalIds = new Set();
      const q = [overallRoot.bracketPositionId];
      while (q.length > 0) { const id = q.pop(); finalIds.add(id); for (const c of (feeders[id] || [])) q.push(c.bracketPositionId); }
      const finalLeaves = [...finalIds].filter(id => !feeders[id] || feeders[id].length === 0).sort((a,b) => a - b);
      const orphanRoots = roots.filter(g => !finalIds.has(g.bracketPositionId)).sort((a,b) => a.bracketPositionId - b.bracketPositionId);
      console.log(`  Final bracket games: ${finalIds.size}, leaves: ${finalLeaves}, orphanRoots: ${orphanRoots.map(g=>g.bracketPositionId)}`);
      // Simulate linking
      const perLeaf = Math.ceil(orphanRoots.length / finalLeaves.length);
      let idx = 0;
      for (const leaf of finalLeaves) {
        const synth = [];
        for (let i = 0; i < perLeaf && idx < orphanRoots.length; i++, idx++) synth.push(orphanRoots[idx]);
        if (synth.length > 0) feeders[leaf] = synth;
      }
      console.log(`  After linking - root depth: ${treeDepth(overallRoot.bracketPositionId, feeders)}, reachable: ${countReachable(overallRoot.bracketPositionId, feeders)}/${games.length}`);
    } else if (isFlat) {
      const root = overallRoot;
      console.log(`  Root: ${root.bracketPositionId}, depth: ${treeDepth(root.bracketPositionId, feeders)}, reachable: ${countReachable(root.bracketPositionId, feeders)}/${games.length}`);
    }
  } catch (e) {
    console.log(`=== ${label} === ERROR: ${e.message}`);
  }
}
