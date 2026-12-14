import test from 'node:test';
import assert from 'node:assert/strict';
import { getCfbTeamById } from '../data/cfbTeams';
import {
  buildInitialCfbUserRoster,
  completeCfbOffseasonAndStartNextSeason,
  createCfbDynastySeason,
  enterCfbConferenceChampionships,
  ensureCfbUserRoster,
  openCfbOffseason,
  resolveCfbPostseasonRound,
  simulateRemainingCfbRegularSeason,
  type CfbDynastyState,
  type CfbRecruitCard,
} from './cfbSeason';
import type { CfbTransferPortalCard } from './cfbExtras';

function makeDeterministicRng(seed = 20260501) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

function finishPostseason(season: CfbDynastyState, rng: () => number): CfbDynastyState {
  let cur = simulateRemainingCfbRegularSeason(season, rng);
  cur = enterCfbConferenceChampionships(cur);
  let guard = 0;
  while (cur.postseason && cur.postseason.currentRound !== 'COMPLETE' && guard < 10) {
    cur = resolveCfbPostseasonRound(cur, undefined, rng);
    guard += 1;
  }
  return cur;
}

test('CFB roster graduates SR seniors, advances classes, and adds HS recruits, Commit Flips, and Transfer Portal signings', () => {
  const rng = makeDeterministicRng(42);
  // Pick a playable team that has at least one 2026 SR star
  const team = getCfbTeamById('AUB');
  const seniors2026 = team.starPlayers2026.filter((p) => p.classYear === 'SR');
  const season2026 = createCfbDynastySeason('AUB', rng);

  assert.ok(Array.isArray(season2026.userRoster));
  assert.equal(season2026.userRoster.length, team.starPlayers2026.length);

  const completed2026 = finishPostseason(season2026, rng);
  const off2026 = openCfbOffseason(completed2026, rng);

  const hsRecruit: CfbRecruitCard = {
    id: 'rec-2027-1',
    name: 'Malik Sterling',
    position: 'QB',
    side: 'OFF',
    stars: 5,
    hometown: 'Atlanta, GA',
    cost: 110,
    offenseDelta: 4,
    defenseDelta: 0,
    scoutNote: '전국 Top 25 블루칩 5성 쿼터백',
  };
  const flipRecruit: CfbRecruitCard = {
    id: 'flip-2027-9999',
    name: 'Kaden Vance',
    position: 'WR',
    side: 'OFF',
    stars: 5,
    hometown: 'Birmingham, AL',
    cost: 0,
    offenseDelta: 4,
    defenseDelta: 0,
    scoutNote: '🔥 Alabama 진학 예정이던 5★ 특급 유망주 전격 플립(Flip) 영입!',
  };
  const transfer: CfbTransferPortalCard = {
    id: 'portal-2027-def',
    name: 'Devon Ramsey',
    position: 'EDGE',
    side: 'DEF',
    classYear: 'SR',
    originTeamId: 'UGA',
    originSchool: 'Georgia',
    offenseDelta: 0,
    defenseDelta: 3,
    impactTag: '즉시 주전 수비 캡틴',
    scoutNote: 'Georgia 출신 수비 에이스',
  };

  const season2027 = completeCfbOffseasonAndStartNextSeason(
    off2026,
    [hsRecruit, flipRecruit],
    rng,
    transfer
  );

  const { active, alumni } = ensureCfbUserRoster(season2027);

  // Every 2026 SR must be permanently removed from active roster and present in alumni
  for (const sr of seniors2026) {
    assert.equal(
      active.some((p) => p.name === sr.name),
      false,
      `Graduated 2026 senior ${sr.name} must not remain on 2027 active roster`
    );
    assert.equal(
      alumni.some((p) => p.name === sr.name && p.graduatedYear === 2026),
      true,
      `Graduated 2026 senior ${sr.name} must be archived in graduatedAlumni`
    );
  }

  // Verify newly signed players appear with exact origins and class years
  const qbRec = active.find((p) => p.name === 'Malik Sterling');
  assert.ok(qbRec);
  assert.equal(qbRec.origin, 'RECRUIT');
  assert.equal(qbRec.classYear, 'FR');
  assert.equal(qbRec.signedYear, 2027);

  const wrFlip = active.find((p) => p.name === 'Kaden Vance');
  assert.ok(wrFlip);
  assert.equal(wrFlip.origin, 'FLIP');
  assert.equal(wrFlip.classYear, 'FR');

  const edgePortal = active.find((p) => p.name === 'Devon Ramsey');
  assert.ok(edgePortal);
  assert.equal(edgePortal.origin, 'TRANSFER_PORTAL');
  assert.equal(edgePortal.previousSchool, 'Georgia');
  assert.equal(edgePortal.classYear, 'SR');
});

