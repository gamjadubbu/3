import { NFL_TEAMS } from '../data/nflTeams';
import { resolveTeamForYear, type SeasonEraMode } from '../data/nflHistory';
import type { CoachRole } from './coachChronicle';
import type {
  DraftProspectCard,
  OffseasonMoverSummary,
  TeamRatingsMap,
} from './franchiseMeta';
import type { RngFn } from './simulator';

export const LEAGUE_AI_MIN_OVR = 75;
export const LEAGUE_AI_MAX_OVR = 93;
export const LEAGUE_MEAN_OVR = 83.5;
export const SOFT_CAP_THRESHOLD = 88;
export const SOFT_CAP_MULTIPLIER = 0.45; // Half or less above 88, accumulated in float then rounded
export const USER_MAX_OVR = 95;
export const USER_MIN_OVR = 75;

export type RosterTurnoverCategory =
  | 'RETIREMENT'
  | 'CAP_DEPARTURE'
  | 'STAFF_POACH';

export interface RosterTurnoverEvent {
  id: string;
  scope: 'USER' | 'LEAGUE';
  category: RosterTurnoverCategory;
  teamId: string;
  teamAbbr: string;
  teamName: string;
  subjectName: string;
  roleLabel: string;
  age?: number;
  headline: string;
  detail: string;
  offDelta: number;
  defDelta: number;
}

export interface SuperBowlHangoverEvent {
  triggered: boolean;
  reason: 'SUPER_BOWL_CHAMP' | 'PLAYOFF_CONTENDER';
  poachedCoordinatorRole: 'OC' | 'DC';
  poachedCoordinatorName: string;
  hiringTeamAbbr: string;
  hiringTeamName: string;
  headline: string;
  dialogue: string;
  perksReset: boolean;
  latePickGradeApplied: boolean;
}

export interface OffseasonTurnoverReport {
  seasonYear: number;
  nextSeasonYear: number;
  speaker: CoachRole;
  speakerName: string;
  speakerTitle: string;
  dialogue: string;
  userEvents: RosterTurnoverEvent[];
  leagueEvents: RosterTurnoverEvent[];
  userOffDecay: number; // positive integer representing magnitude of drop, e.g. 2..4
  userDefDecay: number; // positive integer representing magnitude of drop, e.g. 2..4
  preDecayOff: number;
  preDecayDef: number;
  postDecayOff: number;
  postDecayDef: number;
  hangoverEvent: SuperBowlHangoverEvent | null;
}

export interface SoftCapCalculation {
  baseRating: number;
  rawGain: number;
  effectiveGain: number;
  finalRating: number;
  softCapped: boolean;
  rawFloatAccumulated: number;
}

/**
 * Diminishing Returns (Soft Cap) formula above 88 OVR:
 * - Points up to 88 count at full 1.0x value.
 * - Points above 88 accumulate at 0.45x (strictly <= 50%) in floating point and round at the end.
 * - Prevents 2-3 season 95+ juggernauts while keeping 88-92 retooling intense.
 */
export function applySoftCapGain(
  baseRating: number,
  rawGain: number,
  maxRating: number = USER_MAX_OVR
): SoftCapCalculation {
  if (rawGain <= 0) {
    const clamped = Math.max(USER_MIN_OVR, Math.min(maxRating, Math.round(baseRating)));
    return {
      baseRating,
      rawGain,
      effectiveGain: clamped - baseRating,
      finalRating: clamped,
      softCapped: false,
      rawFloatAccumulated: 0,
    };
  }

  const belowCapRoom = Math.max(0, SOFT_CAP_THRESHOLD - baseRating);
  const fullGain = Math.min(rawGain, belowCapRoom);
  const aboveCapRaw = Math.max(0, rawGain - fullGain);
  const aboveCapFloat = aboveCapRaw * SOFT_CAP_MULTIPLIER;
  const totalFloat = fullGain + aboveCapFloat;
  const roundedGain = Math.round(totalFloat);
  const finalRating = Math.max(
    USER_MIN_OVR,
    Math.min(maxRating, baseRating + roundedGain)
  );

  return {
    baseRating,
    rawGain,
    effectiveGain: finalRating - baseRating,
    finalRating,
    softCapped: aboveCapRaw > 0,
    rawFloatAccumulated: Number(totalFloat.toFixed(2)),
  };
}

