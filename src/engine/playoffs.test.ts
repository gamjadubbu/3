import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../data/nflTeams';
import {
  createInitialMatchState,
  formatQuarter,
  tickGameClock,
  toBoxScoreSnapshot,
} from './simulator';
import {
  compareStandings,
  createFranchiseSeason,
  simulateCpuGame,
  simulateRemainingRegularSeason,
  type TeamStanding,
} from './season';
import {
  buildDivisionalMatchups,
  buildSuperBowlMatchup,
  enterPostseason,
  getPlayoffRoundLabel,
  getRoundMatchups,
  getSuperBowlNumber,
  getSuperBowlRoman,
  resolvePlayoffRound,
} from './playoffs';

function makeDeterministicRng(seed = 42): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function makeStanding(
  teamId: string,
  overrides: Partial<TeamStanding>
): TeamStanding {
  return {
    team: getTeamById(teamId),
    wins: 10,
    losses: 7,
    ties: 0,
    winPct: 10 / 17,
    pointsFor: 350,
    pointsAgainst: 320,
    pointDiff: 30,
    divWins: 3,
    divLosses: 3,
    divTies: 0,
    confWins: 7,
    confLosses: 5,
    confTies: 0,
    headToHead: {},
    streak: 'W1',
    gamesPlayed: 17,
    ...overrides,
  };
}

describe('NFL Tiebreakers (Head-to-Head -> Division Win % -> Point Diff)', () => {
  it('ranks Head-to-Head winner higher even with lower division win % and point diff', () => {
    const kc = makeStanding('KC', {
      divWins: 2,
      divLosses: 4,
      pointDiff: 10,
      headToHead: { BUF: { wins: 1, losses: 0, ties: 0 } },
    });
    const buf = makeStanding('BUF', {
      divWins: 5,
      divLosses: 1,
      pointDiff: 95,
      headToHead: { KC: { wins: 0, losses: 1, ties: 0 } },
    });

    const sorted = [buf, kc].sort(compareStandings);
    assert.equal(sorted[0].team.id, 'KC');
  });

  it('uses Division Win % before Point Diff when teams have not played or split H2H', () => {
    const sf = makeStanding('SF', {
      divWins: 5,
      divLosses: 1,
      pointDiff: 25,
      headToHead: { DET: { wins: 1, losses: 1, ties: 0 } },
    });
    const det = makeStanding('DET', {
      divWins: 4,
      divLosses: 2,
      pointDiff: 110,
      headToHead: { SF: { wins: 1, losses: 1, ties: 0 } },
    });

    const sorted = [det, sf].sort(compareStandings);
    assert.equal(sorted[0].team.id, 'SF');
  });

  it('uses Point Differential when Win %, H2H, and Division Win % are tied', () => {
    const bal = makeStanding('BAL', {
      divWins: 4,
      divLosses: 2,
      pointDiff: 82,
    });
    const cin = makeStanding('CIN', {
      divWins: 4,
      divLosses: 2,
      pointDiff: 41,
    });

    const sorted = [cin, bal].sort(compareStandings);
    assert.equal(sorted[0].team.id, 'BAL');
  });
});

describe('Playoff Continuous Overtime (No Ties)', () => {
  it('continues into 2OT when a playoff match is tied at the end of 1st OT', () => {
    const kc = getTeamById('KC');
    const buf = getTeamById('BUF');
    const init = createInitialMatchState(kc, buf, 'season', () => 0.2, {
      isPlayoff: true,
      playoffRoundLabel: 'AFC 챔피언십',
      playoffGameId: 'po-conf-AFC-1v2',
    });

    const tiedInOt = {
      ...init,
      quarter: 5,
      clockSeconds: 2,
      clockRunning: true,
      huddleElapsedSeconds: 0,
      huddleMaxSeconds: 35,
      huddleReadySeconds: 18,
      homeScore: 24,
      awayScore: 24,
      quarterScores: {
        home: [7, 10, 0, 7, 0],
        away: [7, 7, 3, 7, 0],
      },
      overtime: {
        active: true,
        firstPossessionSide: 'home' as const,
        firstPossessionResult: 'NO_SCORE' as const,
        secondPossessionStarted: true,
        suddenDeath: true,
      },
    };

    const tick = tickGameClock(tiedInOt, 2, () => 0.5);
    assert.equal(tick.quarterEnded, true);
    assert.equal(tick.state.phase, 'REGULAR', 'Playoff game must NOT end in a tie');
    assert.equal(tick.state.quarter, 6, 'Must enter 2OT (quarter 6)');
    assert.equal(formatQuarter(tick.state.quarter), '2OT');
    assert.equal(tick.state.clockSeconds, 600);
    assert.equal(tick.state.quarterScores.home.length, 6);

    const box = toBoxScoreSnapshot(tick.state);
    assert.equal(box.quarterScores.home.length, 6);
    assert.equal(box.wentToOvertime, true);
  });

  it('never produces a tie in simulateCpuGame when allowTie is false', () => {
    const rng = makeDeterministicRng(999);
    const kc = getTeamById('KC');
    const sf = getTeamById('SF');
    for (let i = 0; i < 250; i++) {
      const box = simulateCpuGame(kc, sf, rng, { allowTie: false, neutralSite: true });
      assert.notEqual(
        box.homeScore,
        box.awayScore,
        `Playoff CPU game #${i} ended in a tie (${box.homeScore}-${box.awayScore})`
      );
    }
  });
});

