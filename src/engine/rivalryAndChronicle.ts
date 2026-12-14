import { resolveTeamForYear } from '../data/nflHistory';
import { getTeamById } from '../data/nflTeams';
import { formatCoachDisplayTitle } from './coachChronicle';
import type { PostseasonState } from './playoffs';
import { getSuperBowlRoman } from './playoffs';
import type { RngFn } from './simulator';
import type { FranchiseSeasonState, TeamStanding } from './season';
import { ensureNflUserRoster, pickActiveNflUserMvpStar } from './nflRoster';

// ============================================================================
// 1. Nemesis (🔥 숙적), Coaching Tree (🎓 제자 감독), & Former Team (친정팀)
// ============================================================================

export interface NemesisRecord {
  teamId: string;
  seasonYear: number;
  reason: 'PLAYOFF_ELIMINATOR' | 'DIVISION_SWEEP';
  detail: string;
}

export interface CoachingTreeEntry {
  teamId: string;
  coordinatorName: string;
  coordinatorRole: 'OC' | 'DC';
  hiredYear: number;
}

export type MatchupNarrativeKind = 'NEMESIS' | 'COACHING_TREE' | 'FORMER_TEAM';

export interface MatchupNarrative {
  kind: MatchupNarrativeKind;
  opponentTeamId: string;
  badgeText: string;
  speakerRole: 'RIVAL' | 'OC' | 'DC' | 'OWNER';
  speakerName: string;
  speakerTitle: string;
  headline: string;
  dialogue: string;
  rewardMultiplier: number; // 2x Fan Support & Owner Trust on win
}

const OPPOSING_COACH_NAMES = [
  '빅터 크로스',
  '데릭 스톤',
  '카일 벤슨',
  '트레버 홀트',
  '레이먼드 쇼',
  '브래드 켈러',
];

function pickDeterministicName(seed: string, list: string[]): string {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  }
  return list[h % list.length];
}

/**
 * Detects any division rival that swept the user 0-2 in regular-season meetings.
 */
export function detectDivisionSweepNemeses(
  season: FranchiseSeasonState
): NemesisRecord[] {
  const lossesByOpp: Record<string, number> = {};
  const winsByOpp: Record<string, number> = {};

  for (const wk of season.weeks) {
    for (const g of wk.games) {
      if (!g.played || !g.isDivisionGame) continue;
      if (g.homeTeamId !== season.userTeamId && g.awayTeamId !== season.userTeamId) {
        continue;
      }
      const userHome = g.homeTeamId === season.userTeamId;
      const oppId = userHome ? g.awayTeamId : g.homeTeamId;
      const myPts = userHome ? g.homeScore : g.awayScore;
      const oppPts = userHome ? g.awayScore : g.homeScore;
      if (myPts < oppPts) {
        lossesByOpp[oppId] = (lossesByOpp[oppId] ?? 0) + 1;
      } else if (myPts > oppPts) {
        winsByOpp[oppId] = (winsByOpp[oppId] ?? 0) + 1;
      }
    }
  }

  const results: NemesisRecord[] = [];
  for (const [oppId, lossCount] of Object.entries(lossesByOpp)) {
    if (lossCount >= 2 && (winsByOpp[oppId] ?? 0) === 0) {
      const opp = resolveTeamForYear(oppId, season.seasonYear, season.mode);
      results.push({
        teamId: oppId,
        seasonYear: season.seasonYear,
        reason: 'DIVISION_SWEEP',
        detail: `${season.seasonYear} 시즌 디비전 맞대결 2전 전패 굴욕을 안긴 숙적 (${opp.abbr})`,
      });
    }
  }
  return results;
}

/**
 * Merges new nemesis entries into existing list (keeps latest per teamId, max 6).
 */
export function mergeNemesisRecords(
  existing: NemesisRecord[] | undefined,
  additions: NemesisRecord[]
): NemesisRecord[] {
  const byTeam = new Map<string, NemesisRecord>();
  for (const r of existing ?? []) {
    byTeam.set(r.teamId, r);
  }
  for (const r of additions) {
    byTeam.set(r.teamId, r);
  }
  return Array.from(byTeam.values())
    .sort((a, b) => b.seasonYear - a.seasonYear)
    .slice(0, 6);
}

