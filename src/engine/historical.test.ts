import test from 'node:test';
import assert from 'node:assert/strict';
import {
  getActiveTeamsForYear,
  getEraRulesForYear,
  getHistoricalEventsForYear,
  resolveTeamForYear,
} from '../data/nflHistory';
import {
  completeOffseasonAndStartNextSeason,
  computeStandings,
  createFranchiseSeason,
  generateHistoricalRegularSeasonSchedule,
  openOffseason,
  simulateRemainingRegularSeason,
} from './season';
import {
  enterPostseason,
  getRoundMatchups,
  getSuperBowlRoman,
  resolvePlayoffRound,
} from './playoffs';
import { createInitialMatchState, chooseAiPat } from './simulator';

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Historical Dynasty accurately reflects expansion team counts and AFL-NFL merger realignment', () => {
  const teams1966 = getActiveTeamsForYear(1966, 'historical');
  assert.equal(teams1966.length, 24);
  assert.equal(teams1966.filter((t) => t.conference === 'AFC').length, 9); // 9 AFL teams
  assert.equal(teams1966.filter((t) => t.conference === 'NFC').length, 15); // 15 NFL teams

  assert.equal(getActiveTeamsForYear(1967, 'historical').length, 25); // +NO
  assert.equal(getActiveTeamsForYear(1968, 'historical').length, 26); // +CIN

  // 1970 NFL-AFL Merger: CLE, PIT, IND move to AFC -> 13 AFC & 13 NFC
  const teams1970 = getActiveTeamsForYear(1970, 'historical');
  assert.equal(teams1970.length, 26);
  assert.equal(teams1970.filter((t) => t.conference === 'AFC').length, 13);
  assert.equal(teams1970.filter((t) => t.conference === 'NFC').length, 13);
  assert.equal(resolveTeamForYear('PIT', 1966, 'historical').conference, 'NFC');
  assert.equal(resolveTeamForYear('PIT', 1970, 'historical').conference, 'AFC');
  assert.equal(resolveTeamForYear('CLE', 1969, 'historical').conference, 'NFC');
  assert.equal(resolveTeamForYear('CLE', 1970, 'historical').conference, 'AFC');
  assert.equal(resolveTeamForYear('IND', 1969, 'historical').conference, 'NFC');
  assert.equal(resolveTeamForYear('IND', 1970, 'historical').conference, 'AFC');

  // 1976 Expansion (+SEA, +TB) & 1977 Conference Swap
  assert.equal(getActiveTeamsForYear(1976, 'historical').length, 28);
  assert.equal(resolveTeamForYear('SEA', 1976, 'historical').conference, 'NFC');
  assert.equal(resolveTeamForYear('TB', 1976, 'historical').conference, 'AFC');
  assert.equal(resolveTeamForYear('SEA', 1977, 'historical').conference, 'AFC');
  assert.equal(resolveTeamForYear('TB', 1977, 'historical').conference, 'NFC');

  // 1995 Expansion (+CAR, +JAX)
  assert.equal(getActiveTeamsForYear(1995, 'historical').length, 30);

  // 1996 Baltimore Ravens debut & Cleveland Browns suspension (unless user-controlled)
  const teams1996Normal = getActiveTeamsForYear(1996, 'historical', 'GB');
  assert.equal(teams1996Normal.length, 30);
  assert.equal(teams1996Normal.some((t) => t.id === 'BAL'), true);
  assert.equal(teams1996Normal.some((t) => t.id === 'CLE'), false);

  const teams1996UserCle = getActiveTeamsForYear(1996, 'historical', 'CLE');
  assert.equal(teams1996UserCle.length, 31);
  assert.equal(teams1996UserCle.some((t) => t.id === 'CLE'), true);

  // 1999 Cleveland returns -> 31 teams; 2002 Houston Texans -> 32 teams
  assert.equal(getActiveTeamsForYear(1999, 'historical').length, 31);
  assert.equal(getActiveTeamsForYear(2002, 'historical').length, 32);
  assert.equal(resolveTeamForYear('SEA', 2002, 'historical').conference, 'NFC');
});