test('Graduated/retired seniors NEVER win the Heisman Trophy in later seasons (user & CPU)', () => {
  const rng = makeDeterministicRng(9911);
  // Start with a team whose primary QB in 2026 is a SR (find one dynamically from data)
  const srTeam = getCfbTeamById('TEX');
  const graduatedNames2026 = new Set(
    srTeam.starPlayers2026
      .filter((p) => p.classYear === 'SR')
      .map((p) => p.name)
  );

  // Simulate 4 full seasons (2026 -> 2029) and check every Heisman winner
  let cur = createCfbDynastySeason(srTeam.id, rng);
  for (let yr = 0; yr < 4; yr++) {
    cur = finishPostseason(cur, rng);
    const heisman = cur.postseason?.heismanWinner;
    assert.ok(heisman, `Year ${cur.seasonYear} must crown a Heisman winner`);

    if (cur.seasonYear > 2026) {
      // Check against the winning team's 2026 seniors who should already be graduated
      const winTeam = getCfbTeamById(heisman.teamId);
      const yearsElapsed = cur.seasonYear - 2026;
      const expired2026Names = new Set(
        winTeam.starPlayers2026
          .filter((p) => {
            const idx = ['FR', 'SO', 'JR', 'SR'].indexOf(p.classYear);
            return idx + yearsElapsed >= 4;
          })
          .map((p) => p.name)
      );
      assert.equal(
        expired2026Names.has(heisman.playerName),
        false,
        `Expired/graduated player ${heisman.playerName} won the ${cur.seasonYear} Heisman for ${winTeam.school}!`
      );
    }

    if (cur.seasonYear > 2026 && heisman.teamId === cur.userTeamId) {
      assert.equal(graduatedNames2026.has(heisman.playerName), false);
      const { active } = ensureCfbUserRoster(cur);
      const matching = active.find((p) => p.name === heisman.playerName);
      assert.ok(matching, 'User Heisman winner must exist on the active roster');
      assert.equal(matching.heismanYear, cur.seasonYear);
    }

    const off = openCfbOffseason(cur, rng);
    const topRecruit = off.offseason!.recruits[0];
    cur = completeCfbOffseasonAndStartNextSeason(off, [topRecruit], rng, null);
  }
});

test('Legacy saves without userRoster automatically filter out graduated 2026 seniors via ensureCfbUserRoster', () => {
  const legacy2029 = buildInitialCfbUserRoster('OSU', 2029);
  const osu = getCfbTeamById('OSU');
  const expired2026 = osu.starPlayers2026.filter((p) => {
    const idx = ['FR', 'SO', 'JR', 'SR'].indexOf(p.classYear);
    return idx + 3 >= 4; // SO, JR, SR from 2026 are all graduated by 2029
  });

  for (const p of expired2026) {
    assert.equal(
      legacy2029.active.some((a) => a.name === p.name),
      false,
      `Legacy 2029 active roster must exclude graduated ${p.name}`
    );
    assert.equal(
      legacy2029.alumni.some((a) => a.name === p.name),
      true,
      `Legacy 2029 alumni must include graduated ${p.name}`
    );
  }
  assert.ok(legacy2029.active.length >= 3, 'Legacy save must retain at least 3 active stars');
});