describe('Divisional Round Strict Reseeding', () => {
  it('pairs #1 seed against #7 when #7, #6, #4 win Wild Card (upset scenario)', () => {
    const matchups = buildDivisionalMatchups(
      'AFC',
      { teamId: 'KC', seed: 1 },
      [
        { teamId: 'DEN', seed: 7 },
        { teamId: 'PIT', seed: 6 },
        { teamId: 'HOU', seed: 4 },
      ]
    );

    assert.equal(matchups.length, 2);
    // Matchup 1: #1 hosts lowest surviving seed (#7)
    assert.equal(matchups[0].homeSeed, 1);
    assert.equal(matchups[0].homeTeamId, 'KC');
    assert.equal(matchups[0].awaySeed, 7);
    assert.equal(matchups[0].awayTeamId, 'DEN');

    // Matchup 2: #4 hosts #6
    assert.equal(matchups[1].homeSeed, 4);
    assert.equal(matchups[1].homeTeamId, 'HOU');
    assert.equal(matchups[1].awaySeed, 6);
    assert.equal(matchups[1].awayTeamId, 'PIT');
  });

  it('pairs #1 seed against #4 when chalk holds (#2, #3, #4 win)', () => {
    const matchups = buildDivisionalMatchups(
      'NFC',
      { teamId: 'DET', seed: 1 },
      [
        { teamId: 'PHI', seed: 2 },
        { teamId: 'TB', seed: 3 },
        { teamId: 'LAR', seed: 4 },
      ]
    );

    assert.equal(matchups[0].homeSeed, 1);
    assert.equal(matchups[0].awaySeed, 4);
    assert.equal(matchups[1].homeSeed, 2);
    assert.equal(matchups[1].awaySeed, 3);
  });

  it('pairs #1 seed against #6 when #2, #5, #6 win Wild Card', () => {
    const matchups = buildDivisionalMatchups(
      'AFC',
      { teamId: 'KC', seed: 1 },
      [
        { teamId: 'BUF', seed: 2 },
        { teamId: 'LAC', seed: 5 },
        { teamId: 'BAL', seed: 6 },
      ]
    );

    assert.equal(matchups[0].homeSeed, 1);
    assert.equal(matchups[0].awaySeed, 6);
    assert.equal(matchups[1].homeSeed, 2);
    assert.equal(matchups[1].awaySeed, 5);
  });
});

