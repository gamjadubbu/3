import {
  CFB_CONFERENCE_META,
  CFB_PLAYABLE_TEAMS,
  getCfbTeamById,
} from '../data/cfbTeams';
import { NFL_TEAMS } from '../data/nflTeams';
import {
  CFB_START_YEAR,
  computeCfbStandings,
  createCfbDynastySeason,
  type CfbDynastyState,
  type NflCareerSummary,
} from './cfbSeason';
import { DEFAULT_COACH_NAME, DEFAULT_COACH_START_AGE } from './coachChronicle';
import { DEFAULT_DIFFICULTY } from './difficultyAndRecognition';
import type { CollegeCareerSummary } from './franchiseMeta';
import {
  computeStandings,
  createFranchiseSeason,
  getSeasonTeam,
  type FranchiseSeasonState,
} from './season';
import type { RngFn } from './simulator';

export interface CfbToNflJobOffer {
  teamId: string;
  teamName: string;
  teamAbbr: string;
  conference: 'AFC' | 'NFC';
  division: string;
  primaryColor: string;
  secondaryColor: string;
  offenseRating: number;
  defenseRating: number;
  avgOvr: number;
  tierLabel: 'CONTENDER' | 'RISING' | 'REBUILD';
  tierLabelKo: string;
  gmPitch: string;
  contractYears: number;
  startingOwnerTrust: number;
  startingFanSupport: number;
}

export function extractCollegeCareerSummary(
  cfbSeason: CfbDynastyState
): CollegeCareerSummary {
  const school = getCfbTeamById(cfbSeason.userTeamId);
  const standings = computeCfbStandings(cfbSeason);
  const curRow = standings[cfbSeason.userTeamId];
  const alreadyLoggedCurYear = cfbSeason.career.seasonHistory.some(
    (h) => h.seasonYear === cfbSeason.seasonYear
  );

  const totalWins = alreadyLoggedCurYear
    ? cfbSeason.career.totalWins
    : Math.max(cfbSeason.career.totalWins, curRow?.wins ?? 0);
  const totalLosses = alreadyLoggedCurYear
    ? cfbSeason.career.totalLosses
    : Math.max(cfbSeason.career.totalLosses, curRow?.losses ?? 0);

  return {
    schoolId: school.id,
    schoolName: school.name,
    schoolAbbr: school.abbr,
    primaryColor: school.primaryColor,
    secondaryColor: school.secondaryColor,
    conferenceShort: CFB_CONFERENCE_META[school.conference].short,
    seasonsCoached: Math.max(1, cfbSeason.career.careerYear),
    totalWins,
    totalLosses,
    confChampionships: cfbSeason.career.confChampionships,
    cfpAppearances: cfbSeason.career.cfpAppearances,
    nationalChampionships: cfbSeason.career.nationalChampionships,
    heismanWinners: (cfbSeason.career.heismanTrophies ?? []).length,
    lastSeasonYear: cfbSeason.seasonYear,
  };
}

/**
 * Generates 4 tailored NFL Head Coach job offers for an active CFB Dynasty coach,
 * scaled by their college championships, CFP appearances, and career win rate.
 */
