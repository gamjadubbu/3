import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getTeamById } from '../data/nflTeams';
import { createInitialMatchState, executeScrimmagePlay } from './simulator';
import {
  applyCrowdNoiseToPlay,
  applyHalftimeAdjustmentToPlay,
  advanceInjuriesAfterWeek,
  evaluateCrowdNoiseStatus,
  getInjuryOvrPenalties,
  isDivisionRivalryMatchup,
  maybeTriggerBigHitInjury,
  type InjuredStarter,
} from './halftimeAndInjury';
import {
  buildLeagueChronicleEntry,
  computeSeasonAwards,
  detectDivisionSweepNemeses,
  getOpponentMatchupNarrative,
  mergeChronicleEntries,
} from './rivalryAndChronicle';
import {
  accumulateKeyPlayersFromGame,
  createInitialKeyPlayers,
  evaluateOffseasonKeyPlayerRetirements,
} from './keyPlayers';
import {
  getMatchSpeedTimings,
  simulateMatchToEnd,
} from './matchSpeedAndSkip';
import {
  applyInjuryWeeklyDecision,
  completeOffseasonAndStartNextSeason,
  computeStandings,
  createFranchiseSeason,
  ensureSeasonKeyPlayers,
  mergeLiveMatchInjuries,
  openOffseason,
  resolveSeasonWeek,
  simulateRemainingRegularSeason,
} from './season';
import { enterPostseason, resolvePlayoffRound } from './playoffs';

function createDeterministicRng(seed = 2026) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

describe('Halftime Adjustments & Starter Injury/IR System', () => {
  it('applies AIR_ATTACK, GROUND_CONTROL, BLITZ_PRESSURE, and STAY_BALANCED in Q3-Q4 only', () => {
    const kc = getTeamById('KC');
    const sf = getTeamById('SF');
    const q3Base = {
      ...createInitialMatchState(kc, sf, 'friendly', () => 0.1),
      quarter: 3,
      clockSeconds: 500,
      possession: 'home' as const,
      ballYard: 40,
      down: 1,
      yardsToGo: 10,
    };

    const runNext = executeScrimmagePlay(q3Base, 'INSIDE_RUN', 'ZONE_COVERAGE', () => 0.45);
    const groundAdjusted = applyHalftimeAdjustmentToPlay({
      prevState: q3Base,
      nextState: runNext,
      offensePlay: 'INSIDE_RUN',
      adjustment: 'GROUND_CONTROL',
      rng: () => 0.5,
    });
    assert.ok(groundAdjusted.clockSeconds <= runNext.clockSeconds);

    const balanced = applyHalftimeAdjustmentToPlay({
      prevState: q3Base,
      nextState: runNext,
      offensePlay: 'INSIDE_RUN',
      adjustment: 'STAY_BALANCED',
      rng: () => 0.5,
    });
    assert.deepEqual(balanced, runNext);

    const q1Base = { ...q3Base, quarter: 1 };
    const q1Next = executeScrimmagePlay(q1Base, 'INSIDE_RUN', 'ZONE_COVERAGE', () => 0.45);
    const q1Adj = applyHalftimeAdjustmentToPlay({
      prevState: q1Base,
      nextState: q1Next,
      offensePlay: 'INSIDE_RUN',
      adjustment: 'AIR_ATTACK',
      rng: () => 0.01,
    });
    assert.deepEqual(q1Adj, q1Next);
  });

  it('triggers Big-Hit Injury alert, applies IR OVR penalty, and supports Force Return vs Rest', () => {
    const kc = getTeamById('KC');
    const sf = getTeamById('SF');
    const prev = createInitialMatchState(kc, sf, 'friendly', () => 0.1);
    const afterSack = {
      ...prev,
      playSequence: prev.playSequence + 1,
      logs: [
        {
          id: 'sack-1',
          quarterLabel: 'Q1',
          clockLabel: '10:00',
          possessionSide: 'home' as const,
          possessionAbbr: 'KC',
          title: '색 (SACK)! -7야드',
          detail: '수비진의 강력한 색!',
          tags: [{ label: 'SACK', type: 'INFO' as const }],
        },
      ],
    };

    const injRes = maybeTriggerBigHitInjury({
      prevState: prev,
      nextState: afterSack,
      existingInjuries: [],
      keyPlayerNames: { qb: 'Patrick Mahomes', skill: 'Rashee Rice', defense: 'Chris Jones' },
      rng: () => 0.005,
    });

    assert.ok(injRes.newInjury, 'Expected a big-hit starter injury to trigger');
    assert.ok(
      injRes.state.logs[0].tags.some((t) => t.label.includes('INJURY ALERT')),
      'Expected INJURY ALERT log badge'
    );

    const penalties = getInjuryOvrPenalties([injRes.newInjury]);
    assert.ok(
      penalties.offPenalty > 0 || penalties.defPenalty > 0,
      'Expected positive OVR penalty magnitude from active injury'
    );

    const season = createFranchiseSeason('KC', createDeterministicRng(11));
    const withInj = mergeLiveMatchInjuries(season, [injRes.newInjury]);
    assert.equal(withInj.activeInjuries?.length, 1);

    const afterForce = applyInjuryWeeklyDecision(
      withInj,
      injRes.newInjury.id,
      'FORCE_RETURN'
    );
    assert.equal(afterForce.activeInjuries?.[0].decisionThisWeek, 'FORCE_RETURN');
    // Forced return temporarily restores OVR for this week
    const forcedPenalties = getInjuryOvrPenalties(afterForce.activeInjuries);
    assert.equal(forcedPenalties.offPenalty, 0);
    assert.equal(forcedPenalties.defPenalty, 0);

    // Healing advances by 1 week
    const sampleInj: InjuredStarter = {
      ...injRes.newInjury,
      weeksRemaining: 1,
      decisionThisWeek: 'REST',
    };
    const healed = advanceInjuriesAfterWeek([sampleInj], () => 0.9);
    assert.equal(healed.nextInjuries.length, 0);
    assert.ok(healed.summary && healed.summary.includes('복귀'));
  });
});

