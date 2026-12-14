import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../data/nflTeams';
import { createInitialMatchState, executeScrimmagePlay } from './simulator';
import {
  INITIAL_COORDINATOR_REPUTATION,
  applyCoordinatorGameplanToPlay,
  buildCoordinatorStaffMeeting,
  buildHcClutchConsultPrompt,
  createInitialCoordinatorState,
  evaluateCoordinatorSeasonPerformance,
  executeCoordinatorSignaturePlay,
  getEffectiveCoachRole,
  getGameplanOptionsForRole,
} from './coordinatorMode';
import {
  completeOffseasonAndStartNextSeason,
  createFranchiseSeason,
  installNflCoordinatorGameplan,
  openOffseason,
  resolveNflCoordinatorStaffMeeting,
  resolveSeasonWeek,
} from './season';
import {
  completeCfbOffseasonAndStartNextSeason,
  createCfbDynastySeason,
  installCfbCoordinatorGameplan,
  openCfbOffseason,
  resolveCfbCoordinatorStaffMeeting,
  resolveCfbSeasonWeek,
} from './cfbSeason';

function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state * 1664525 + 1013904223) >>> 0;
    return state / 0x100000000;
  };
}

describe('Coordinator Career Mode (OC / DC -> HC)', () => {
  it('initializes HC/OC/DC reputation and provides 3 weekly gameplan drills per role', () => {
    const hc = createInitialCoordinatorState('HC');
    const oc = createInitialCoordinatorState('OC');
    const dc = createInitialCoordinatorState('DC');

    assert.equal(hc.role, 'HC');
    assert.equal(hc.reputation, 100);
    assert.equal(oc.role, 'OC');
    assert.equal(oc.reputation, INITIAL_COORDINATOR_REPUTATION);
    assert.equal(dc.role, 'DC');
    assert.equal(dc.reputation, INITIAL_COORDINATOR_REPUTATION);
    assert.equal(getEffectiveCoachRole(undefined), 'HC');

    const ocPlans = getGameplanOptionsForRole('OC');
    const dcPlans = getGameplanOptionsForRole('DC');
    assert.deepEqual(
      ocPlans.map((p) => p.id),
      ['RED_ZONE_FOCUS', 'TWO_MIN_PASS_TEMPO', 'POWER_RUN_BLOCKING']
    );
    assert.deepEqual(
      dcPlans.map((p) => p.id),
      ['TURNOVER_HUNT', 'RUN_DEF_TFL', 'THIRD_DOWN_RUSH']
    );
  });

  it('builds weekly HC staff meetings and executes OC Flea Flicker & DC Disguised Blitz cleanly', () => {
    const ocMeeting = buildCoordinatorStaffMeeting({
      role: 'OC',
      week: 3,
      seasonYear: 2026,
      opponentName: 'Baltimore Ravens',
      opponentAbbr: 'BAL',
      opponentOffense: 88,
      opponentDefense: 87,
      league: 'NFL',
    });
    assert.equal(ocMeeting.choices.length, 2);
    assert.equal(ocMeeting.choices[0].signatureCall, 'FLEA_FLICKER');
    assert.equal(ocMeeting.choices[1].signatureCall, 'FLEA_FLICKER');

    const dcMeeting = buildCoordinatorStaffMeeting({
      role: 'DC',
      week: 4,
      seasonYear: 2026,
      opponentName: 'Ohio State Buckeyes',
      opponentAbbr: 'OSU',
      opponentOffense: 90,
      opponentDefense: 88,
      league: 'CFB',
    });
    assert.equal(dcMeeting.choices[0].signatureCall, 'DISGUISED_BLITZ');
    assert.equal(dcMeeting.choices[1].signatureCall, 'DISGUISED_BLITZ');

    const kc = getTeamById('kc')!;
    const buf = getTeamById('buf')!;
    const baseMatch = createInitialMatchState(kc, buf);

    const ocState = {
      ...baseMatch,
      possession: 'home' as const,
      ballYard: 45,
      down: 1,
      yardsToGo: 10,
      phase: 'REGULAR' as const,
    };
    const afterFlea = executeCoordinatorSignaturePlay(
      ocState,
      'FLEA_FLICKER',
      'ZONE_COVERAGE',
      'SHORT_PASS',
      () => 0.35
    );
    assert.ok(afterFlea.logs.length > ocState.logs.length);
    assert.ok(afterFlea.logs[0].title.includes('플리 플리커'));

    const dcState = {
      ...baseMatch,
      possession: 'away' as const,
      ballYard: 40,
      down: 3,
      yardsToGo: 7,
      phase: 'REGULAR' as const,
    };
    const afterBlitz = executeCoordinatorSignaturePlay(
      dcState,
      'DISGUISED_BLITZ',
      'ALL_OUT_BLITZ',
      'SHORT_PASS',
      () => 0.1
    );
    assert.ok(afterBlitz.logs.length > dcState.logs.length);
    assert.ok(afterBlitz.logs[0].title.includes('위장 블리츠'));
  });

  it('applies OC and DC weekly gameplan bonuses cleanly to live play outcomes', () => {
    const kc = getTeamById('kc')!;
    const buf = getTeamById('buf')!;
    const baseMatch = createInitialMatchState(kc, buf);

    // OC POWER_RUN_BLOCKING on user offense
    const prevRun = {
      ...baseMatch,
      possession: 'home' as const,
      ballYard: 40,
      down: 2,
      yardsToGo: 3,
      phase: 'REGULAR' as const,
    };
    const rawRunNext = {
      ...prevRun,
      ballYard: 42,
      down: 3,
      yardsToGo: 1,
      logs: [
        {
          id: 'play-1',
          quarter: 1,
          quarterLabel: 'Q1',
          clock: '12:00',
          clockLabel: '12:00',
          possessionSide: 'home' as const,
          possessionAbbr: kc.abbr,
          downText: '2ND & 3',
          title: '인사이드 런 +2yd',
          detail: '러싱 +2야드 전진',
          yardsDelta: 2,
          tags: [{ label: '+2YD', type: 'GAIN' as const }],
        },
      ],
    };
    const boostedRun = applyCoordinatorGameplanToPlay({
      prevState: prevRun,
      nextState: rawRunNext,
      offensePlay: 'INSIDE_RUN',
      role: 'OC',
      planId: 'POWER_RUN_BLOCKING',
      rng: () => 0.5,
    });
    assert.equal(boostedRun.ballYard, 45);
    assert.equal(boostedRun.down, 1);
    assert.ok(boostedRun.logs[0].detail.includes('OC 파워 런 블로킹'));

    // DC TURNOVER_HUNT (+6% INT trigger when rng < 0.06)
    const prevDef = {
      ...baseMatch,
      possession: 'away' as const,
      ballYard: 45,
      down: 2,
      yardsToGo: 8,
      phase: 'REGULAR' as const,
    };
    const rawPassNext = {
      ...prevDef,
      ballYard: 54,
      down: 1,
      yardsToGo: 10,
      logs: [
        {
          id: 'play-2',
          quarter: 1,
          quarterLabel: 'Q1',
          clock: '10:30',
          clockLabel: '10:30',
          possessionSide: 'away' as const,
          possessionAbbr: buf.abbr,
          downText: '2ND & 8',
          title: '숏 패스 성공 +9yd',
          detail: '상대 리시버 캐치',
          yardsDelta: 9,
          tags: [{ label: '+9YD', type: 'GAIN' as const }],
        },
      ],
    };
    const forcedInt = applyCoordinatorGameplanToPlay({
      prevState: prevDef,
      nextState: rawPassNext,
      offensePlay: 'SHORT_PASS',
      role: 'DC',
      planId: 'TURNOVER_HUNT',
      rng: () => 0.02,
    });
    assert.equal(forcedInt.possession, 'home');
    assert.equal(forcedInt.stats.away.turnovers, prevDef.stats.away.turnovers + 1);
    assert.ok(forcedInt.logs[0].title.includes('인터셉트'));

    // DC THIRD_DOWN_RUSH sack trigger
    const prevThird = {
      ...prevDef,
      down: 3,
      yardsToGo: 7,
    };
    const sacked = applyCoordinatorGameplanToPlay({
      prevState: prevThird,
      nextState: rawPassNext,
      offensePlay: 'SHORT_PASS',
      role: 'DC',
      planId: 'THIRD_DOWN_RUSH',
      rng: () => 0.1,
    });
    assert.equal(sacked.down, 4);
    assert.ok(sacked.ballYard < prevThird.ballYard);
    assert.equal(sacked.stats.home.sacks, prevThird.stats.home.sacks + 1);
  });

  it('triggers HC clutch consultation on 4th down and 2-minute clutch for OC/DC, and never for HC', () => {
    const kc = getTeamById('kc')!;
    const buf = getTeamById('buf')!;
    const match = createInitialMatchState(kc, buf);

    const fourthOff = {
      ...match,
      possession: 'home' as const,
      down: 4,
      yardsToGo: 2,
      ballYard: 70,
      phase: 'REGULAR' as const,
    };
    assert.equal(buildHcClutchConsultPrompt(fourthOff, 'HC'), null);
    const oc4th = buildHcClutchConsultPrompt(fourthOff, 'OC');
    assert.ok(oc4th);
    assert.equal(oc4th.situationType, 'FOURTH_DOWN');
    assert.equal(oc4th.recommendedConservativePlay, 'FIELD_GOAL');

    const twoMinDef = {
      ...match,
      possession: 'away' as const,
      quarter: 4,
      clockSeconds: 95,
      down: 1,
      yardsToGo: 10,
      ballYard: 35,
      phase: 'REGULAR' as const,
    };
    const dc2Min = buildHcClutchConsultPrompt(twoMinDef, 'DC');
    assert.ok(dc2Min);
    assert.equal(dc2Min.situationType, 'TWO_MIN_CLUTCH');
    assert.equal(buildHcClutchConsultPrompt(twoMinDef, 'OC'), null);

    // Ensure regular scrimmage play still works untouched
    const next = executeScrimmagePlay(match, 'INSIDE_RUN', 'ZONE_COVERAGE', () => 0.5);
    assert.ok(next.logs.length > match.logs.length);
  });

  it('runs full NFL OC weekly loop, evaluates reputation & HC offers in offseason, and promotes to HC', () => {
    const rng = createSeededRng(4242);
    let season = createFranchiseSeason('kc', rng, {
      mode: 'modern',
      startingRole: 'OC',
    });

    assert.equal(season.coordinator?.role, 'OC');
    assert.equal(season.coordinator?.reputation, INITIAL_COORDINATOR_REPUTATION);

    season = installNflCoordinatorGameplan(season, 'RED_ZONE_FOCUS');
    assert.equal(season.coordinator?.weeklyGameplan?.planId, 'RED_ZONE_FOCUS');
    assert.equal(season.coordinator?.weeklyGameplan?.week, 1);

    const meeting = buildCoordinatorStaffMeeting({
      role: 'OC',
      week: 1,
      seasonYear: season.seasonYear,
      opponentName: 'Buffalo Bills',
      opponentAbbr: 'BUF',
      opponentOffense: 88,
      opponentDefense: 84,
      league: 'NFL',
    });
    season = resolveNflCoordinatorStaffMeeting(season, meeting.choices[0]);
    assert.equal(
      season.coordinator?.weeklyStaffMeeting?.signatureCall,
      'FLEA_FLICKER'
    );

    // Simulate full regular season
    while (season.currentWeek <= season.totalWeeks) {
      season = resolveSeasonWeek(season, undefined, rng);
    }

    const withOffseason = openOffseason(season, rng);
    const evalData = withOffseason.coordinator?.lastSeasonEval;
    assert.ok(evalData, 'Expected coordinator season evaluation in NFL offseason');
    assert.equal(evalData.role, 'OC');
    assert.ok(evalData.hcOffers.length >= 1, 'Expected at least 1 HC promotion offer');

    const chosenOffer = evalData.hcOffers[0];
    const nextSeason = completeOffseasonAndStartNextSeason(
      withOffseason,
      [],
      [],
      rng,
      undefined,
      chosenOffer.teamId
    );
    assert.equal(nextSeason.userTeamId, chosenOffer.teamId);
    assert.equal(nextSeason.coordinator?.role, 'HC');
    assert.equal(nextSeason.coordinator?.promotedFromRole, 'OC');
    assert.equal(nextSeason.coordinator?.promotedYear, nextSeason.seasonYear);
  });

  it('runs full CFB DC weekly loop, evaluates reputation & HC offers, and promotes to HC', () => {
    const rng = createSeededRng(7777);
    let season = createCfbDynastySeason('ALA', rng, {
      startingRole: 'DC',
    });

    assert.equal(season.coordinator?.role, 'DC');
    season = installCfbCoordinatorGameplan(season, 'THIRD_DOWN_RUSH');
    assert.equal(season.coordinator?.weeklyGameplan?.planId, 'THIRD_DOWN_RUSH');

    const meeting = buildCoordinatorStaffMeeting({
      role: 'DC',
      week: 1,
      seasonYear: season.seasonYear,
      opponentName: 'Georgia Bulldogs',
      opponentAbbr: 'UGA',
      opponentOffense: 90,
      opponentDefense: 90,
      league: 'CFB',
    });
    season = resolveCfbCoordinatorStaffMeeting(season, meeting.choices[1]);
    assert.equal(
      season.coordinator?.weeklyStaffMeeting?.signatureCall,
      'DISGUISED_BLITZ'
    );

    // Simulate all 12 regular season weeks
    while (season.currentWeek <= season.totalWeeks) {
      season = resolveCfbSeasonWeek(season, undefined, rng);
    }

    const withOffseason = openCfbOffseason(season, rng);
    const evalData = withOffseason.coordinator?.lastSeasonEval;
    assert.ok(evalData, 'Expected coordinator season evaluation in CFB offseason');
    assert.equal(evalData.role, 'DC');
    assert.ok(evalData.hcOffers.length >= 1);

    const chosenOffer = evalData.hcOffers[0];
    const nextSeason = completeCfbOffseasonAndStartNextSeason(
      withOffseason,
      [],
      rng,
      null,
      chosenOffer.teamId
    );
    assert.equal(nextSeason.userTeamId, chosenOffer.teamId);
    assert.equal(nextSeason.coordinator?.role, 'HC');
    assert.equal(nextSeason.coordinator?.promotedFromRole, 'DC');

    // Direct sanity check on elite DC evaluation yielding internal promotion offer
    const eliteEval = evaluateCoordinatorSeasonPerformance({
      league: 'CFB',
      seasonYear: 2026,
      role: 'DC',
      currentReputation: 45,
      userTeamId: 'ALA',
      wins: 11,
      losses: 1,
      gamesPlayed: 12,
      pointsFor: 420,
      pointsAgainst: 168, // 14.0 Opp PPG -> S grade
      madePostseason: true,
      wonChampionship: true,
      rng: () => 0.5,
    });
    assert.equal(eliteEval.grade, 'S');
    assert.ok(eliteEval.newReputation > 70);
    assert.ok(eliteEval.hcOffers.some((o) => o.isInternalPromotion));
  });
});