export function generateNflOffersForCfbCoach(
  cfbSeason: CfbDynastyState,
  rng: RngFn = Math.random
): CfbToNflJobOffer[] {
  const summary = extractCollegeCareerSummary(cfbSeason);
  const games = summary.totalWins + summary.totalLosses;
  const winPct = games > 0 ? summary.totalWins / games : 0.6;
  const isEliteCollegeCoach =
    summary.nationalChampionships >= 1 ||
    summary.cfpAppearances >= 2 ||
    (summary.totalWins >= 18 && winPct >= 0.72);
  const isProvenCoach =
    isEliteCollegeCoach ||
    summary.confChampionships >= 1 ||
    summary.cfpAppearances >= 1 ||
    summary.totalWins >= 9;

  const shuffle = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const withAvg = NFL_TEAMS.map((t) => ({
    team: t,
    avg: (t.offenseRating + t.defenseRating) / 2,
  }));

  const contenders = shuffle(withAvg.filter((x) => x.avg >= 86));
  const rising = shuffle(withAvg.filter((x) => x.avg >= 81 && x.avg < 86));
  const rebuilds = shuffle(withAvg.filter((x) => x.avg < 81));

  const picked: { team: (typeof NFL_TEAMS)[number]; tier: 'CONTENDER' | 'RISING' | 'REBUILD' }[] = [];
  const usedIds = new Set<string>();
  const addFrom = (
    list: typeof withAvg,
    tier: 'CONTENDER' | 'RISING' | 'REBUILD',
    count: number
  ) => {
    for (const item of list) {
      if (picked.length >= 4 || count <= 0) break;
      if (usedIds.has(item.team.id)) continue;
      usedIds.add(item.team.id);
      picked.push({ team: item.team, tier });
      count -= 1;
    }
  };

  if (isEliteCollegeCoach) {
    addFrom(contenders, 'CONTENDER', 2);
    addFrom(rising, 'RISING', 1);
    addFrom(rebuilds, 'REBUILD', 1);
  } else if (isProvenCoach) {
    addFrom(contenders, 'CONTENDER', 1);
    addFrom(rising, 'RISING', 2);
    addFrom(rebuilds, 'REBUILD', 1);
  } else {
    addFrom(rising, 'RISING', 2);
    addFrom(rebuilds, 'REBUILD', 2);
  }

  // Fallback fill if any bucket was small
  addFrom(shuffle(withAvg), 'RISING', 4 - picked.length);

  return picked.map(({ team, tier }) => {
    const avgOvr = Number(((team.offenseRating + team.defenseRating) / 2).toFixed(1));
    const tierLabelKo =
      tier === 'CONTENDER'
        ? '슈퍼볼 컨텐더'
        : tier === 'RISING'
          ? '플레이오프 도약 구단'
          : '리빌딩 전권 위임';
    const gmPitch =
      tier === 'CONTENDER'
        ? `${summary.schoolName}에서 증명한 우승 DNA로 당장 슈퍼볼 트로피를 들어 올려주십시오. 완성형 로스터에 전술적 혁신만 더하면 됩니다.`
        : tier === 'RISING'
          ? `대학 무대를 지배한 공격·수비 시스템을 프로 무대로 이식해 주십시오. 젊은 핵심 코어를 플레이오프 강호로 끌어올릴 적임자입니다.`
          : `전폭적인 구단주 신임과 5년 장기 계약을 보장합니다. ${summary.schoolName}을 명가로 만든 리빌딩 수완으로 구단의 새 시대를 열어주십시오.`;

    const baseTrust = isEliteCollegeCoach ? 76 : isProvenCoach ? 70 : 65;
    const baseFan = isEliteCollegeCoach ? 74 : isProvenCoach ? 68 : 64;

    return {
      teamId: team.id,
      teamName: team.name,
      teamAbbr: team.abbr,
      conference: team.conference,
      division: team.division,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      offenseRating: team.offenseRating,
      defenseRating: team.defenseRating,
      avgOvr,
      tierLabel: tier,
      tierLabelKo,
      gmPitch,
      contractYears: tier === 'REBUILD' ? 5 : 4,
      startingOwnerTrust: Math.min(82, baseTrust + (tier === 'REBUILD' ? 4 : 0)),
      startingFanSupport: Math.min(80, baseFan + (tier === 'CONTENDER' ? 3 : 0)),
    };
  });
}

/**
 * Transitions an active CFB Dynasty Head Coach seamlessly into an NFL Franchise Head Coach career,
 * preserving coach name, exact age, difficulty, and archiving their full College Coaching Legacy.
 */
export function transitionCfbCoachToNfl(
  cfbSeason: CfbDynastyState,
  targetNflTeamId: string,
  offer?: CfbToNflJobOffer | null,
  rng: RngFn = Math.random
): FranchiseSeasonState {
  const collegeSummary = extractCollegeCareerSummary(cfbSeason);
  const seasonCompleted = cfbSeason.postseason?.currentRound === 'COMPLETE';
  const nflStartYear = Math.max(
    2026,
    seasonCompleted ? cfbSeason.seasonYear + 1 : cfbSeason.seasonYear
  );

  const nflSeason = createFranchiseSeason(targetNflTeamId, rng, {
    mode: 'modern',
    startYear: nflStartYear,
    coachName: cfbSeason.career.coachName,
    coachStartAge: cfbSeason.career.currentAge,
    difficulty: cfbSeason.difficulty,
  });

  const baseProfile = nflSeason.career.coachProfile!;
  const updatedProfile = {
    ...baseProfile,
    startAge: cfbSeason.career.startAge,
    currentAge: cfbSeason.career.currentAge,
    careerYear: 1,
  };

  return {
    ...nflSeason,
    fanSupport: offer?.startingFanSupport ?? 70,
    ownerTrust: offer?.startingOwnerTrust ?? 72,
    career: {
      ...nflSeason.career,
      coachProfile: updatedProfile,
      collegeCareerSummary: collegeSummary,
    },
  };
}

