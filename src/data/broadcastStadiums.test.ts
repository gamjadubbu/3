import test from 'node:test';
import assert from 'node:assert/strict';
import { NFL_TEAMS, getTeamById } from './nflTeams';
import {
  NFL_STADIUM_VISUALS,
  createCfbBowlWeather,
  createSuperBowlWeather,
  getSuperBowlHostSite,
  resolveBroadcastIntroConfig,
} from './broadcastStadiums';
import { createInitialMatchState } from '../engine/simulator';
import { cfbTeamToMatchTeam, getCfbTeamById } from './cfbTeams';

test('All 32 NFL teams use up-to-date official home stadium names and have broadcast visual profiles', () => {
  assert.equal(NFL_TEAMS.length, 32);

  const expectedOfficialNames: Record<string, string> = {
    BUF: 'Highmark Stadium',
    MIA: 'Hard Rock Stadium',
    NE: 'Gillette Stadium',
    NYJ: 'MetLife Stadium',
    BAL: 'M&T Bank Stadium',
    CIN: 'Paycor Stadium',
    CLE: 'Huntington Bank Field',
    PIT: 'Acrisure Stadium',
    HOU: 'NRG Stadium',
    IND: 'Lucas Oil Stadium',
    JAX: 'EverBank Stadium',
    TEN: 'Nissan Stadium',
    DEN: 'Empower Field at Mile High',
    KC: 'GEHA Field at Arrowhead Stadium',
    LV: 'Allegiant Stadium',
    LAC: 'SoFi Stadium',
    DAL: 'AT&T Stadium',
    NYG: 'MetLife Stadium',
    PHI: 'Lincoln Financial Field',
    WAS: 'Northwest Stadium',
    CHI: 'Soldier Field',
    DET: 'Ford Field',
    GB: 'Lambeau Field',
    MIN: 'U.S. Bank Stadium',
    ATL: 'Mercedes-Benz Stadium',
    CAR: 'Bank of America Stadium',
    NO: 'Caesars Superdome',
    TB: 'Raymond James Stadium',
    ARI: 'State Farm Stadium',
    LAR: 'SoFi Stadium',
    SF: "Levi's Stadium",
    SEA: 'Lumen Field',
  };

  for (const team of NFL_TEAMS) {
    assert.equal(
      team.stadiumName,
      expectedOfficialNames[team.id],
      `Team ${team.id} stadium mismatch`
    );
    const visual = NFL_STADIUM_VISUALS[team.id];
    assert.ok(visual, `Missing stadium visual profile for ${team.id}`);
    assert.equal(visual.stadiumName, team.stadiumName);
  }
});

test('Broadcast Opening triggers for NFL Playoffs & Super Bowl, and skips Regular Season', () => {
  const gb = getTeamById('GB');
  const kc = getTeamById('KC');
  const phi = getTeamById('PHI');

  // Regular season -> null
  const regState = createInitialMatchState(gb, phi, 'season', () => 0.1, {
    seasonWeek: 10,
  });
  assert.equal(resolveBroadcastIntroConfig(regState), null);

  // NFL Divisional at Lambeau Field -> FROZEN_TUNDRA
  const divState = createInitialMatchState(gb, phi, 'season', () => 0.1, {
    isPlayoff: true,
    playoffRoundLabel: 'DIV',
    seasonYear: 2026,
  });
  const divIntro = resolveBroadcastIntroConfig(divState, {
    nflRound: 'DIVISIONAL',
    homeSeed: 1,
    awaySeed: 4,
    seasonYear: 2026,
  });
  assert.ok(divIntro);
  assert.equal(divIntro.category, 'NFL_PLAYOFF');
  assert.equal(divIntro.scene, 'FROZEN_TUNDRA');
  assert.equal(divIntro.stadiumName, 'Lambeau Field');

  // NFL AFC Championship at GEHA Field at Arrowhead Stadium -> RED_SEA_BOWL
  const confState = createInitialMatchState(kc, getTeamById('BUF'), 'season', () => 0.1, {
    isPlayoff: true,
    playoffRoundLabel: 'CONF',
    seasonYear: 2026,
  });
  const confIntro = resolveBroadcastIntroConfig(confState, {
    nflRound: 'CONFERENCE',
    homeSeed: 1,
    awaySeed: 2,
    seasonYear: 2026,
  });
  assert.ok(confIntro);
  assert.equal(confIntro.scene, 'RED_SEA_BOWL');
  assert.equal(confIntro.stadiumName, 'GEHA Field at Arrowhead Stadium');

  // Super Bowl LXI -> SUPER_BOWL_NIGHT + neutral host SoFi Stadium
  const sbState = createInitialMatchState(phi, kc, 'season', () => 0.1, {
    isPlayoff: true,
    isSuperBowl: true,
    superBowlRoman: 'LXI',
    playoffRoundLabel: 'SB LXI',
    neutralSite: true,
    weather: createSuperBowlWeather(2026),
  });
  const sbIntro = resolveBroadcastIntroConfig(sbState, {
    nflRound: 'SUPER_BOWL',
    homeSeed: 1,
    awaySeed: 1,
    seasonYear: 2026,
  });
  assert.ok(sbIntro);
  assert.equal(sbIntro.category, 'SUPER_BOWL');
  assert.equal(sbIntro.scene, 'SUPER_BOWL_NIGHT');
  assert.equal(sbIntro.eventTitle, 'SUPER BOWL LXI');
  assert.equal(sbIntro.stadiumName, getSuperBowlHostSite(2026).stadiumName);
});