describe('Full Postseason Tournament Progression (Wild Card -> Super Bowl)', () => {
  it('completes 18-week season -> Wild Card -> Divisional (Reseeded) -> Conference -> Super Bowl', () => {
    const rng = makeDeterministicRng(2026);
    let season = createFranchiseSeason('KC', rng);
    season = simulateRemainingRegularSeason(season, rng);
    assert.equal(season.currentWeek, 19);

    season = enterPostseason(season);
    assert.ok(season.postseason);
    assert.equal(season.postseason.currentRound, 'WILD_CARD');
    assert.equal(season.postseason.seeds.AFC.length, 7);
    assert.equal(season.postseason.seeds.NFC.length, 7);
    assert.equal(getRoundMatchups(season.postseason, 'WILD_CARD').length, 6);

    // Resolve Wild Card -> Divisional
    season = resolvePlayoffRound(season, undefined, rng);
    assert.equal(season.postseason!.currentRound, 'DIVISIONAL');
    const divGames = getRoundMatchups(season.postseason!, 'DIVISIONAL');
    assert.equal(divGames.length, 4);

    // Verify reseeding invariant for both conferences
    for (const conf of ['AFC', 'NFC'] as const) {
      const confWcWinners = getRoundMatchups(season.postseason!, 'WILD_CARD')
        .filter((g) => g.conference === conf)
        .map((g) => g.winnerSeed!);
      const lowestSurvivingSeed = Math.max(...confWcWinners);
      const seed1Game = divGames.find(
        (g) => g.conference === conf && g.homeSeed === 1
      )!;
      assert.equal(
        seed1Game.awaySeed,
        lowestSurvivingSeed,
        `${conf} #1 seed must face lowest surviving seed #${lowestSurvivingSeed}`
      );
    }

    // Resolve Divisional -> Conference Championships
    season = resolvePlayoffRound(season, undefined, rng);
    assert.equal(season.postseason!.currentRound, 'CONFERENCE');
    const confGames = getRoundMatchups(season.postseason!, 'CONFERENCE');
    assert.equal(confGames.length, 2);
    for (const g of confGames) {
      assert.ok(g.homeSeed < g.awaySeed, 'Higher seed must host Conference Championship');
    }

    // Resolve Conference Championships -> Super Bowl
    season = resolvePlayoffRound(season, undefined, rng);
    assert.equal(season.postseason!.currentRound, 'SUPER_BOWL');
    const sbGames = getRoundMatchups(season.postseason!, 'SUPER_BOWL');
    assert.equal(sbGames.length, 1);
    assert.equal(sbGames[0].neutralSite, true);

    assert.equal(sbGames[0].slotLabel, 'SUPER BOWL LXI · 중립 구장');

    // Resolve Super Bowl -> Complete + Champion + MVP
    season = resolvePlayoffRound(season, undefined, rng);
    assert.equal(season.postseason!.currentRound, 'COMPLETE');
    assert.ok(season.postseason!.championTeamId);
    assert.ok(season.postseason!.runnerUpTeamId);
    assert.notEqual(
      season.postseason!.championTeamId,
      season.postseason!.runnerUpTeamId
    );
    assert.ok(season.postseason!.superBowlBoxScore);
    assert.notEqual(
      season.postseason!.superBowlBoxScore!.homeScore,
      season.postseason!.superBowlBoxScore!.awayScore
    );
    assert.ok(season.postseason!.mvp);
    assert.equal(
      season.postseason!.mvp!.teamId,
      season.postseason!.championTeamId
    );
  });

  it('computes authentic NFL Super Bowl Roman numerals per season year (2025=LX, 2026=LXI, 2027=LXII...)', () => {
    assert.equal(getSuperBowlNumber(2024), 59);
    assert.equal(getSuperBowlRoman(2024), 'LIX');
    assert.equal(getSuperBowlNumber(2025), 60);
    assert.equal(getSuperBowlRoman(2025), 'LX');
    assert.equal(getSuperBowlNumber(2026), 61);
    assert.equal(getSuperBowlRoman(2026), 'LXI');
    assert.equal(getSuperBowlNumber(2027), 62);
    assert.equal(getSuperBowlRoman(2027), 'LXII');
    assert.equal(getSuperBowlRoman(2028), 'LXIII');
    assert.equal(getSuperBowlRoman(2029), 'LXIV');
    assert.equal(getSuperBowlRoman(2030), 'LXV');
    assert.equal(getSuperBowlRoman(2035), 'LXX');

    assert.equal(getPlayoffRoundLabel('SUPER_BOWL', 2026).en, 'SUPER BOWL LXI');
    assert.equal(getPlayoffRoundLabel('SUPER_BOWL', 2027).short, 'SB LXII');
    assert.equal(getPlayoffRoundLabel('SUPER_BOWL', 2028).ko, '슈퍼볼 LXIII');

    const sb2027 = buildSuperBowlMatchup(
      { teamId: 'KC', seed: 1 },
      { teamId: 'PHI', seed: 1 },
      2027
    );
    assert.equal(sb2027.slotLabel, 'SUPER BOWL LXII · 중립 구장');
  });
});