// ============================================================================
// NFL Head Coach -> CFB Dynasty Head Coach Jump (Pro-to-College)
// ============================================================================

export interface NflToCfbJobOffer {
  schoolId: string;
  schoolName: string;
  schoolShort: string;
  schoolAbbr: string;
  conferenceShort: string;
  prestige: 1 | 2 | 3 | 4 | 5;
  primaryColor: string;
  secondaryColor: string;
  offenseRating: number;
  defenseRating: number;
  avgOvr: number;
  stadiumName: string;
  tierLabel: 'BLUE_BLOOD' | 'CONTENDER' | 'REBUILD';
  tierLabelKo: string;
  adPitch: string;
  startingOwnerTrust: number;
  startingFanSupport: number;
}

export function extractNflCareerSummary(
  nflSeason: FranchiseSeasonState
): NflCareerSummary {
  const team = getSeasonTeam(nflSeason, nflSeason.userTeamId);
  const standings = computeStandings(nflSeason);
  const curRow = standings[nflSeason.userTeamId];
  const alreadyLoggedCurYear = nflSeason.career.seasonHistory.some(
    (h) => h.seasonYear === nflSeason.seasonYear
  );

  const totalWins = alreadyLoggedCurYear
    ? nflSeason.career.totalWins
    : nflSeason.career.totalWins + (curRow?.wins ?? 0);
  const totalLosses = alreadyLoggedCurYear
    ? nflSeason.career.totalLosses
    : nflSeason.career.totalLosses + (curRow?.losses ?? 0);
  const totalTies = alreadyLoggedCurYear
    ? nflSeason.career.totalTies
    : nflSeason.career.totalTies + (curRow?.ties ?? 0);

  const seasonsCoached = Math.max(
    1,
    nflSeason.career.coachProfile?.careerYear ??
      nflSeason.career.seasonsCompleted + 1
  );

  return {
    lastTeamId: team.id,
    lastTeamName: team.name,
    lastTeamAbbr: team.abbr,
    primaryColor: team.primaryColor,
    secondaryColor: team.secondaryColor,
    seasonsCoached,
    totalWins,
    totalLosses,
    totalTies,
    playoffAppearances: nflSeason.career.playoffAppearances,
    superBowlWins: nflSeason.career.superBowlWins,
    lastSeasonYear: nflSeason.seasonYear,
  };
}

/**
 * Generates 4 tailored CFB Dynasty Head Coach offers for an active NFL Head Coach
 * (modeled after iconic NFL-to-College moves like Nick Saban, Jim Harbaugh, Bill Belichick).
 */