/**
 * Extracts a Coaching Tree disciple team when a coordinator is poached in offseason.
 */
export function extractCoachingTreeFromOffseason(
  season: FranchiseSeasonState
): CoachingTreeEntry | null {
  const hangover = season.offseason?.turnoverReport?.hangoverEvent;
  if (!hangover) return null;
  const isOc = hangover.poachedCoordinatorRole === 'OC';
  const coordinatorName =
    hangover.poachedCoordinatorName || (isOc ? '알렉스 첸' : '마커스 스틸');
  const activeIds = season.activeTeamIds ?? [];
  let matchedTeamId: string | null = null;
  for (const id of activeIds) {
    if (id === season.userTeamId) continue;
    const t = resolveTeamForYear(id, season.seasonYear + 1, season.mode);
    if (
      hangover.hiringTeamAbbr === t.abbr ||
      hangover.hiringTeamName.includes(t.name) ||
      hangover.hiringTeamName.includes(t.nickname) ||
      hangover.hiringTeamName.includes(t.abbr)
    ) {
      matchedTeamId = id;
      break;
    }
  }
  if (!matchedTeamId && activeIds.length > 1) {
    const others = activeIds.filter((id) => id !== season.userTeamId);
    const idx = (season.seasonYear * 7 + (isOc ? 1 : 3)) % others.length;
    matchedTeamId = others[idx];
  }
  if (!matchedTeamId) return null;

  return {
    teamId: matchedTeamId,
    coordinatorName,
    coordinatorRole: hangover.poachedCoordinatorRole,
    hiredYear: season.seasonYear + 1,
  };
}

export function mergeCoachingTree(
  existing: CoachingTreeEntry[] | undefined,
  addition: CoachingTreeEntry | null
): CoachingTreeEntry[] {
  const list = [...(existing ?? [])];
  if (!addition) return list;
  const filtered = list.filter((e) => e.teamId !== addition.teamId);
  return [addition, ...filtered].slice(0, 6);
}

/**
 * Checks whether the upcoming opponent is a 🔥 NEMESIS, 🎓 COACHING TREE disciple,
 * or 🏟️ FORMER TEAM, returning a full 16-bit RPG pre-game dialogue payload.
 */