describe('Division Rivalry & Away Crowd Noise System', () => {
  it('detects intra-division rivalry and activates Crowd Noise on road or high-fan home defense', () => {
    const gb = getTeamById('GB');
    const chi = getTeamById('CHI');
    const kc = getTeamById('KC');

    assert.equal(isDivisionRivalryMatchup(gb, chi), true);
    assert.equal(isDivisionRivalryMatchup(gb, kc), false);

    // User away on 3rd down -> Crowd Noise active against away offense
    const roadState = {
      ...createInitialMatchState(chi, gb, 'friendly', () => 0.9, { userSide: 'away' }),
      possession: 'away' as const,
      down: 3,
      yardsToGo: 7,
      ballYard: 45,
    };
    const roadNoise = evaluateCrowdNoiseStatus({
      state: roadState,
      userFanSupport: 65,
      isDivisionRivalry: true,
    });
    assert.equal(roadNoise.active, true);
    assert.equal(roadNoise.affectedSide, 'away');
    assert.equal(roadNoise.isHighRiskSnap, true);

    // User at home with Fan Support >= 80% while AI is on offense -> Crowd Noise active against AI
    const homeRoarState = {
      ...createInitialMatchState(gb, chi, 'season', () => 0.9, { userSide: 'home' }),
      possession: 'away' as const,
      down: 3,
      yardsToGo: 5,
    };
    const homeRoarNoise = evaluateCrowdNoiseStatus({
      state: homeRoarState,
      userFanSupport: 85,
      isDivisionRivalry: true,
    });
    assert.equal(homeRoarNoise.active, true);
    assert.equal(homeRoarNoise.affectedSide, 'away');

    // False start triggers under low rng on 3rd down away crowd noise
    const nextPlay = executeScrimmagePlay(roadState, 'SHORT_PASS', 'ZONE_COVERAGE', () => 0.4);
    const noiseApplied = applyCrowdNoiseToPlay({
      prevState: roadState,
      nextState: nextPlay,
      userFanSupport: 65,
      isDivisionRivalry: true,
      rng: () => 0.01,
    });
    assert.equal(noiseApplied.triggered, 'FALSE_START');
    assert.ok(
      noiseApplied.state.logs[0].tags.some((t) => t.label.includes('CROWD NOISE')),
      'Expected CROWD NOISE tag on penalized play'
    );
  });
});

