import { ALL_CFB_TEAMS, getCfbTeamById } from '../data/cfbTeams';
import type { CfbRecruitCard } from './cfbSeason';
import type { RngFn } from './simulator';

export interface CfbRivalryMeta {
  id: string;
  teamA: string;
  teamB: string;
  name: string;
  nameKo: string;
  trophyName: string;
  trophyNameKo: string;
  badgeText: string;
}

export interface CfbRivalryTrophyRecord {
  rivalryId: string;
  rivalryName: string;
  trophyName: string;
  opponentId: string;
  opponentName: string;
  winsCount: number;
  lastWonYear: number;
  yearsWon: number[];
}

export interface CfbHeismanTrophyRecord {
  seasonYear: number;
  playerName: string;
  position: string;
  teamId: string;
  teamName: string;
  statLine: string;
}

export interface CfbCommitFlipEvent {
  recruit: CfbRecruitCard;
  flippedFromTeamId: string;
  flippedFromSchool: string;
  headline: string;
}

export interface CfbTransferPortalCard {
  id: string;
  name: string;
  position: 'QB' | 'RB' | 'WR' | 'OL' | 'EDGE' | 'LB' | 'CB' | 'S';
  side: 'OFF' | 'DEF' | 'BOTH';
  classYear: 'GR' | 'SR' | 'JR';
  originTeamId: string;
  originSchool: string;
  offenseDelta: number;
  defenseDelta: number;
  impactTag: string;
  scoutNote: string;
  perk?: {
    deepPassBonus?: number;
    sackReduction?: number;
    fgBonus?: number;
    label: string;
  };
}

/**
 * Iconic College Football Rivalry Games & Traditional Trophies.
 * Used for Week 12 Rivalry Week scheduling, in-game Scoreboard rivalry badges,
 * underdog grit boosts, and Trophy Room collection.
 */