export function generateCfbOffersForNflCoach(
  nflSeason: FranchiseSeasonState,
  rng: RngFn = Math.random
): NflToCfbJobOffer[] {
  const summary = extractNflCareerSummary(nflSeason);
  const games = summary.totalWins + summary.totalLosses;
  const winPct = games > 0 ? summary.totalWins / games : 0.55;
  const isSuperBowlLegend =
    summary.superBowlWins >= 1 ||
    summary.playoffAppearances >= 3 ||
    (summary.totalWins >= 30 && winPct >= 0.62);
  const isEstablishedNflCoach =
    isSuperBowlLegend ||
    summary.playoffAppearances >= 1 ||
    summary.totalWins >= 10;

  const shuffle = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i -= 1) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const withAvg = CFB_PLAYABLE_TEAMS.map((t) => ({
    team: t,
    avg: (t.offenseRating + t.defenseRating) / 2,
  }));

  const blueBloods = shuffle(withAvg.filter((x) => x.team.prestige === 5));
  const contenders = shuffle(withAvg.filter((x) => x.team.prestige === 4));
  const rebuilds = shuffle(withAvg.filter((x) => x.team.prestige <= 3));

  const picked: {
    team: (typeof CFB_PLAYABLE_TEAMS)[number];
    tier: 'BLUE_BLOOD' | 'CONTENDER' | 'REBUILD';
  }[] = [];
  const usedIds = new Set<string>();

  const addFrom = (
    list: typeof withAvg,
    tier: 'BLUE_BLOOD' | 'CONTENDER' | 'REBUILD',
    count: number
  ) => {
    for (const item of list) {
      if (picked.length >= 4 || count <= 0) break;
      if (usedIds.has(item.team.id)) continue;
      usedIds.add(item.team.id);
      picked.push({ team: item.team, tier });
      count -= 1;
    }
  };

  if (isSuperBowlLegend) {
    addFrom(blueBloods, 'BLUE_BLOOD', 2);
    addFrom(contenders, 'CONTENDER', 1);
    addFrom(rebuilds, 'REBUILD', 1);
  } else if (isEstablishedNflCoach) {
    addFrom(blueBloods, 'BLUE_BLOOD', 1);
    addFrom(contenders, 'CONTENDER', 2);
    addFrom(rebuilds, 'REBUILD', 1);
  } else {
    addFrom(contenders, 'CONTENDER', 2);
    addFrom(rebuilds, 'REBUILD', 2);
  }

  addFrom(shuffle(withAvg), 'CONTENDER', 4 - picked.length);

  return picked.map(({ team, tier }) => {
    const avgOvr = Number(((team.offenseRating + team.defenseRating) / 2).toFixed(1));
    const tierLabelKo =
      tier === 'BLUE_BLOOD'
        ? '블루블러드 명문'
        : tier === 'CONTENDER'
          ? '파워 컨퍼런스 강호'
          : '명가 재건 프로젝트';
    const sbTag =
      summary.superBowlWins > 0
        ? `슈퍼볼 ${summary.superBowlWins}회 우승 명장의 이름값만으로 전국 5성 유망주들이 캠퍼스로 몰려들 것입니다.`
        : `NFL ${summary.lastTeamName}에서 쌓은 프로 전술 시스템은 전국 고교 유망주들에게 최고의 NFL 직행 보증수표입니다.`;
    const adPitch =
      tier === 'BLUE_BLOOD'
        ? `${sbTag} ${team.school}의 전폭적인 NIL 지원과 함께 당장 CFP 내셔널 챔피언십에 도전해 주십시오.`
        : tier === 'CONTENDER'
          ? `${sbTag} ${team.school}을 컨퍼런스 정상과 12팀 CFP 플레이오프 단골 강호로 끌어올릴 적임자입니다.`
          : `이사회 전권과 넉넉한 리빌딩 기간을 보장합니다. 프로 무대 경험을 살려 ${team.school} 캠퍼스에 새로운 왕조를 세워주십시오.`;

    const baseTrust = isSuperBowlLegend ? 80 : isEstablishedNflCoach ? 74 : 68;
    const baseFan = isSuperBowlLegend ? 78 : isEstablishedNflCoach ? 72 : 66;

    return {
      schoolId: team.id,
      schoolName: team.name,
      schoolShort: team.school,
      schoolAbbr: team.abbr,
      conferenceShort: CFB_CONFERENCE_META[team.conference].short,
      prestige: team.prestige,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      offenseRating: team.offenseRating,
      defenseRating: team.defenseRating,
      avgOvr,
      stadiumName: team.stadiumName,
      tierLabel: tier,
      tierLabelKo,
      adPitch,
      startingOwnerTrust: Math.min(85, baseTrust + (tier === 'REBUILD' ? 4 : 0)),
      startingFanSupport: Math.min(84, baseFan + (tier === 'BLUE_BLOOD' ? 4 : 0)),
    };
  });
}

/**
 * Transitions an active NFL Franchise Head Coach seamlessly into CFB Dynasty Mode,
 * preserving coach name, exact age, difficulty, and archiving their full NFL Career Legacy.
 */
export function transitionNflCoachToCfb(
  nflSeason: FranchiseSeasonState,
  targetSchoolId: string,
  offer?: NflToCfbJobOffer | null,
  rng: RngFn = Math.random
): CfbDynastyState {
  const nflSummary = extractNflCareerSummary(nflSeason);
  const coachName =
    nflSeason.career.coachProfile?.coachName ?? DEFAULT_COACH_NAME;
  const currentAge =
    nflSeason.career.coachProfile?.currentAge ?? DEFAULT_COACH_START_AGE;
  const startAge = nflSeason.career.coachProfile?.startAge ?? currentAge;
  const seasonCompleted = nflSeason.postseason?.currentRound === 'COMPLETE';
  const cfbStartYear = Math.max(
    CFB_START_YEAR,
    seasonCompleted ? nflSeason.seasonYear + 1 : nflSeason.seasonYear
  );

  const cfbSeason = createCfbDynastySeason(targetSchoolId, rng, {
    coachName,
    coachStartAge: currentAge,
    difficulty: nflSeason.difficulty ?? DEFAULT_DIFFICULTY,
    seasonYear: cfbStartYear,
    existingFanSupport: offer?.startingFanSupport ?? 72,
    existingOwnerTrust: offer?.startingOwnerTrust ?? 74,
  });

  return {
    ...cfbSeason,
    career: {
      ...cfbSeason.career,
      coachName,
      startAge,
      currentAge,
      careerYear: 1,
      nflCareerSummary: nflSummary,
    },
  };
}