test('Historical Dynasty tracks iconic relocations and rebrands across decades', () => {
  // Patriots: Boston -> New England (1971)
  assert.equal(resolveTeamForYear('NE', 1966, 'historical').abbr, 'BOS');
  assert.equal(resolveTeamForYear('NE', 1971, 'historical').abbr, 'NE');

  // Colts: Baltimore -> Indianapolis (1984)
  assert.equal(resolveTeamForYear('IND', 1966, 'historical').city, 'Baltimore');
  assert.equal(resolveTeamForYear('IND', 1966, 'historical').abbr, 'BAL');
  assert.equal(resolveTeamForYear('IND', 1984, 'historical').abbr, 'IND');

  // Titans: Houston Oilers -> Tennessee Oilers (1997) -> Tennessee Titans (1999)
  assert.equal(resolveTeamForYear('TEN', 1966, 'historical').name, 'Houston Oilers');
  assert.equal(resolveTeamForYear('TEN', 1997, 'historical').name, 'Tennessee Oilers');
  assert.equal(resolveTeamForYear('TEN', 1999, 'historical').name, 'Tennessee Titans');

  // Raiders: Oakland -> Los Angeles (1982) -> Oakland (1995) -> Las Vegas (2020)
  assert.equal(resolveTeamForYear('LV', 1966, 'historical').abbr, 'OAK');
  assert.equal(resolveTeamForYear('LV', 1982, 'historical').abbr, 'LA');
  assert.equal(resolveTeamForYear('LV', 1995, 'historical').abbr, 'OAK');
  assert.equal(resolveTeamForYear('LV', 2020, 'historical').abbr, 'LV');

  // Cardinals: St. Louis -> Phoenix (1988) -> Arizona (1994)
  assert.equal(resolveTeamForYear('ARI', 1966, 'historical').abbr, 'STL');
  assert.equal(resolveTeamForYear('ARI', 1988, 'historical').abbr, 'PHX');
  assert.equal(resolveTeamForYear('ARI', 1994, 'historical').abbr, 'ARI');

  // Rams: Los Angeles -> St. Louis (1995) -> Los Angeles (2016)
  assert.equal(resolveTeamForYear('LAR', 1966, 'historical').abbr, 'LA');
  assert.equal(resolveTeamForYear('LAR', 1995, 'historical').abbr, 'STL');
  assert.equal(resolveTeamForYear('LAR', 2016, 'historical').abbr, 'LAR');

  // Chargers: San Diego -> Los Angeles (2017)
  assert.equal(resolveTeamForYear('LAC', 1966, 'historical').abbr, 'SD');
  assert.equal(resolveTeamForYear('LAC', 2017, 'historical').abbr, 'LAC');

  // Washington: Redskins -> Football Team (2020) -> Commanders (2022)
  assert.equal(resolveTeamForYear('WAS', 1966, 'historical').nickname, 'Redskins');
  assert.equal(resolveTeamForYear('WAS', 2020, 'historical').nickname, 'Football Team');
  assert.equal(resolveTeamForYear('WAS', 2022, 'historical').nickname, 'Commanders');
});

test('Historical 2-point conversion rules (pre-1970 allowed, 1970-1993 disabled, 1994+ allowed)', () => {
  assert.equal(getEraRulesForYear(1966, 'historical').twoPointConversionAllowed, true);
  assert.equal(getEraRulesForYear(1970, 'historical').twoPointConversionAllowed, false);
  assert.equal(getEraRulesForYear(1993, 'historical').twoPointConversionAllowed, false);
  assert.equal(getEraRulesForYear(1994, 'historical').twoPointConversionAllowed, true);

  const teamA = resolveTeamForYear('GB', 1975, 'historical');
  const teamB = resolveTeamForYear('PIT', 1975, 'historical');
  const match1975 = createInitialMatchState(teamA, teamB, 'season', createSeededRng(75), {
    userSide: 'home',
    seasonYear: 1975,
    twoPointConversionAllowed: false,
  });
  match1975.quarter = 4;
  match1975.clockSeconds = 45;
  match1975.homeScore = 14;
  match1975.awayScore = 16; // trailing by 2 -> normally 2PT, disabled in 1975
  match1975.possession = 'home';

  assert.equal(chooseAiPat(match1975), 'EXTRA_POINT');
});

const scheduleMilestoneYears = [
  1966, 1967, 1968, 1970, 1976, 1978, 1995, 1996, 1999, 2002, 2021,
];

for (const year of scheduleMilestoneYears) {
  test(`Historical schedule generator satisfies airtight invariants for ${year}`, () => {
    const rng = createSeededRng(year * 17 + 31);
    const activeTeams = getActiveTeamsForYear(year, 'historical', 'GB');
    const rules = getEraRulesForYear(year, 'historical');
    const weeks = generateHistoricalRegularSeasonSchedule(
      activeTeams,
      rules.gamesPerTeam,
      rules.totalWeeks,
      rng
    );

    assert.equal(weeks.length, rules.totalWeeks);

    const activeIdSet = new Set(activeTeams.map((t) => t.id));
    const gamesPlayed: Record<string, number> = {};
    for (const t of activeTeams) gamesPlayed[t.id] = 0;

    for (const week of weeks) {
      const seenThisWeek = new Set<string>();
      for (const game of week.games) {
        assert.equal(activeIdSet.has(game.homeTeamId), true);
        assert.equal(activeIdSet.has(game.awayTeamId), true);
        assert.notEqual(game.homeTeamId, game.awayTeamId);
        assert.equal(seenThisWeek.has(game.homeTeamId), false);
        assert.equal(seenThisWeek.has(game.awayTeamId), false);
        seenThisWeek.add(game.homeTeamId);
        seenThisWeek.add(game.awayTeamId);
        gamesPlayed[game.homeTeamId] += 1;
        gamesPlayed[game.awayTeamId] += 1;
      }
    }

    for (const t of activeTeams) {
      assert.equal(
        gamesPlayed[t.id],
        rules.gamesPerTeam,
        `Team ${t.id} in ${year} played ${gamesPlayed[t.id]} instead of ${rules.gamesPerTeam}`
      );
    }
  });
}

