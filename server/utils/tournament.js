export function oversToDecimal(overs, balls) {
  return overs + balls / 6;
}

export function createTournament(teams, formatOvers = 5) {
  const qualified = (teams || []).filter((t) => !t.disqualified);
  const count = qualified.length;
  const overs = [2, 5, 10].includes(Number(formatOvers)) ? Number(formatOvers) : 5;

  const standings = qualified.map((t) => ({
    code: t.code,
    name: t.name,
    ownerId: t.ownerId,
    ownerName: t.ownerName,
    played: 0,
    won: 0,
    lost: 0,
    pts: 0,
    runsFor: 0,
    oversFaced: 0,
    runsAgainst: 0,
    oversBowled: 0,
    nrr: 0
  }));

  const matches = [];
  let mode = 'DIRECT_FINAL';

  if (count === 2) {
    mode = 'DIRECT_FINAL';
    matches.push({
      id: 'final',
      stage: 'Final',
      roundOrder: 1,
      teamACode: qualified[0].code,
      teamBCode: qualified[1].code,
      status: 'READY',
      winnerCode: null,
      summary: ''
    });
  } else if (count === 3) {
    mode = 'ROUND_ROBIN_3';
    const pairs = [
      [0, 1],
      [1, 2],
      [0, 2]
    ];
    pairs.forEach(([i, j], idx) => {
      matches.push({
        id: `rr-${idx + 1}`,
        stage: 'League',
        roundOrder: 1,
        teamACode: qualified[i].code,
        teamBCode: qualified[j].code,
        status: 'READY',
        winnerCode: null,
        summary: ''
      });
    });
    matches.push({
      id: 'final',
      stage: 'Final',
      roundOrder: 2,
      teamACode: null,
      teamBCode: null,
      status: 'PENDING',
      winnerCode: null,
      summary: ''
    });
  } else if (count === 4) {
    mode = 'SEMIS_4';
    matches.push(
      {
        id: 'sf-1',
        stage: 'Semi-Final 1',
        roundOrder: 1,
        teamACode: qualified[0].code,
        teamBCode: qualified[3].code,
        status: 'READY',
        winnerCode: null,
        summary: ''
      },
      {
        id: 'sf-2',
        stage: 'Semi-Final 2',
        roundOrder: 1,
        teamACode: qualified[1].code,
        teamBCode: qualified[2].code,
        status: 'READY',
        winnerCode: null,
        summary: ''
      },
      {
        id: 'final',
        stage: 'Final',
        roundOrder: 2,
        teamACode: null,
        teamBCode: null,
        status: 'PENDING',
        winnerCode: null,
        summary: ''
      }
    );
  } else if (count >= 5) {
    mode = 'LEAGUE_PLAYOFFS';
    const pairSet = new Set();
    let idx = 1;
    for (let i = 0; i < count; i += 1) {
      const next1 = (i + 1) % count;
      const next2 = (i + 2) % count;
      for (const j of [next1, next2]) {
        const key = [i, j].sort((a, b) => a - b).join('-');
        if (pairSet.has(key)) continue;
        pairSet.add(key);
        matches.push({
          id: `lg-${idx}`,
          stage: 'League',
          roundOrder: 1,
          teamACode: qualified[i].code,
          teamBCode: qualified[j].code,
          status: 'READY',
          winnerCode: null,
          summary: ''
        });
        idx += 1;
      }
    }
    matches.push(
      { id: 'q1', stage: 'Qualifier 1', roundOrder: 2, teamACode: null, teamBCode: null, status: 'PENDING', winnerCode: null, summary: '' },
      { id: 'elim', stage: 'Eliminator', roundOrder: 2, teamACode: null, teamBCode: null, status: 'PENDING', winnerCode: null, summary: '' },
      { id: 'q2', stage: 'Qualifier 2', roundOrder: 3, teamACode: null, teamBCode: null, status: 'PENDING', winnerCode: null, summary: '' },
      { id: 'final', stage: 'Final', roundOrder: 4, teamACode: null, teamBCode: null, status: 'PENDING', winnerCode: null, summary: '' }
    );
  }

  return {
    mode,
    formatOvers: overs,
    standings,
    matches,
    championCode: null,
    runnerUpCode: null,
    activeMatchId: null,
    status: count >= 2 ? 'ACTIVE' : 'INVALID'
  };
}

export function sortStandings(standings) {
  return [...standings].sort((a, b) => {
    if (b.pts !== a.pts) return b.pts - a.pts;
    if (b.nrr !== a.nrr) return b.nrr - a.nrr;
    return b.won - a.won;
  });
}

function recalcNRR(row) {
  const rf = row.oversFaced > 0 ? row.runsFor / row.oversFaced : 0;
  const ra = row.oversBowled > 0 ? row.runsAgainst / row.oversBowled : 0;
  row.nrr = Math.round((rf - ra) * 1000) / 1000;
}

