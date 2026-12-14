import test from 'node:test';
import assert from 'node:assert/strict';
import { NFL_TEAMS, getTeamById } from '../data/nflTeams';
import {
  computeStandings,
  createFranchiseSeason,
  generateRegularSeasonSchedule,
  getConferencePlayoffPicture,
  getDivisionStandings,
  resolveSeasonWeek,
  simulateCpuGame,
} from './season';
import {
  createInitialMatchState,
  executeScrimmagePlay,
  tickGameClock,
  toBoxScoreSnapshot,
} from './simulator';

function makeLcg(seed = 42): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

test('18-week schedule has 272 games, 17 games + 1 Bye per team, 6 division games (home & away) per team, zero conflicts', () => {
  const weeks = generateRegularSeasonSchedule(makeLcg(12345));
  assert.equal(weeks.length, 18);

  const totalGames = weeks.reduce((acc, w) => acc + w.games.length, 0);
  assert.equal(totalGames, 272);

  const gamesCount: Record<string, number> = {};
  const byeCount: Record<string, number> = {};
  const divHomeOpp: Record<string, Set<string>> = {};
  const divAwayOpp: Record<string, Set<string>> = {};

  for (const team of NFL_TEAMS) {
    gamesCount[team.id] = 0;
    byeCount[team.id] = 0;
    divHomeOpp[team.id] = new Set();
    divAwayOpp[team.id] = new Set();
  }

  for (const wk of weeks) {
    const seenThisWeek = new Set<string>();
    for (const g of wk.games) {
      assert.notEqual(g.homeTeamId, g.awayTeamId);
      assert.ok(!seenThisWeek.has(g.homeTeamId), `Duplicate team ${g.homeTeamId} in week ${wk.week}`);
      assert.ok(!seenThisWeek.has(g.awayTeamId), `Duplicate team ${g.awayTeamId} in week ${wk.week}`);
      seenThisWeek.add(g.homeTeamId);
      seenThisWeek.add(g.awayTeamId);

      gamesCount[g.homeTeamId] += 1;
      gamesCount[g.awayTeamId] += 1;

      const home = getTeamById(g.homeTeamId);
      const away = getTeamById(g.awayTeamId);
      if (home.conference === away.conference && home.division === away.division) {
        assert.equal(g.isDivisionGame, true);
        divHomeOpp[home.id].add(away.id);
        divAwayOpp[away.id].add(home.id);
      }
    }
    for (const byeId of wk.byeTeamIds) {
      assert.ok(!seenThisWeek.has(byeId), `Bye team ${byeId} also playing in week ${wk.week}`);
      seenThisWeek.add(byeId);
      byeCount[byeId] += 1;
    }
    assert.equal(seenThisWeek.size, 32, `Week ${wk.week} must account for all 32 teams`);
  }

  for (const team of NFL_TEAMS) {
    assert.equal(gamesCount[team.id], 17, `${team.id} should have 17 games`);
    assert.equal(byeCount[team.id], 1, `${team.id} should have 1 bye week`);
    assert.equal(divHomeOpp[team.id].size, 3, `${team.id} should host all 3 division rivals`);
    assert.equal(divAwayOpp[team.id].size, 3, `${team.id} should visit all 3 division rivals`);
  }
});

test('CPU game simulation generates consistent quarter scores and valid box score metrics', () => {
  const kc = getTeamById('KC');
  const car = getTeamById('CAR');
  const rng = makeLcg(99);
  const box = simulateCpuGame(kc, car, rng);

  const sumHome = box.quarterScores.home.reduce((a, b) => a + b, 0);
  const sumAway = box.quarterScores.away.reduce((a, b) => a + b, 0);
  assert.equal(sumHome, box.homeScore);
  assert.equal(sumAway, box.awayScore);
  assert.equal(box.stats.home.totalYards, box.stats.home.passingYards + box.stats.home.rushingYards);
  assert.equal(box.stats.away.totalYards, box.stats.away.passingYards + box.stats.away.rushingYards);
  assert.ok(box.stats.home.thirdDownConversions <= box.stats.home.thirdDownAttempts);
  assert.ok(box.stats.home.possessionSeconds + box.stats.away.possessionSeconds >= 3600);
});

test('simulating full 18-week season populates standings and valid 14-team NFL Playoff Picture', () => {
  const rng = makeLcg(2026);
  let season = createFranchiseSeason('KC', rng);

  for (let w = 1; w <= 18; w++) {
    assert.equal(season.currentWeek, w);
    season = resolveSeasonWeek(season, undefined, rng);
  }
  assert.equal(season.currentWeek, 19);

  const standings = computeStandings(season);
  for (const team of NFL_TEAMS) {
    const s = standings[team.id];
    assert.equal(s.gamesPlayed, 17);
    assert.equal(s.wins + s.losses + s.ties, 17);
    assert.equal(s.divWins + s.divLosses + s.divTies, 6);
  }

  const afcWest = getDivisionStandings(standings, 'AFC', 'West');
  assert.equal(afcWest.length, 4);
  assert.ok(afcWest[0].winPct >= afcWest[1].winPct);

  const afcPlayoffs = getConferencePlayoffPicture(standings, 'AFC');
  const nfcPlayoffs = getConferencePlayoffPicture(standings, 'NFC');
  assert.equal(afcPlayoffs.length, 16);
  assert.equal(nfcPlayoffs.length, 16);
  assert.equal(afcPlayoffs[0].status, 'BYE');
  assert.equal(afcPlayoffs[0].isDivisionLeader, true);
  assert.equal(afcPlayoffs.filter((p) => p.isDivisionLeader).length, 4);
  assert.equal(afcPlayoffs.filter((p) => p.status === 'WILD_CARD').length, 3);
  assert.equal(nfcPlayoffs.filter((p) => p.seed <= 7).length, 7);
});

test('live match tracks TOP, 3rd down efficiency, quarter scores, and supports userSide away', () => {
  const sf = getTeamById('SF');
  const kc = getTeamById('KC');
  let state = createInitialMatchState(sf, kc, 'season', () => 0.1, {
    userSide: 'away',
    seasonWeek: 1,
    seasonGameId: 'w1-g1',
  });
  assert.equal(state.userSide, 'away');
  assert.equal(state.possession, 'away');

  // Set 3rd & 4 and gain first down
  state = { ...state, down: 3, yardsToGo: 4, ballYard: 50 };
  state = executeScrimmagePlay(state, 'INSIDE_RUN', 'ZONE_COVERAGE', () => 0.9);
  assert.equal(state.stats.away.thirdDownAttempts, 1);
  assert.equal(state.stats.away.thirdDownConversions, 1);
  assert.ok(
    state.stats.away.possessionSeconds >= 8 &&
      state.stats.away.possessionSeconds <= 10
  );
  state = tickGameClock(state, 25).state;
  assert.ok(state.stats.away.possessionSeconds >= 33);

  const snap = toBoxScoreSnapshot(state);
  assert.equal(snap.quarterScores.home.length, 4);
  assert.equal(snap.stats.away.thirdDownConversions, 1);
});