export const CFB_RIVALRY_CATALOG: CfbRivalryMeta[] = [
  {
    id: 'iron-bowl',
    teamA: 'AUB',
    teamB: 'ALA',
    name: 'Iron Bowl',
    nameKo: '아이언 볼 (Iron Bowl)',
    trophyName: 'Foy-ODK Trophy',
    trophyNameKo: '포이-ODK 아이언 볼 트로피',
    badgeText: '🏆 IRON BOWL',
  },
  {
    id: 'the-game',
    teamA: 'OSU',
    teamB: 'MICH',
    name: 'The Game',
    nameKo: '더 게임 (The Game)',
    trophyName: 'Gold Pants Trophy',
    trophyNameKo: '골드 팬츠 트로피',
    badgeText: '🏆 THE GAME',
  },
  {
    id: 'holy-war',
    teamA: 'UTAH',
    teamB: 'BYU',
    name: 'Holy War',
    nameKo: '홀리 워 (Holy War)',
    trophyName: 'Beehive Boot',
    trophyNameKo: '비하이브 부츠 트로피',
    badgeText: '🏆 HOLY WAR',
  },
  {
    id: 'red-river',
    teamA: 'TEX',
    teamB: 'OU',
    name: 'Red River Rivalry',
    nameKo: '레드 리버 라이벌리 (Red River)',
    trophyName: 'Golden Hat',
    trophyNameKo: '골든 햇 트로피',
    badgeText: '🏆 RED RIVER RIVALRY',
  },
  {
    id: 'jeweled-shillelagh',
    teamA: 'ND',
    teamB: 'USC',
    name: 'Jeweled Shillelagh',
    nameKo: '노터데임-USC (Jeweled Shillelagh)',
    trophyName: 'Jeweled Shillelagh',
    trophyNameKo: '보석 셸렐라 트로피',
    badgeText: '🏆 JEWELED SHILLELAGH',
  },
  {
    id: 'cocktail-party',
    teamA: 'FLA',
    teamB: 'UGA',
    name: 'Florida–Georgia Rivalry',
    nameKo: '플로리다-조지아 라이벌전',
    trophyName: 'Okefenokee Oar',
    trophyNameKo: '오키페노키 노 트로피',
    badgeText: '🏆 OKEFENOKEE OAR',
  },
  {
    id: 'deep-south',
    teamA: 'AUB',
    teamB: 'UGA',
    name: "Deep South's Oldest Rivalry",
    nameKo: '딥 사우스 전통 라이벌전',
    trophyName: 'Deep South Trophy',
    trophyNameKo: '딥 사우스 트로피',
    badgeText: '🏆 DEEP SOUTH RIVALRY',
  },
  {
    id: 'third-saturday',
    teamA: 'ALA',
    teamB: 'TENN',
    name: 'Third Saturday in October',
    nameKo: '10월 셋째 주 토요일 (Third Saturday)',
    trophyName: 'Victory Cigar Trophy',
    trophyNameKo: '빅토리 시가 트로피',
    badgeText: '🏆 THIRD SATURDAY',
  },
  {
    id: 'lone-star-showdown',
    teamA: 'TEX',
    teamB: 'TAMU',
    name: 'Lone Star Showdown',
    nameKo: '론 스타 쇼다운',
    trophyName: 'Lone Star Trophy',
    trophyNameKo: '론 스타 트로피',
    badgeText: '🏆 LONE STAR SHOWDOWN',
  },
  {
    id: 'egg-bowl',
    teamA: 'MISS',
    teamB: 'LSU',
    name: 'Magnolia Bowl',
    nameKo: '매그놀리아 볼 (Magnolia Bowl)',
    trophyName: 'Magnolia Bowl Trophy',
    trophyNameKo: '매그놀리아 볼 트로피',
    badgeText: '🏆 MAGNOLIA BOWL',
  },
  {
    id: 'cascade-clash',
    teamA: 'ORE',
    teamB: 'WASH',
    name: 'Cascade Clash',
    nameKo: '오리건-워싱턴 캐스케이드 클래시',
    trophyName: 'Cascade Trophy',
    trophyNameKo: '캐스케이드 트로피',
    badgeText: '🏆 CASCADE CLASH',
  },
  {
    id: 'heartland-trophy',
    teamA: 'IOWA',
    teamB: 'WIS',
    name: 'Heartland Trophy',
    nameKo: '하틀랜드 트로피 매치',
    trophyName: 'Heartland Trophy',
    trophyNameKo: '하틀랜드 트로피',
    badgeText: '🏆 HEARTLAND TROPHY',
  },
  {
    id: 'heroes-game',
    teamA: 'IOWA',
    teamB: 'NEB',
    name: 'Heroes Game',
    nameKo: '히어로즈 게임',
    trophyName: 'Heroes Trophy',
    trophyNameKo: '히어로즈 트로피',
    badgeText: '🏆 HEROES GAME',
  },
  {
    id: 'land-grant',
    teamA: 'PSU',
    teamB: 'MSU',
    name: 'Land Grant Trophy',
    nameKo: '랜드 그랜트 트로피 매치',
    trophyName: 'Land Grant Trophy',
    trophyNameKo: '랜드 그랜트 트로피',
    badgeText: '🏆 LAND GRANT TROPHY',
  },
  {
    id: 'old-oaken-bucket',
    teamA: 'IND',
    teamB: 'PSU',
    name: 'Big Ten Clash',
    nameKo: '빅텐 라이벌 쇼다운',
    trophyName: 'Big Ten Rivalry Cup',
    trophyNameKo: '빅텐 라이벌 컵',
    badgeText: '🏆 BIG TEN RIVALRY',
  },
  {
    id: 'farmageddon',
    teamA: 'KSU',
    teamB: 'ISU',
    name: 'Farmageddon',
    nameKo: '파마게돈 (Farmageddon)',
    trophyName: 'Farmageddon Trophy',
    trophyNameKo: '파마게돈 트로피',
    badgeText: '🏆 FARMAGEDDON',
  },
  {
    id: 'sunflower-showdown',
    teamA: 'KSU',
    teamB: 'KU',
    name: 'Sunflower Showdown',
    nameKo: '선플라워 쇼다운',
    trophyName: 'Governor Cup',
    trophyNameKo: '거버너스 컵 트로피',
    badgeText: '🏆 SUNFLOWER SHOWDOWN',
  },
  {
    id: 'seminole-war-canoe',
    teamA: 'FSU',
    teamB: 'MIA',
    name: 'Seminole War Canoe',
    nameKo: '플로리다주립-마이애미 라이벌전',
    trophyName: 'Seminole War Canoe',
    trophyNameKo: '세미놀 워 카누 트로피',
    badgeText: '🏆 WAR CANOE RIVALRY',
  },
  {
    id: 'bowden-bowl',
    teamA: 'CLEM',
    teamB: 'FSU',
    name: 'Bowden Bowl',
    nameKo: '보우덴 볼 (Bowden Bowl)',
    trophyName: 'Bowden Trophy',
    trophyNameKo: '보우덴 트로피',
    badgeText: '🏆 BOWDEN BOWL',
  },
  {
    id: 'textile-bowl',
    teamA: 'CLEM',
    teamB: 'NCST',
    name: 'Textile Bowl',
    nameKo: '텍스타일 볼 (Textile Bowl)',
    trophyName: 'Textile Bowl Trophy',
    trophyNameKo: '텍스타일 볼 트로피',
    badgeText: '🏆 TEXTILE BOWL',
  },
  {
    id: 'army-navy',
    teamA: 'ARMY',
    teamB: 'NAVY',
    name: 'Army–Navy Game',
    nameKo: '아미-네이비 게임',
    trophyName: "Commander-in-Chief's Trophy",
    trophyNameKo: '최고사령관 트로피',
    badgeText: '🏆 ARMY-NAVY GAME',
  },
];