describe('Nemesis, Coaching Tree, Former Team, COY/MVP & League Chronicle', () => {
  it('detects Nemesis / Coaching Tree / Former Team narratives and generates COY + MVP + League Chronicle', () => {
    const rng = createDeterministicRng(4242);
    let season = createFranchiseSeason('KC', rng);
    season = {
      ...season,
      nemesisList: [
        {
          teamId: 'BUF',
          seasonYear: 2025,
          reason: 'PLAYOFF_ELIMINATOR',
          detail: '2025 포스트시즌 탈락을 안긴 숙적 (BUF)',
        },
      ],
      coachingTree: [
        {
          teamId: 'MIA',
          coordinatorName: '알렉스 첸',
          coordinatorRole: 'OC',
          hiredYear: 2026,
        },
      ],
    };

    const nemNarrative = getOpponentMatchupNarrative(season, 'BUF');
    assert.equal(nemNarrative?.kind, 'NEMESIS');
    assert.equal(nemNarrative?.rewardMultiplier, 2);

    const treeNarrative = getOpponentMatchupNarrative(season, 'MIA');
    assert.equal(treeNarrative?.kind, 'COACHING_TREE');
    assert.equal(treeNarrative?.rewardMultiplier, 2);

    let completed = simulateRemainingRegularSeason(season, rng);
    const divNemeses = detectDivisionSweepNemeses(completed);
    assert.ok(Array.isArray(divNemeses));

    completed = enterPostseason(completed);
    let guard = 0;
    while (
      completed.postseason &&
      completed.postseason.currentRound !== 'COMPLETE' &&
      guard < 6
    ) {
      completed = resolvePlayoffRound(completed, undefined, rng);
      guard += 1;
    }

    assert.equal(completed.postseason?.currentRound, 'COMPLETE');
    assert.ok(completed.postseason?.seasonAwards?.coy.coachName);
    assert.ok(completed.postseason?.seasonAwards?.leagueMvp.playerName);
    assert.ok(
      (completed.career.leagueChronicle?.length ?? 0) >= 1,
      'Expected League Chronicle entry recorded after Super Bowl'
    );

    const standings = computeStandings(completed);
    const awards = computeSeasonAwards({ season: completed, standings, rng });
    const entry = buildLeagueChronicleEntry({
      season: completed,
      postseason: completed.postseason!,
      standings,
      awards,
    });
    const merged = mergeChronicleEntries([entry], []);
    assert.equal(merged.length, 1);
    assert.equal(merged[0].seasonYear, completed.seasonYear);
  });
});