const playoffTestCases: Array<{
  year: number;
  expectedTeamsPerConf: number;
  expectedStartRound: string;
  expectedRoman: string;
}> = [
  { year: 1966, expectedTeamsPerConf: 2, expectedStartRound: 'CONFERENCE', expectedRoman: 'I' },
  { year: 1970, expectedTeamsPerConf: 4, expectedStartRound: 'DIVISIONAL', expectedRoman: 'V' },
  { year: 1978, expectedTeamsPerConf: 5, expectedStartRound: 'WILD_CARD', expectedRoman: 'XIII' },
  { year: 1990, expectedTeamsPerConf: 6, expectedStartRound: 'WILD_CARD', expectedRoman: 'XXV' },
  { year: 2020, expectedTeamsPerConf: 7, expectedStartRound: 'WILD_CARD', expectedRoman: 'LV' },
];

for (const tc of playoffTestCases) {
  test(`Playoff format for ${tc.year} (${tc.expectedTeamsPerConf * 2}-team, SB ${tc.expectedRoman}) resolves cleanly`, () => {
    const rng = createSeededRng(tc.year * 997);
    let season = createFranchiseSeason('GB', rng, {
      mode: 'historical',
      startYear: tc.year,
    });

    assert.equal(getSuperBowlRoman(season.seasonYear), tc.expectedRoman);

    season = simulateRemainingRegularSeason(season, rng);
    season = enterPostseason(season);

    assert.ok(season.postseason);
    assert.equal(season.postseason.startingRound, tc.expectedStartRound);
    assert.equal(season.postseason.teamsPerConf, tc.expectedTeamsPerConf);
    assert.equal(season.postseason.seeds.AFC.length, tc.expectedTeamsPerConf);
    assert.equal(season.postseason.seeds.NFC.length, tc.expectedTeamsPerConf);

    let safetyGuard = 0;
    while (season.postseason!.currentRound !== 'COMPLETE' && safetyGuard < 6) {
      season = resolvePlayoffRound(season, undefined, rng);
      safetyGuard += 1;
    }

    assert.equal(season.postseason!.currentRound, 'COMPLETE');
    assert.ok(season.postseason!.championTeamId);
    assert.ok(season.postseason!.mvp);

    const sb = getRoundMatchups(season.postseason!, 'SUPER_BOWL')[0];
    assert.equal(sb.played, true);
    assert.notEqual(sb.homeScore, sb.awayScore);
  });
}

test('Continuous 38-season Historical Dynasty (1966 SB I → 2003 SB XXXVIII) runs with zero crashes', () => {
  const rng = createSeededRng(19660101);
  let season = createFranchiseSeason('GB', rng, {
    mode: 'historical',
    startYear: 1966,
  });

  assert.equal(season.seasonYear, 1966);
  assert.equal(season.activeTeamIds.length, 24);
  assert.ok(getHistoricalEventsForYear(1966).length > 0);

  for (let targetYear = 1966; targetYear <= 2003; targetYear++) {
    assert.equal(season.seasonYear, targetYear);

    const standings = computeStandings(season);
    assert.equal(Object.keys(standings).length, season.activeTeamIds.length);

    season = simulateRemainingRegularSeason(season, rng);
    season = enterPostseason(season);

    while (season.postseason!.currentRound !== 'COMPLETE') {
      season = resolvePlayoffRound(season, undefined, rng);
    }

    assert.ok(season.postseason!.championTeamId);

    if (targetYear < 2003) {
      season = openOffseason(season, rng);
      const drafted = season.offseason!.draftRounds.map((round) => round[0]);
      const signed = season.offseason!.freeAgents.slice(0, 1);
      season = completeOffseasonAndStartNextSeason(season, drafted, signed, rng);
    }
  }

  assert.equal(season.seasonYear, 2003);
  assert.equal(getSuperBowlRoman(season.seasonYear), 'XXXVIII');
  assert.equal(season.activeTeamIds.length, 32);
  assert.equal(season.career.seasonsCompleted, 37);
  assert.ok(season.career.scorigamis.length > 40);
});