test('Broadcast Opening resolves all 6 CFB New Year’s Six Bowls & CFP National Championship', () => {
  const osu = cfbTeamToMatchTeam(getCfbTeamById('OSU'));
  const uga = cfbTeamToMatchTeam(getCfbTeamById('UGA'));

  const bowlCases: [string, string, string][] = [
    ['Rose Bowl (CFP 8강)', 'CFB_ROSE_BOWL', 'Rose Bowl Stadium'],
    ['Sugar Bowl (CFP 8강)', 'CFB_SUGAR_BOWL', 'Caesars Superdome'],
    ['Orange Bowl (CFP 4강)', 'CFB_ORANGE_BOWL', 'Hard Rock Stadium'],
    ['Cotton Bowl (CFP 4강)', 'CFB_COTTON_BOWL', 'AT&T Stadium'],
    ['Peach Bowl (CFP 8강)', 'CFB_PEACH_BOWL', 'Mercedes-Benz Stadium'],
    ['Fiesta Bowl (CFP 8강)', 'CFB_FIESTA_BOWL', 'State Farm Stadium'],
    ['2026 CFP 내셔널 챔피언십', 'CFB_NATIONAL_CHAMPIONSHIP', 'Allegiant Stadium'],
  ];

  for (const [gameName, expectedScene, expectedStadium] of bowlCases) {
    const matchState = {
      ...createInitialMatchState(osu, uga, 'season', () => 0.2, {
        isPlayoff: true,
        playoffRoundLabel: gameName,
        neutralSite: true,
        weather: createCfbBowlWeather(gameName),
      }),
      isCfbMatch: true,
      homeApRank: 1,
      awayApRank: 4,
      cfbGameBadge: gameName,
    };

    const intro = resolveBroadcastIntroConfig(matchState, {
      cfbGameName: gameName,
      homeSeed: 1,
      awaySeed: 4,
      seasonYear: 2026,
    });
    assert.ok(intro, `Expected broadcast intro for ${gameName}`);
    assert.equal(intro.scene, expectedScene);
    assert.equal(intro.stadiumName, expectedStadium);
  }

  // Non-NY6 Bowl Game (e.g. Gator Bowl) does not force NY6 intro
  const gatorState = {
    ...createInitialMatchState(osu, uga, 'season', () => 0.2, {
      isPlayoff: true,
      playoffRoundLabel: 'Gator Bowl',
      neutralSite: true,
    }),
    isCfbMatch: true,
    cfbGameBadge: 'Gator Bowl',
  };
  assert.equal(
    resolveBroadcastIntroConfig(gatorState, { cfbGameName: 'Gator Bowl' }),
    null
  );
});