export function getOpponentMatchupNarrative(
  season: FranchiseSeasonState,
  opponentTeamId: string | null | undefined
): MatchupNarrative | null {
  if (!opponentTeamId || opponentTeamId === season.userTeamId) return null;

  const opp = resolveTeamForYear(opponentTeamId, season.seasonYear, season.mode);
  const userTeam = resolveTeamForYear(season.userTeamId, season.seasonYear, season.mode);
  const coachName = formatCoachDisplayTitle(
    season.career?.coachProfile?.coachName ?? '감독'
  );

  // 1) Highest priority: 🔥 NEMESIS
  const nemesis = (season.nemesisList ?? []).find(
    (n) => n.teamId === opponentTeamId
  );
  if (nemesis) {
    const rivalCoach = pickDeterministicName(
      `${opponentTeamId}-${season.seasonYear}`,
      OPPOSING_COACH_NAMES
    );
    const reasonText =
      nemesis.reason === 'PLAYOFF_ELIMINATOR'
        ? `${nemesis.seasonYear}년 플레이오프에서 당신들을 집으로 돌려보낸 기억이 생생하군.`
        : `${nemesis.seasonYear}년 디비전 맞대결에서 2연승으로 완파했던 게 엊그제 같군.`;

    return {
      kind: 'NEMESIS',
      opponentTeamId,
      badgeText: '🔥 NEMESIS',
      speakerRole: 'RIVAL',
      speakerName: `${rivalCoach} 감독`,
      speakerTitle: `${opp.abbr} HC · 숙적`,
      headline: `🔥 숙적 매치업! ${opp.name}의 도발`,
      dialogue: `"${coachName}, 또 만났군! ${reasonText} 이번에도 ${userTeam.nickname}의 플레이북은 이미 다 간파했어. 각오하는 게 좋을 걸!"`,
      rewardMultiplier: 2,
    };
  }

  // 2) 🎓 Coaching Tree Disciple Team
  const disciple = (season.coachingTree ?? []).find(
    (c) => c.teamId === opponentTeamId
  );
  if (disciple) {
    return {
      kind: 'COACHING_TREE',
      opponentTeamId,
      badgeText: '🎓 제자 감독',
      speakerRole: disciple.coordinatorRole,
      speakerName: `${disciple.coordinatorName} 감독`,
      speakerTitle: `${opp.abbr} HC · 제자 코치`,
      headline: `🎓 사제 대결! 제자 ${disciple.coordinatorName} 감독과의 재회`,
      dialogue: `"감독님, 오랜만입니다! ${disciple.hiredYear}년 ${opp.name} 지휘봉을 잡은 뒤에도 스승님 밑에서 배운 전술 철학을 잊지 않았습니다. 오늘은 청출어람이 무엇인지 필드에서 증명해 보이겠습니다!"`,
      rewardMultiplier: 2,
    };
  }

  // 3) 🏟️ Former Team (from Coaching Carousel teamStints)
  const stints = season.career?.coachProfile?.teamStints ?? [];
  const formerStint = stints.find(
    (s) => s.teamId === opponentTeamId && s.teamId !== season.userTeamId
  );
  if (formerStint) {
    return {
      kind: 'FORMER_TEAM',
      opponentTeamId,
      badgeText: '🏟️ 친정팀 매치',
      speakerRole: 'OWNER',
      speakerName: `${opp.abbr} 구단주`,
      speakerTitle: `친정팀 · ${formerStint.fromYear}–${formerStint.toYear}`,
      headline: `🏟️ 친정팀 상봉! ${opp.name} 원정/홈 리턴 매치`,
      dialogue: `"${coachName}, 우리 ${opp.name}에서 함께한 세월(${formerStint.wins}승 ${formerStint.losses}패)은 잊지 않았네. 하지만 오늘만큼은 적장으로 만난 승부일 뿐. 홈 팬들에게 우리 구단의 자존심을 보여줄 차례야!"`,
      rewardMultiplier: 2,
    };
  }

  return null;
}

// ============================================================================
// 2. Annual Awards Ceremony: Coach of the Year (COY) & League MVP
// ============================================================================

export interface CoachOfTheYearAward {
  seasonYear: number;
  coachName: string;
  isUser: boolean;
  teamId: string;
  teamAbbr: string;
  teamName: string;
  record: string;
  reason: string;
}

export interface LeagueMvpAward {
  seasonYear: number;
  playerName: string;
  position: 'QB' | 'RB' | 'WR';
  teamId: string;
  teamAbbr: string;
  teamName: string;
  statLine: string;
}

export interface SeasonAwards {
  seasonYear: number;
  coy: CoachOfTheYearAward;
  leagueMvp: LeagueMvpAward;
}

const AI_COACH_ROSTER = [
  '앤디 리드',
  '션 맥베이',
  '카일 섀너핸',
  '댄 캠벨',
  '존 하보',
  '마이크 톰린',
  '맷 라플뢰르',
  '닉 시리아니',
  '디미코 라이언스',
  '케빈 오코넬',
  '션 맥더멋',
  '짐 하보',
];

const MODERN_MVP_CANDIDATES: Record<string, { name: string; pos: 'QB' | 'RB' | 'WR' }> = {
  KC: { name: 'Patrick Mahomes', pos: 'QB' },
  BUF: { name: 'Josh Allen', pos: 'QB' },
  BAL: { name: 'Lamar Jackson', pos: 'QB' },
  CIN: { name: 'Joe Burrow', pos: 'QB' },
  PHI: { name: 'Saquon Barkley', pos: 'RB' },
  DET: { name: 'Jared Goff', pos: 'QB' },
  SF: { name: 'Christian McCaffrey', pos: 'RB' },
  MIN: { name: 'Justin Jefferson', pos: 'WR' },
  GB: { name: 'Jordan Love', pos: 'QB' },
  HOU: { name: 'C.J. Stroud', pos: 'QB' },
  WAS: { name: 'Jayden Daniels', pos: 'QB' },
  DAL: { name: 'CeeDee Lamb', pos: 'WR' },
  MIA: { name: 'Tyreek Hill', pos: 'WR' },
  LAC: { name: 'Justin Herbert', pos: 'QB' },
  LAR: { name: 'Matthew Stafford', pos: 'QB' },
  ATL: { name: 'Bijan Robinson', pos: 'RB' },
};