/**
 * Looks up a catalogued rivalry between two CFB teams (order-insensitive).
 */
export function getCfbRivalryMeta(
  teamAId: string,
  teamBId: string
): CfbRivalryMeta | null {
  return (
    CFB_RIVALRY_CATALOG.find(
      (r) =>
        (r.teamA === teamAId && r.teamB === teamBId) ||
        (r.teamA === teamBId && r.teamB === teamAId)
    ) ?? null
  );
}

/**
 * Returns a school's primary conference rival for Week 12 Rivalry Week pinning.
 */
export function getPrimaryWeek12ConferenceRival(teamId: string): string | null {
  const team = getCfbTeamById(teamId);
  // First prefer a catalogued same-schedule-conference rivalry
  const catalogMatch = CFB_RIVALRY_CATALOG.find((r) => {
    const otherId = r.teamA === teamId ? r.teamB : r.teamB === teamId ? r.teamA : null;
    if (!otherId) return false;
    return getCfbTeamById(otherId).scheduleConference === team.scheduleConference;
  });
  if (catalogMatch) {
    return catalogMatch.teamA === teamId ? catalogMatch.teamB : catalogMatch.teamA;
  }
  // Fallback to first rival in same scheduleConference
  for (const rId of team.rivals) {
    if (getCfbTeamById(rId).scheduleConference === team.scheduleConference) {
      return rId;
    }
  }
  return null;
}

/**
 * Checks whether a matchup qualifies for 📺 CAMPUS GAMEDAY (both teams ranked Top 10).
 */
export function isCfbCampusGamedayMatchup(
  homeRank: number | null | undefined,
  awayRank: number | null | undefined
): boolean {
  return (
    homeRank !== null &&
    homeRank !== undefined &&
    homeRank <= 10 &&
    awayRank !== null &&
    awayRank !== undefined &&
    awayRank <= 10
  );
}

const FLIP_PROSPECT_FIRST = [
  'Kaden', 'Tavian', 'Jaxon', 'Dante', 'Deuce', 'Zayden', 'Keon', 'Bryson',
  'Makai', 'TreVeyon', 'Rylan', 'Kamar',
];
const FLIP_PROSPECT_LAST = [
  'Sterling', 'Vance', 'Merriweather', 'Calloway', 'Thornton', 'Booker',
  'Gaines', 'Delgado', 'Sutton', 'Raines', 'McAllister', 'Fields',
];
const FLIP_HOMETOWNS = [
  'Atlanta, GA', 'Dallas, TX', 'Miami, FL', 'Los Angeles, CA',
  'Columbus, OH', 'Birmingham, AL', 'New Orleans, LA', 'Salt Lake City, UT',
];