/**
 * Computes natural offseason aging/cap/retirement decline for a team:
 * - 90+ elite rosters face heavier salary cap squeeze & veteran attrition: -3 to -4
 * - 84..89 solid rosters face -2 to -3 (occasionally -4)
 * - <= 83 rosters face gentler -2 to -3 attrition
 */
export function computeNaturalOffseasonDecay(
  currentRating: number,
  rng: RngFn = Math.random
): number {
  if (currentRating >= 90) {
    return rng() < 0.55 ? 4 : 3; // strictly 3..4 for 90+ juggernauts
  }
  if (currentRating >= 85) {
    const r = rng();
    if (r < 0.4) return 2;
    if (r < 0.85) return 3;
    return 4;
  }
  return rng() < 0.65 ? 2 : 3; // 2..3
}

interface VeteranTemplate {
  name: string;
  position: string;
  side: 'OFF' | 'DEF';
  age: number;
}

const VETERAN_RETIREMENT_POOL: VeteranTemplate[] = [
  { name: '마커스 랠리', position: 'QB', side: 'OFF', age: 38 },
  { name: '트렌트 캘러웨이', position: 'LT', side: 'OFF', age: 36 },
  { name: '제이슨 맥브라이드', position: 'C', side: 'OFF', age: 36 },
  { name: '디안드레 홉슨', position: 'WR', side: 'OFF', age: 35 },
  { name: '그렉 올슨 주니어', position: 'TE', side: 'OFF', age: 35 },
  { name: '칼리스 캠벨슨', position: 'EDGE', side: 'DEF', age: 37 },
  { name: '애런 도널드슨', position: 'DT', side: 'DEF', age: 35 },
  { name: '바비 와그너스', position: 'LB', side: 'DEF', age: 35 },
  { name: '패트릭 피터스', position: 'CB', side: 'DEF', age: 34 },
  { name: '해리슨 스미슨', position: 'S', side: 'DEF', age: 36 },
];

const CAP_CASUALTY_POOL: VeteranTemplate[] = [
  { name: '타이릭 윌리엄스', position: 'WR', side: 'OFF', age: 30 },
  { name: '조 믹스웰', position: 'RB', side: 'OFF', age: 29 },
  { name: '래러미 턴실러', position: 'OT', side: 'OFF', age: 31 },
  { name: '브랜든 셰리프', position: 'OG', side: 'OFF', age: 31 },
  { name: '하산 레딕스', position: 'EDGE', side: 'DEF', age: 30 },
  { name: '조이 보사노바', position: 'EDGE', side: 'DEF', age: 30 },
  { name: '크리스 존슨', position: 'DT', side: 'DEF', age: 31 },
  { name: '제일런 램슨', position: 'CB', side: 'DEF', age: 30 },
  { name: '로콴 에드워즈', position: 'LB', side: 'DEF', age: 29 },
  { name: '저스틴 시몬즈', position: 'S', side: 'DEF', age: 31 },
];

function pickUnique<T>(items: T[], usedIndices: Set<number>, rng: RngFn): T {
  const candidates: number[] = [];
  for (let i = 0; i < items.length; i++) {
    if (!usedIndices.has(i)) candidates.push(i);
  }
  const pool = candidates.length > 0 ? candidates : items.map((_, i) => i);
  const pickedIdx = pool[Math.floor(rng() * pool.length)];
  usedIndices.add(pickedIdx);
  return items[pickedIdx];
}