export function recordTournamentResult(tournament, matchId, { winnerCode, loserCode, summary, teamAStats, teamBStats }) {
  const fixture = tournament.matches.find((m) => m.id === matchId);
  if (!fixture) return tournament;

  fixture.status = 'COMPLETED';
  fixture.winnerCode = winnerCode;
  fixture.loserCode = loserCode;
  fixture.summary = summary || `${winnerCode} won`;

  if (fixture.stage === 'League') {
    const rowA = tournament.standings.find((s) => s.code === fixture.teamACode);
    const rowB = tournament.standings.find((s) => s.code === fixture.teamBCode);
    if (rowA && teamAStats) {
      rowA.played += 1;
      if (winnerCode === rowA.code) { rowA.won += 1; rowA.pts += 2; }
      else rowA.lost += 1;
      rowA.runsFor += teamAStats.runs;
      rowA.oversFaced += teamAStats.oversDecimal;
      rowA.runsAgainst += teamBStats?.runs || 0;
      rowA.oversBowled += teamBStats?.oversDecimal || 0;
      recalcNRR(rowA);
    }
    if (rowB && teamBStats) {
      rowB.played += 1;
      if (winnerCode === rowB.code) { rowB.won += 1; rowB.pts += 2; }
      else rowB.lost += 1;
      rowB.runsFor += teamBStats.runs;
      rowB.oversFaced += teamBStats.oversDecimal;
      rowB.runsAgainst += teamAStats?.runs || 0;
      rowB.oversBowled += teamAStats?.oversDecimal || 0;
      recalcNRR(rowB);
    }
    tournament.standings = sortStandings(tournament.standings);
  }

  if (tournament.mode === 'DIRECT_FINAL' && fixture.id === 'final') {
    tournament.championCode = winnerCode;
    tournament.runnerUpCode = loserCode;
    tournament.status = 'COMPLETED';
  }

  if (tournament.mode === 'ROUND_ROBIN_3') {
    const leagueDone = tournament.matches.filter((m) => m.stage === 'League').every((m) => m.status === 'COMPLETED');
    const finalMatch = tournament.matches.find((m) => m.id === 'final');
    if (leagueDone && finalMatch && finalMatch.status === 'PENDING') {
      const sorted = sortStandings(tournament.standings);
      finalMatch.teamACode = sorted[0].code;
      finalMatch.teamBCode = sorted[1].code;
      finalMatch.status = 'READY';
    }
    if (fixture.id === 'final') {
      tournament.championCode = winnerCode;
      tournament.runnerUpCode = loserCode;
      tournament.status = 'COMPLETED';
    }
  }

  if (tournament.mode === 'SEMIS_4') {
    const sf1 = tournament.matches.find((m) => m.id === 'sf-1');
    const sf2 = tournament.matches.find((m) => m.id === 'sf-2');
    const finalMatch = tournament.matches.find((m) => m.id === 'final');
    if (sf1?.winnerCode && sf2?.winnerCode && finalMatch?.status === 'PENDING') {
      finalMatch.teamACode = sf1.winnerCode;
      finalMatch.teamBCode = sf2.winnerCode;
      finalMatch.status = 'READY';
    }
    if (fixture.id === 'final') {
      tournament.championCode = winnerCode;
      tournament.runnerUpCode = loserCode;
      tournament.status = 'COMPLETED';
    }
  }

  if (tournament.mode === 'LEAGUE_PLAYOFFS') {
    const leagueDone = tournament.matches.filter((m) => m.stage === 'League').every((m) => m.status === 'COMPLETED');
    const q1 = tournament.matches.find((m) => m.id === 'q1');
    const elim = tournament.matches.find((m) => m.id === 'elim');
    const q2 = tournament.matches.find((m) => m.id === 'q2');
    const finalMatch = tournament.matches.find((m) => m.id === 'final');

    if (leagueDone && q1?.status === 'PENDING' && elim?.status === 'PENDING') {
      const sorted = sortStandings(tournament.standings);
      q1.teamACode = sorted[0].code;
      q1.teamBCode = sorted[1].code;
      q1.status = 'READY';
      elim.teamACode = sorted[2].code;
      elim.teamBCode = sorted[3].code;
      elim.status = 'READY';
    }
    if (q1?.winnerCode && elim?.winnerCode && q2?.status === 'PENDING') {
      q2.teamACode = q1.loserCode;
      q2.teamBCode = elim.winnerCode;
      q2.status = 'READY';
    }
    if (q1?.winnerCode && q2?.winnerCode && finalMatch?.status === 'PENDING') {
      finalMatch.teamACode = q1.winnerCode;
      finalMatch.teamBCode = q2.winnerCode;
      finalMatch.status = 'READY';
    }
    if (fixture.id === 'final') {
      tournament.championCode = winnerCode;
      tournament.runnerUpCode = loserCode;
      tournament.status = 'COMPLETED';
    }
  }

  tournament.activeMatchId = null;
  return tournament;
}