/**
 * Rolls a low-probability (~16%) 🔥 COMMIT FLIP! event when the user invests recruiting points.
 * Steals a blue-chip 5★ prospect from a rival school at 0 extra recruiting cost!
 */
export function maybeTriggerRecruitingCommitFlip(params: {
  userTeamId: string;
  seasonYear: number;
  alreadyFlippedThisOffseason: boolean;
  forceTrigger?: boolean;
  rng?: RngFn;
}): CfbCommitFlipEvent | null {
  const {
    userTeamId,
    seasonYear,
    alreadyFlippedThisOffseason,
    forceTrigger = false,
    rng = Math.random,
  } = params;

  if (alreadyFlippedThisOffseason) return null;
  if (!forceTrigger && rng() >= 0.16) return null;

  const userTeam = getCfbTeamById(userTeamId);
  // Pick a rival school (or high-prestige powerhouse) to steal the 5★ commit from
  const candidateRivals =
    userTeam.rivals.length > 0
      ? userTeam.rivals
      : ['ALA', 'OSU', 'UGA', 'TEX', 'MICH', 'ND', 'ORE'].filter((id) => id !== userTeamId);
  const rivalId =
    candidateRivals[Math.floor(rng() * candidateRivals.length)] ??
    (userTeamId === 'ALA' ? 'UGA' : 'ALA');
  const rivalTeam = getCfbTeamById(rivalId);

  const isOff = rng() < 0.52;
  const offPos: ('QB' | 'RB' | 'WR' | 'OL')[] = ['QB', 'WR', 'RB', 'OL'];
  const defPos: ('EDGE' | 'LB' | 'CB' | 'S')[] = ['EDGE', 'CB', 'LB', 'S'];
  const pos = isOff
    ? offPos[Math.floor(rng() * offPos.length)]
    : defPos[Math.floor(rng() * defPos.length)];

  const name = `${FLIP_PROSPECT_FIRST[Math.floor(rng() * FLIP_PROSPECT_FIRST.length)]} ${
    FLIP_PROSPECT_LAST[Math.floor(rng() * FLIP_PROSPECT_LAST.length)]
  }`;
  const hometown = FLIP_HOMETOWNS[Math.floor(rng() * FLIP_HOMETOWNS.length)];

  const recruit: CfbRecruitCard = {
    id: `flip-${seasonYear + 1}-${Math.floor(rng() * 9000 + 1000)}`,
    name,
    position: pos,
    side: isOff ? 'OFF' : 'DEF',
    stars: 5,
    hometown,
    cost: 0, // Free bonus flip!
    offenseDelta: isOff ? 3 : 0,
    defenseDelta: isOff ? 0 : 3,
    scoutNote: `🔥 ${rivalTeam.school} 진학 예정이던 5★ 특급 유망주 전격 플립(Flip) 영입!`,
    perk: isOff
      ? { deepPassBonus: 0.03, label: '🔥 플립 5★ (+3% 딥패스)' }
      : { sackReduction: 0.08, label: '🔥 플립 5★ (라인 압박 강화)' },
  };

  return {
    recruit,
    flippedFromTeamId: rivalTeam.id,
    flippedFromSchool: rivalTeam.school,
    headline: `🔥 COMMIT FLIP! ${rivalTeam.school} 진학 예정이던 5★ ${pos} ${name} 선수를 극적으로 가로챘습니다! (추가 포인트 0 PT)`,
  };
}

const PORTAL_FIRST = [
  'Jalen', 'Trey', 'Cam', 'Devon', 'Myles', 'Kobe', 'Darius', 'Jordan',
  'Micah', 'Braxton', 'Xavier', 'Noah',
];
const PORTAL_LAST = [
  'Carter', 'Henderson', 'Mitchell', 'Brooks', 'Sanders', 'Walker',
  'Foster', 'Ramsey', 'Dawson', 'Tate', 'Griffin', 'Vaughn',
];