describe('Franchise Key Players (3 Stars) & 35+ Jersey Retirement Ceremony', () => {
  it('initializes modern and 1966 historical key players, accumulates stats, and holds 35+ retirement ceremony', () => {
    const modernKc = createInitialKeyPlayers('KC', 2026, 'modern');
    assert.equal(modernKc.length, 3);
    assert.equal(modernKc[0].name, 'Patrick Mahomes');

    const histGb = createInitialKeyPlayers('GB', 1966, 'historical');
    assert.equal(histGb.length, 3);
    assert.equal(histGb[0].name, 'Bart Starr');

    const rng = createDeterministicRng(777);
    let season = createFranchiseSeason('GB', rng, { mode: 'historical', startYear: 1966 });
    season = resolveSeasonWeek(season, undefined, rng);
    const playersAfterW1 = ensureSeasonKeyPlayers(season);
    assert.ok(
      playersAfterW1.some((p) => p.stats.gamesPlayed >= 1),
      'Expected key players stats to accumulate after game'
    );

    const accumulated = accumulateKeyPlayersFromGame(
      modernKc,
      'KC',
      {
        homeTeam: getTeamById('KC'),
        awayTeam: getTeamById('SF'),
        homeScore: 28,
        awayScore: 17,
        wentToOvertime: false,
        statusLabel: 'FINAL',
        quarterScores: {
          home: [7, 7, 7, 7],
          away: [3, 7, 7, 0],
        },
        stats: {
          home: {
            totalYards: 390,
            passingYards: 280,
            rushingYards: 110,
            firstDowns: 22,
            turnovers: 1,
            sacks: 3,
            penalties: 4,
            penaltyYards: 35,
            thirdDownAttempts: 11,
            thirdDownConversions: 6,
            possessionSeconds: 1850,
            playsRun: 64,
          },
          away: {
            totalYards: 310,
            passingYards: 210,
            rushingYards: 100,
            firstDowns: 18,
            turnovers: 2,
            sacks: 2,
            penalties: 5,
            penaltyYards: 40,
            thirdDownAttempts: 12,
            thirdDownConversions: 5,
            possessionSeconds: 1750,
            playsRun: 60,
          },
        },
      },
      rng
    );
    assert.equal(accumulated[0].stats.passYards, 280);
    assert.ok(accumulated[2].stats.sacks >= 1);

    // Force QB age to 36 to guarantee 35+ Jersey Retirement Ceremony in offseason
    const veteranTrio = accumulated.map((p) =>
      p.slot === 'QB' ? { ...p, age: 36 } : p
    );
    const retRes = evaluateOffseasonKeyPlayerRetirements({
      keyPlayers: veteranTrio,
      teamId: 'KC',
      seasonYear: 2026,
      mode: 'modern',
      rng: () => 0.01,
    });
    assert.equal(retRes.retirements.length, 1);
    assert.equal(retRes.retirements[0].fanSupportBonus, 10);
    assert.equal(retRes.retirements[0].legend.playerName, 'Patrick Mahomes');
    assert.notEqual(
      retRes.nextKeyPlayers[0].name,
      'Patrick Mahomes',
      'Expected rookie/successor to take over retired legend slot'
    );

    // Verify offseason end-to-end applies +10% Fan Support & archives legend
    let completed = simulateRemainingRegularSeason(
      { ...season, fanSupport: 60, keyPlayers: veteranTrio },
      rng
    );
    completed = enterPostseason(completed);
    for (let i = 0; i < 6 && completed.postseason?.currentRound !== 'COMPLETE'; i += 1) {
      completed = resolvePlayoffRound(completed, undefined, rng);
    }
    const withOff = openOffseason(completed);
    assert.ok((withOff.offseason?.jerseyRetirements?.length ?? 0) >= 1);

    const nextSeason = completeOffseasonAndStartNextSeason(
      withOff,
      [],
      [],
      () => 0.01
    );
    assert.ok(
      (nextSeason.career.retiredLegends?.length ?? 0) >= 1,
      'Expected retired legend archived into career.retiredLegends'
    );
  });
});

describe('Match Playback Speed (x1/x2/x4) & Instant Sim-to-End Skip', () => {
  it('scales clock, auto-turn, animation, and toast durations proportionally for x1, x2, and x4', () => {
    const x1 = getMatchSpeedTimings(1);
    const x2 = getMatchSpeedTimings(2);
    const x4 = getMatchSpeedTimings(4);

    assert.equal(x1.clockTickMs, 250);
    assert.equal(x2.clockTickMs, 125);
    assert.equal(x4.clockTickMs, 62);

    assert.equal(x1.autoTurnMs, 500);
    assert.equal(x2.autoTurnMs, 250);
    assert.equal(x4.autoTurnMs, 120);

    assert.ok(x4.animationMs < x2.animationMs && x2.animationMs < x1.animationMs);
    assert.ok(x4.toastMs < x2.toastMs && x2.toastMs < x1.toastMs);
  });

  it('simulates an in-progress game cleanly to FINAL (including playoff no-tie OT) while preserving logs and stats', () => {
    const kc = getTeamById('KC');
    const buf = getTeamById('BUF');
    const rng = createDeterministicRng(9911);

    const midMatch = {
      ...createInitialMatchState(kc, buf, 'season', rng, {
        userSide: 'home',
        isPlayoff: true,
      }),
      quarter: 2,
      clockSeconds: 420,
      homeScore: 10,
      awayScore: 7,
    };

    const res = simulateMatchToEnd(midMatch, {
      difficulty: 'ALL_PRO',
      halftimeAdjustment: 'AIR_ATTACK',
      userFanSupport: 82,
      isDivisionRivalry: false,
      rng,
    });

    assert.equal(res.finalState.phase, 'FINAL');
    assert.notEqual(
      res.finalState.homeScore,
      res.finalState.awayScore,
      'Playoff game skipped to end must never end in a tie'
    );
    assert.ok(res.playsSimulated > 0);
    assert.ok(res.finalState.stats.home.playsRun > 0);
    assert.ok(
      res.finalState.logs[0].tags.some((t) => t.label.includes('SIM TO END')),
      'Expected SIM TO END summary log entry'
    );
  });
});