/**
 * Evaluates regular-season standings & upset overperformance to crown
 * Coach of the Year (COY) and League MVP right before the Super Bowl celebration.
 */
export function computeSeasonAwards(params: {
  season: FranchiseSeasonState;
  standings: Record<string, TeamStanding>;
  rng?: RngFn;
}): SeasonAwards {
  const { season, standings, rng = Math.random } = params;
  const rows = Object.values(standings);
  const gamesPerTeam = Math.max(1, season.gamesPerTeam ?? 17);

  // Score each team for Coach of the Year: wins + pointDiff + upset overperformance vs base OVR
  let bestCoyRow: TeamStanding = rows[0];
  let bestCoyScore = -9999;

  for (const row of rows) {
    const rating = season.teamRatings?.[row.team.id];
    const avgOvr = rating
      ? (rating.offenseRating + rating.defenseRating) / 2
      : (row.team.offenseRating + row.team.defenseRating) / 2;
    const expectedWinPct = Math.max(0.2, Math.min(0.82, 0.5 + (avgOvr - 84) * 0.03));
    const overperformance = row.winPct - expectedWinPct;

    // Slight tie-break love for user when legitimately in top contention
    const userBonus =
      row.team.id === season.userTeamId && row.winPct >= 0.65 ? 0.04 : 0;
    const score =
      row.winPct * 1.15 +
      overperformance * 0.75 +
      (row.pointDiff / (gamesPerTeam * 40)) * 0.25 +
      userBonus;

    if (score > bestCoyScore) {
      bestCoyScore = score;
      bestCoyRow = row;
    }
  }

  const coyIsUser = bestCoyRow.team.id === season.userTeamId;
  const coyTeam = resolveTeamForYear(bestCoyRow.team.id, season.seasonYear, season.mode);
  const coyRecord = `${bestCoyRow.wins}-${bestCoyRow.losses}${
    bestCoyRow.ties > 0 ? `-${bestCoyRow.ties}` : ''
  }`;
  const coyCoachName = coyIsUser
    ? formatCoachDisplayTitle(season.career?.coachProfile?.coachName ?? '감독')
    : `${pickDeterministicName(`${coyTeam.id}-${season.seasonYear}`, AI_COACH_ROSTER)} 감독`;

  const coyReason =
    bestCoyRow.losses === 0
      ? '역사적인 무패 정규시즌 지휘'
      : bestCoyRow.winPct >= 0.78
        ? '리그 최정상급 정규시즌 압도적 성적'
        : '예상을 뒤엎은 언더독 돌풍과 탁월한 전술 운용';

  // League MVP: top offensive powerhouse among top-4 win% teams
  const topContenders = [...rows]
    .sort((a, b) => b.winPct - a.winPct || b.pointsFor - a.pointsFor)
    .slice(0, 4);
  const mvpRow =
    [...topContenders].sort((a, b) => b.pointsFor - a.pointsFor)[0] ?? bestCoyRow;
  const mvpTeam = resolveTeamForYear(mvpRow.team.id, season.seasonYear, season.mode);

  const liveUserStar =
    mvpRow.team.id === season.userTeamId
      ? pickActiveNflUserMvpStar(ensureNflUserRoster(season).active)
      : null;
  const userKeyQb =
    mvpRow.team.id === season.userTeamId
      ? season.keyPlayers?.find((p) => p.slot === 'QB')
      : null;
  const knownModern =
    season.mode === 'modern' ? MODERN_MVP_CANDIDATES[mvpRow.team.id] : null;
  const mvpName =
    liveUserStar?.name ??
    userKeyQb?.name ??
    knownModern?.name ??
    `${mvpTeam.nickname} 에이스 QB`;
  const mvpPos: 'QB' | 'RB' | 'WR' = liveUserStar
    ? liveUserStar.position
    : userKeyQb
      ? 'QB'
      : knownModern?.pos ?? 'QB';

  const scale = gamesPerTeam / 17;
  let statLine: string;
  if (mvpPos === 'RB') {
    const yds = Math.round((1520 + rng() * 380) * scale);
    const tds = Math.max(10, Math.round((15 + rng() * 6) * scale));
    statLine = `${yds.toLocaleString()} RUSH YDS · ${tds} TD`;
  } else if (mvpPos === 'WR') {
    const yds = Math.round((1560 + rng() * 340) * scale);
    const tds = Math.max(10, Math.round((13 + rng() * 5) * scale));
    statLine = `${yds.toLocaleString()} REC YDS · ${tds} TD`;
  } else {
    const yds = Math.round((4380 + rng() * 620) * scale);
    const tds = Math.max(24, Math.round((34 + rng() * 11) * scale));
    const ints = Math.max(4, Math.round(7 + rng() * 4));
    statLine = `${yds.toLocaleString()} PASS YDS · ${tds} TD · ${ints} INT`;
  }

  return {
    seasonYear: season.seasonYear,
    coy: {
      seasonYear: season.seasonYear,
      coachName: coyCoachName,
      isUser: coyIsUser,
      teamId: coyTeam.id,
      teamAbbr: coyTeam.abbr,
      teamName: coyTeam.name,
      record: coyRecord,
      reason: coyReason,
    },
    leagueMvp: {
      seasonYear: season.seasonYear,
      playerName: mvpName,
      position: mvpPos,
      teamId: mvpTeam.id,
      teamAbbr: mvpTeam.abbr,
      teamName: mvpTeam.name,
      statLine,
    },
  };
}