export interface GenerateTurnoverParams {
  seasonYear: number;
  mode: SeasonEraMode;
  userTeamId: string;
  activeTeamIds: string[];
  teamRatings: TeamRatingsMap;
  madePlayoffs: boolean;
  wonSuperBowl: boolean;
  rng?: RngFn;
}

/**
 * Generates the season-end Roster Turnover News Ticker + RPG Briefing + Super Bowl Hangover event.
 */
export function generateOffseasonTurnoverReport(
  params: GenerateTurnoverParams
): OffseasonTurnoverReport {
  const {
    seasonYear,
    mode,
    userTeamId,
    activeTeamIds,
    teamRatings,
    madePlayoffs,
    wonSuperBowl,
    rng = Math.random,
  } = params;

  const nextSeasonYear = seasonYear + 1;
  const userTeam = resolveTeamForYear(userTeamId, seasonYear, mode);
  const currentPair = teamRatings[userTeamId] ?? {
    offenseRating: userTeam.offenseRating,
    defenseRating: userTeam.defenseRating,
  };

  const preDecayOff = currentPair.offenseRating;
  const preDecayDef = currentPair.defenseRating;
  const userOffDecay = computeNaturalOffseasonDecay(preDecayOff, rng);
  const userDefDecay = computeNaturalOffseasonDecay(preDecayDef, rng);
  const postDecayOff = Math.max(USER_MIN_OVR, preDecayOff - userOffDecay);
  const postDecayDef = Math.max(USER_MIN_OVR, preDecayDef - userDefDecay);

  const usedRetire = new Set<number>();
  const usedCap = new Set<number>();
  const userEvents: RosterTurnoverEvent[] = [];

  // Event 1 (User): Veteran Retirement
  const offRetireCandidates = VETERAN_RETIREMENT_POOL.filter((v) => v.side === 'OFF');
  const defRetireCandidates = VETERAN_RETIREMENT_POOL.filter((v) => v.side === 'DEF');
  const preferOffRetire = preDecayOff >= preDecayDef;
  const firstVetPool = preferOffRetire ? offRetireCandidates : defRetireCandidates;
  const vet1 = firstVetPool[Math.floor(rng() * firstVetPool.length)];
  usedRetire.add(VETERAN_RETIREMENT_POOL.indexOf(vet1));

  userEvents.push({
    id: `turn-user-retire-${seasonYear}`,
    scope: 'USER',
    category: 'RETIREMENT',
    teamId: userTeam.id,
    teamAbbr: userTeam.abbr,
    teamName: userTeam.name,
    subjectName: vet1.name,
    roleLabel: `${vet1.position} · ${vet1.age}세`,
    age: vet1.age,
    headline: `베테랑 주전 ${vet1.position} ${vet1.name}, 명예 은퇴 선언`,
    detail: `오랜 기간 ${userTeam.name}의 라커룸을 지킨 ${vet1.age}세 노장 ${vet1.position} ${vet1.name}이(가) 유니폼을 벗고 현역 은퇴를 발표했습니다.`,
    offDelta: vet1.side === 'OFF' ? -Math.min(2, userOffDecay) : 0,
    defDelta: vet1.side === 'DEF' ? -Math.min(2, userDefDecay) : 0,
  });

  // Event 2 (User): Salary Cap Casualty on the complementary side (or elite cap crunch)
  const secondSide: 'OFF' | 'DEF' = vet1.side === 'OFF' ? 'DEF' : 'OFF';
  const capCandidates = CAP_CASUALTY_POOL.filter((v) => v.side === secondSide);
  const capVet = capCandidates[Math.floor(rng() * capCandidates.length)];
  usedCap.add(CAP_CASUALTY_POOL.indexOf(capVet));

  userEvents.push({
    id: `turn-user-cap-${seasonYear}`,
    scope: 'USER',
    category: 'CAP_DEPARTURE',
    teamId: userTeam.id,
    teamAbbr: userTeam.abbr,
    teamName: userTeam.name,
    subjectName: capVet.name,
    roleLabel: `${capVet.position} · ${capVet.age}세`,
    age: capVet.age,
    headline: `샐러리캡 압박으로 주전 ${capVet.position} ${capVet.name} FA 이적`,
    detail:
      preDecayOff >= 90 || preDecayDef >= 90
        ? `최상위권 로스터 유지에 따른 극심한 샐러리캡 압박으로 핵심 ${capVet.position} ${capVet.name}과(와) 재계약에 실패하며 FA 시장으로 떠나보냈습니다.`
        : `샐러리캡 한계와 로스터 세대교체 기조 속에서 주전 ${capVet.position} ${capVet.name}이(가) 타 구단 대형 오퍼를 받아 이적했습니다.`,
    offDelta: capVet.side === 'OFF' ? -Math.min(2, userOffDecay) : 0,
    defDelta: capVet.side === 'DEF' ? -Math.min(2, userDefDecay) : 0,
  });

  // Super Bowl Hangover & Coordinator Poaching Event (if made playoffs or won Super Bowl)
  const otherTeamIds = activeTeamIds.filter((id) => id !== userTeamId);
  let hangoverEvent: SuperBowlHangoverEvent | null = null;

  if ((madePlayoffs || wonSuperBowl) && otherTeamIds.length > 0) {
    const hiringTeamId =
      otherTeamIds[Math.floor(rng() * otherTeamIds.length)];
    const hiringTeam = resolveTeamForYear(hiringTeamId, nextSeasonYear, mode);
    const poachedRole: 'OC' | 'DC' = rng() < 0.5 ? 'OC' : 'DC';
    const poachedName =
      poachedRole === 'OC' ? '알렉스 첸 OC' : '마커스 스틸 DC';
    const reason = wonSuperBowl ? 'SUPER_BOWL_CHAMP' : 'PLAYOFF_CONTENDER';

    hangoverEvent = {
      triggered: true,
      reason,
      poachedCoordinatorRole: poachedRole,
      poachedCoordinatorName: poachedName,
      hiringTeamAbbr: hiringTeam.abbr,
      hiringTeamName: hiringTeam.name,
      headline: wonSuperBowl
        ? `슈퍼볼 행오버! ${hiringTeam.abbr}, 우리 팀 ${poachedName} 신임 감독으로 전격 영입`
        : `코칭스태프 유출! ${hiringTeam.abbr}, 플레이오프 주역 ${poachedName} 감독직 스카우트`,
      dialogue: wonSuperBowl
        ? `감독님, 슈퍼볼 우승의 영광이 채 식기도 전에 ${hiringTeam.name}에서 ${poachedName}에게 정식 감독직을 제안해 결국 떠나게 됐습니다. 기존 전술 보너스(Perks)가 초기화되고 드래프트도 하위 픽 등급으로 재편되니 치열하게 리툴링해야 합니다!`
        : `감독님, 플레이오프 무대에서 보여준 전술이 리그 전체의 주목을 받았습니다. ${hiringTeam.name}이(가) ${poachedName}을(를) 감독으로 스카우트해 가면서 기존 전술 보너스가 리셋되고 드래프트 픽도 후순위로 밀렸습니다.`,
      perksReset: true,
      latePickGradeApplied: true,
    };

    userEvents.push({
      id: `turn-user-poach-${seasonYear}`,
      scope: 'USER',
      category: 'STAFF_POACH',
      teamId: userTeam.id,
      teamAbbr: userTeam.abbr,
      teamName: userTeam.name,
      subjectName: poachedName,
      roleLabel: `${poachedRole} → ${hiringTeam.abbr} HC`,
      headline: hangoverEvent.headline,
      detail: `${poachedName}의 이탈로 전술 특성(Perks)이 초기화되며, 차기 1라운드 드래프트 유망주 풀이 하위 픽 등급으로 조정됩니다.`,
      offDelta: 0,
      defDelta: 0,
    });
  }

  // League-wide headlines (2-3 notable AI retirements/cap departures)
  const leagueEvents: RosterTurnoverEvent[] = [];
  const shuffledOthers = [...otherTeamIds].sort(() => rng() - 0.5).slice(0, 3);
  shuffledOthers.forEach((tid, idx) => {
    const team = resolveTeamForYear(tid, seasonYear, mode);
    if (idx % 2 === 0) {
      const vet = pickUnique(VETERAN_RETIREMENT_POOL, usedRetire, rng);
      leagueEvents.push({
        id: `turn-lg-${seasonYear}-${idx}`,
        scope: 'LEAGUE',
        category: 'RETIREMENT',
        teamId: team.id,
        teamAbbr: team.abbr,
        teamName: team.name,
        subjectName: vet.name,
        roleLabel: `${vet.position} · ${vet.age}세`,
        age: vet.age,
        headline: `[리그 속보] ${team.abbr} 프랜차이즈 스타 ${vet.position} ${vet.name} 은퇴`,
        detail: `${team.name}의 ${vet.age}세 베테랑 ${vet.name}이(가) 은퇴를 선언하며 구단이 리툴링에 돌입했습니다.`,
        offDelta: vet.side === 'OFF' ? -2 : 0,
        defDelta: vet.side === 'DEF' ? -2 : 0,
      });
    } else {
      const cap = pickUnique(CAP_CASUALTY_POOL, usedCap, rng);
      leagueEvents.push({
        id: `turn-lg-${seasonYear}-${idx}`,
        scope: 'LEAGUE',
        category: 'CAP_DEPARTURE',
        teamId: team.id,
        teamAbbr: team.abbr,
        teamName: team.name,
        subjectName: cap.name,
        roleLabel: `${cap.position} · ${cap.age}세`,
        age: cap.age,
        headline: `[샐러리캡] ${team.abbr}, 고액 연봉자 ${cap.position} ${cap.name} 전격 방출`,
        detail: `${team.name}이(가) 샐러리캡 확보를 위해 주전 ${cap.position} ${cap.name}을(를) 방출하며 리그 전력 지형이 요동치고 있습니다.`,
        offDelta: cap.side === 'OFF' ? -2 : 0,
        defDelta: cap.side === 'DEF' ? -2 : 0,
      });
    }
  });

  const isEliteCrunch = preDecayOff >= 90 || preDecayDef >= 90;
  const speaker: CoachRole = hangoverEvent ? 'GM' : isEliteCrunch ? 'GM' : rng() < 0.65 ? 'GM' : 'OC';
  const speakerName =
    speaker === 'GM' ? '리처드 밴스 단장' : speaker === 'OC' ? '알렉스 첸 OC' : '마커스 스틸 DC';
  const speakerTitle =
    speaker === 'GM' ? '단장 / 로스터 결산' : speaker === 'OC' ? '공격 코디네이터' : '수비 코디네이터';

  const dialogue = hangoverEvent
    ? hangoverEvent.dialogue
    : isEliteCrunch
      ? `감독님, ${seasonYear} 시즌이 마무리됐습니다. 90 이상 최정상급 로스터를 유지하다 보니 샐러리캡 압박과 베테랑 은퇴가 겹쳐 공격 -${userOffDecay}, 수비 -${userDefDecay}의 자연 하락이 발생했습니다. 이제 드래프트와 FA로 88~92 우승 전력을 다시 방어해야 합니다!`
      : `감독님, ${seasonYear} 시즌 로스터 결산 보고입니다. 주전 베테랑 은퇴와 FA 이탈로 공격 -${userOffDecay}, 수비 -${userDefDecay}의 에이징 조정이 반영되었습니다. 이번 오프시즌 신인 드래프트와 FA 영입으로 공백을 메워보시죠!`;

  return {
    seasonYear,
    nextSeasonYear,
    speaker,
    speakerName,
    speakerTitle,
    dialogue,
    userEvents,
    leagueEvents,
    userOffDecay,
    userDefDecay,
    preDecayOff,
    preDecayDef,
    postDecayOff,
    postDecayDef,
    hangoverEvent,
  };
}