/**
 * Generates 3 immediate-impact Transfer Portal players (1 Offense, 1 Defense, 1 Two-Way/Trench Veteran)
 * so the user can sign 1 transfer right after High School Recruiting to plug graduation holes.
 */
export function generateTransferPortalCandidates(params: {
  userTeamId: string;
  seasonYear: number;
  rng?: RngFn;
}): CfbTransferPortalCard[] {
  const { userTeamId, seasonYear, rng = Math.random } = params;
  const otherSchools = ALL_CFB_TEAMS.filter((t) => t.id !== userTeamId);
  const usedNames = new Set<string>();
  const usedOrigins = new Set<string>();

  const pickName = () => {
    for (let i = 0; i < 20; i += 1) {
      const n = `${PORTAL_FIRST[Math.floor(rng() * PORTAL_FIRST.length)]} ${
        PORTAL_LAST[Math.floor(rng() * PORTAL_LAST.length)]
      }`;
      if (!usedNames.has(n)) {
        usedNames.add(n);
        return n;
      }
    }
    return 'Devon Brooks';
  };

  const pickOrigin = () => {
    for (let i = 0; i < 20; i += 1) {
      const t = otherSchools[Math.floor(rng() * otherSchools.length)];
      if (!usedOrigins.has(t.id)) {
        usedOrigins.add(t.id);
        return t;
      }
    }
    return otherSchools[0];
  };

  const offOrigin = pickOrigin();
  const defOrigin = pickOrigin();
  const vetOrigin = pickOrigin();

  const offPositions: ('QB' | 'WR' | 'RB')[] = ['QB', 'WR', 'RB'];
  const defPositions: ('EDGE' | 'CB' | 'LB')[] = ['EDGE', 'CB', 'LB'];
  const offPos = offPositions[Math.floor(rng() * offPositions.length)];
  const defPos = defPositions[Math.floor(rng() * defPositions.length)];

  return [
    {
      id: `portal-${seasonYear + 1}-off`,
      name: pickName(),
      position: offPos,
      side: 'OFF',
      classYear: 'GR',
      originTeamId: offOrigin.id,
      originSchool: offOrigin.school,
      offenseDelta: 2,
      defenseDelta: 0,
      impactTag: '즉시 주전 공격 에이스',
      scoutNote: `${offOrigin.school} 주전 출신 대학원 전학생. 졸업한 공격 핵심 공백을 즉시 메웁니다.`,
      perk: { deepPassBonus: 0.02, label: '포털 공격 에이스 (+2% 딥패스)' },
    },
    {
      id: `portal-${seasonYear + 1}-def`,
      name: pickName(),
      position: defPos,
      side: 'DEF',
      classYear: 'SR',
      originTeamId: defOrigin.id,
      originSchool: defOrigin.school,
      offenseDelta: 0,
      defenseDelta: 2,
      impactTag: '즉시 주전 수비 캡틴',
      scoutNote: `${defOrigin.school} 올-컨퍼런스급 수비수. 첫 경기부터 수비 전력을 즉시 끌어올립니다.`,
      perk: { sackReduction: 0.06, label: '포털 수비 리더 (안정성 강화)' },
    },
    {
      id: `portal-${seasonYear + 1}-bal`,
      name: pickName(),
      position: 'OL',
      side: 'BOTH',
      classYear: 'GR',
      originTeamId: vetOrigin.id,
      originSchool: vetOrigin.school,
      offenseDelta: 1,
      defenseDelta: 1,
      impactTag: '공수 밸런스 & 라인 베테랑',
      scoutNote: `${vetOrigin.school} 주장 출신 베테랑 전학생. 공수 양면의 라인 조직력과 필드골 안정감을 동시에 보강합니다.`,
      perk: { fgBonus: 4, label: '포털 베테랑 (FG +4%)' },
    },
  ];
}