// ============================================================================
// 3. League Chronicle (📜 리그 연대기) & Shared Archive (Zero-touch careerStorage)
// ============================================================================

export interface LeagueChronicleEntry {
  id: string;
  seasonYear: number;
  mode: 'modern' | 'historical';
  superBowlRoman: string;
  championTeamId: string;
  championName: string;
  championAbbr: string;
  runnerUpTeamId: string;
  runnerUpAbbr: string;
  superBowlScore: string;
  coyCoachName: string;
  coyTeamAbbr: string;
  coyIsUser: boolean;
  leagueMvpName: string;
  leagueMvpTeamAbbr: string;
  userTeamId: string;
  userTeamAbbr: string;
  userRecord: string;
  userFinish: string;
  highlights: string[];
}

export const LEAGUE_CHRONICLE_STORAGE_KEY = 'nfl_hc_sim_league_chronicle_v1';

export function buildLeagueChronicleEntry(params: {
  season: FranchiseSeasonState;
  postseason: PostseasonState;
  standings: Record<string, TeamStanding>;
  awards: SeasonAwards;
}): LeagueChronicleEntry {
  const { season, postseason, standings, awards } = params;
  const champId = postseason.championTeamId ?? season.userTeamId;
  const runnerId = postseason.runnerUpTeamId ?? '';
  const champ = resolveTeamForYear(champId, season.seasonYear, season.mode);
  const runner = runnerId
    ? resolveTeamForYear(runnerId, season.seasonYear, season.mode)
    : null;
  const userTeam = resolveTeamForYear(
    season.userTeamId,
    season.seasonYear,
    season.mode
  );
  const userStanding = standings[season.userTeamId];
  const sbBox = postseason.superBowlBoxScore;

  let sbScoreText = '24-17';
  if (sbBox) {
    const champHome = sbBox.homeTeam.id === champId;
    const w = champHome ? sbBox.homeScore : sbBox.awayScore;
    const l = champHome ? sbBox.awayScore : sbBox.homeScore;
    sbScoreText = `${w}-${l}${sbBox.wentToOvertime ? ' (OT)' : ''}`;
  }

  const userRecord = userStanding
    ? `${userStanding.wins}-${userStanding.losses}${
        userStanding.ties > 0 ? `-${userStanding.ties}` : ''
      }`
    : '0-0';

  const madePlayoffs =
    postseason.seeds.AFC.some((s) => s.standing.team.id === season.userTeamId) ||
    postseason.seeds.NFC.some((s) => s.standing.team.id === season.userTeamId);
  const userWonSb = champId === season.userTeamId;
  const userRunnerUp = runnerId === season.userTeamId;
  const userFinish = userWonSb
    ? '슈퍼볼 우승 🏆'
    : userRunnerUp
      ? '슈퍼볼 준우승'
      : madePlayoffs
        ? '플레이오프 진출'
        : '정규시즌 마감';

  const highlights: string[] = [];

  if (userStanding && userStanding.losses === 0 && userStanding.wins >= 10) {
    highlights.push(
      userWonSb ? '🔥 퍼펙트 무패 슈퍼볼 우승' : '🔥 정규시즌 무패 달성'
    );
  } else if (userStanding && userStanding.losses <= 2 && userStanding.wins >= 12) {
    highlights.push('⚡ 무패급 리그 지배 시즌');
  }

  if (userWonSb) {
    const userSeed =
      postseason.seeds.AFC.find((s) => s.standing.team.id === season.userTeamId)
        ?.seed ??
      postseason.seeds.NFC.find((s) => s.standing.team.id === season.userTeamId)
        ?.seed ??
      1;
    if (userSeed >= 5) {
      highlights.push(`🌟 와일드카드 #${userSeed} 언더독 우승 기적`);
    }
    if (sbBox && Math.abs(sbBox.homeScore - sbBox.awayScore) <= 4) {
      highlights.push('🎯 1포제션 대역전/클러치 슈퍼볼 제패');
    }
    if (sbBox?.wentToOvertime) {
      highlights.push('⏱️ 슈퍼볼 연장전 혈투 끝 우승');
    }
  }

  if (awards.coy.isUser) {
    highlights.push('🏅 올해의 감독상(COY) 수상');
  }

  if (highlights.length === 0) {
    highlights.push(
      userWonSb
        ? `🏆 ${champ.abbr} 슈퍼볼 ${getSuperBowlRoman(season.seasonYear)} 제패`
        : `${champ.abbr} 슈퍼볼 ${getSuperBowlRoman(season.seasonYear)} 우승`
    );
  }

  return {
    id: `chron-${season.mode}-${season.seasonYear}-${champId}`,
    seasonYear: season.seasonYear,
    mode: season.mode,
    superBowlRoman: getSuperBowlRoman(season.seasonYear),
    championTeamId: champId,
    championName: champ.name,
    championAbbr: champ.abbr,
    runnerUpTeamId: runnerId,
    runnerUpAbbr: runner?.abbr ?? 'OPP',
    superBowlScore: sbScoreText,
    coyCoachName: awards.coy.coachName,
    coyTeamAbbr: awards.coy.teamAbbr,
    coyIsUser: awards.coy.isUser,
    leagueMvpName: awards.leagueMvp.playerName,
    leagueMvpTeamAbbr: awards.leagueMvp.teamAbbr,
    userTeamId: season.userTeamId,
    userTeamAbbr: userTeam.abbr,
    userRecord,
    userFinish,
    highlights,
  };
}

export function loadSharedChronicleArchive(): LeagueChronicleEntry[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(LEAGUE_CHRONICLE_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as LeagueChronicleEntry[]) : [];
  } catch {
    return [];
  }
}

export function appendChronicleEntryToSharedArchive(
  entry: LeagueChronicleEntry
): LeagueChronicleEntry[] {
  const current = loadSharedChronicleArchive();
  const deduped = current.filter((c) => c.id !== entry.id);
  const next = [entry, ...deduped]
    .sort((a, b) => b.seasonYear - a.seasonYear)
    .slice(0, 80);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        LEAGUE_CHRONICLE_STORAGE_KEY,
        JSON.stringify(next)
      );
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
  return next;
}

export function mergeChronicleEntries(
  careerEntries?: LeagueChronicleEntry[],
  sharedEntries?: LeagueChronicleEntry[]
): LeagueChronicleEntry[] {
  const byId = new Map<string, LeagueChronicleEntry>();
  for (const e of sharedEntries ?? []) byId.set(e.id, e);
  for (const e of careerEntries ?? []) byId.set(e.id, e);
  return Array.from(byId.values()).sort((a, b) => b.seasonYear - a.seasonYear);
}