/**
 * Downgrades 1st-round draft prospect cards when the user holds a late playoff/Super Bowl pick
 * (Super Bowl Hangover penalty: late 1st-round talent grade instead of top-10 blue-chip).
 */
export function applyLatePickDraftDowngrade(
  draftRounds: DraftProspectCard[][],
  wonSuperBowl: boolean
): DraftProspectCard[][] {
  return draftRounds.map((round) =>
    round.map((card) => {
      const nextOff =
        card.offenseDelta > 0 ? Math.max(1, card.offenseDelta - 1) : 0;
      const nextDef =
        card.defenseDelta > 0 ? Math.max(1, card.defenseDelta - 1) : 0;
      return {
        ...card,
        offenseDelta: nextOff,
        defenseDelta: nextDef,
        // Super Bowl champ loses rare bonus perk on late #32 pick; playoff contender keeps normal perks
        perk: wonSuperBowl ? undefined : card.perk,
        archetype: `${card.archetype} · 하위 픽`,
      };
    })
  );
}

/**
 * Mean-Reversion League Rebalancing for all active AI teams:
 * Keeps every AI team realistically distributed inside [75, 93] across 5-10+ seasons
 * with zero upward stat inflation (league mean stays anchored around ~83.5).
 */
export function rebalanceLeagueRatingsWithMeanReversion(
  currentRatings: TeamRatingsMap,
  userTeamId: string,
  rng: RngFn = Math.random,
  activeTeamIds?: string[]
): { nextRatings: TeamRatingsMap; topRisers: OffseasonMoverSummary[] } {
  const nextRatings: TeamRatingsMap = {};
  const movers: OffseasonMoverSummary[] = [];
  const activeSet = activeTeamIds ? new Set(activeTeamIds) : null;

  for (const team of NFL_TEAMS) {
    const prev = currentRatings[team.id] ?? {
      offenseRating: team.offenseRating,
      defenseRating: team.defenseRating,
    };

    if (team.id === userTeamId) {
      nextRatings[team.id] = { ...prev };
      continue;
    }

    if (activeSet && !activeSet.has(team.id)) {
      nextRatings[team.id] = { ...prev };
      continue;
    }

    // Pull 30% toward LEAGUE_MEAN_OVR (83.5) + zero-centered organic volatility (-3.5..+3.5)
    const pullOff = (LEAGUE_MEAN_OVR - prev.offenseRating) * 0.3;
    const pullDef = (LEAGUE_MEAN_OVR - prev.defenseRating) * 0.3;

    const noiseOff = (rng() - 0.5) * 7.0; // [-3.5, +3.5]
    const noiseDef = (rng() - 0.5) * 7.0;

    const nextOff = Math.max(
      LEAGUE_AI_MIN_OVR,
      Math.min(LEAGUE_AI_MAX_OVR, Math.round(prev.offenseRating + pullOff + noiseOff))
    );
    const nextDef = Math.max(
      LEAGUE_AI_MIN_OVR,
      Math.min(LEAGUE_AI_MAX_OVR, Math.round(prev.defenseRating + pullDef + noiseDef))
    );

    nextRatings[team.id] = {
      offenseRating: nextOff,
      defenseRating: nextDef,
    };

    const offDelta = nextOff - prev.offenseRating;
    const defDelta = nextDef - prev.defenseRating;
    movers.push({
      teamId: team.id,
      offDelta,
      defDelta,
      totalDelta: offDelta + defDelta,
    });
  }

  const topRisers = movers
    .sort((a, b) => b.totalDelta - a.totalDelta)
    .slice(0, 4);

  return { nextRatings, topRisers };
}
