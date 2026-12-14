import {
  ALL_CFB_TEAMS,
  CFB_CONFERENCE_META,
  CFB_PLAYABLE_CONFERENCES,
  cfbTeamToMatchTeam,
  getCfbTeamById,
  type CfbConference,
  type CfbPlayableConference,
  type CfbTeam,
} from '../data/cfbTeams';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  type WeeklyCoachingBuff,
  type WeeklyRpgChoice,
} from './coachChronicle';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_PROFILES,
  type GameDifficulty,
} from './difficultyAndRecognition';
import {
  INITIAL_FAN_SUPPORT,
  INITIAL_OWNER_TRUST,
  clampGauge,
} from './fanOwnerSystem';
import { createEmptyPerks, mergePerks, type TeamRatingsMap } from './franchiseMeta';
import type { BoxScoreSnapshot, FranchiseTeamPerks, TeamMatchStats } from './types';
import type { RngFn } from './simulator';
import { computeQuickSimTierGapEdge } from './tierGapBonus';
import {
  generateTransferPortalCandidates,
  getCfbRivalryMeta,
  type CfbHeismanTrophyRecord,
  type CfbRivalryTrophyRecord,
  type CfbTransferPortalCard,
} from './cfbExtras';
import {
  createInitialCoordinatorState,
  evaluateCoordinatorSeasonPerformance,
  getEffectiveCoachRole,
  isCoordinatorRole,
  type CoachCareerRole,
  type CoordinatorCareerState,
  type CoordinatorGameplanId,
  type CoordinatorStaffChoice,
} from './coordinatorMode';

export const CFB_START_YEAR = 2026;
export const CFB_REGULAR_WEEKS = 12;

export interface CfbScheduledGame {
  id: string;
  week: number; // 1..12
  homeTeamId: string;
  awayTeamId: string;
  isConferenceGame: boolean;
  isRivalryGame: boolean;
  rivalryName?: string;
  rivalryTrophy?: string;
  played: boolean;
  homeScore: number;
  awayScore: number;
  homeRankAtKickoff: number | null;
  awayRankAtKickoff: number | null;
  isFieldStorming?: boolean;
  isStylePointsWin?: boolean;
  boxScore: BoxScoreSnapshot | null;
}

export interface CfbWeekSchedule {
  week: number;
  games: CfbScheduledGame[];
}

export interface CfbTeamStanding {
  team: CfbTeam;
  wins: number;
  losses: number;
  confWins: number;
  confLosses: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  qualityWinsTop25: number;
  qualityWinsTop10: number;
  stylePointWins: number;
  sosScore: number;
  apRank: number | null;
  streak: string;
}

export interface ApPollEntry {
  rank: number; // 1..25
  prevRank: number | null;
  delta: number | null; // positive = moved up, null = NEW
  teamId: string;
  wins: number;
  losses: number;
  pollScore: number;
}

export interface FieldStormingEvent {
  id: string;
  seasonYear: number;
  weekLabel: string;
  underdogTeamId: string;
  underdogName: string;
  underdogAbbr: string;
  upsetVictimTeamId: string;
  upsetVictimName: string;
  upsetVictimRank: number;
  underdogScore: number;
  victimScore: number;
  isUserUnderdog: boolean;
  fanSupportDelta: number;
  ownerTrustDelta: number;
  headline: string;
}

export type CfbPostseasonRound =
  | 'CONF_CHAMP'
  | 'CFP_R1'
  | 'CFP_QF'
  | 'CFP_SF'
  | 'CFP_FINAL'
  | 'COMPLETE';

export interface CfbPostseasonMatchup {
  id: string;
  round: Exclude<CfbPostseasonRound, 'COMPLETE'> | 'BOWL';
  gameName: string; // e.g. "SEC Championship", "Rose Bowl (CFP 8강)", "Gator Bowl"
  siteLabel: string;
  conference?: CfbPlayableConference;
  homeTeamId: string;
  awayTeamId: string;
  homeSeed: number | null; // 1..12 for CFP games
  awaySeed: number | null;
  homeRank: number | null;
  awayRank: number | null;
  neutralSite: boolean;
  played: boolean;
  homeScore: number;
  awayScore: number;
  winnerTeamId: string | null;
  winnerSeed: number | null;
  boxScore: BoxScoreSnapshot | null;
}

export interface CfbSeedEntry {
  seed: number; // 1..12
  teamId: string;
  apRank: number | null;
  isConfChamp: boolean;
  isG5Bid: boolean;
  hasBye: boolean;
  recordLabel: string;
}

export interface CfbPostseasonState {
  currentRound: CfbPostseasonRound;
  confChampGames: CfbPostseasonMatchup[];
  conferenceChampions: Partial<Record<CfbPlayableConference, string>>;
  cfpSeeds: CfbSeedEntry[];
  cfpMatchups: CfbPostseasonMatchup[];
  bowlGames: CfbPostseasonMatchup[];
  nationalChampionId: string | null;
  runnerUpId: string | null;
  heismanWinner: {
    playerName: string;
    position: string;
    teamId: string;
    teamName: string;
    statLine: string;
  } | null;
}

export interface CfbRecruitCard {
  id: string;
  name: string;
  position: 'QB' | 'RB' | 'WR' | 'OL' | 'EDGE' | 'LB' | 'CB' | 'S';
  side: 'OFF' | 'DEF';
  stars: 5 | 4 | 3;
  hometown: string;
  cost: number;
  offenseDelta: number;
  defenseDelta: number;
  scoutNote: string;
  perk?: {
    deepPassBonus?: number;
    sackReduction?: number;
    fgBonus?: number;
    label: string;
  };
}

export interface CfbOffseasonState {
  completedYear: number;
  graduatingSeniors: { name: string; position: string; note: string }[];
  graduationOffLoss: number;
  graduationDefLoss: number;
  postGradOffense: number;
  postGradDefense: number;
  recruitingPoints: number;
  pointsBreakdown: { label: string; points: number }[];
  recruits: CfbRecruitCard[];
  transferPortalCandidates?: CfbTransferPortalCard[];
  summaryHeadline: string;
}

export interface CfbSeasonHistoryRow {
  seasonYear: number;
  teamId: string;
  teamAbbr: string;
  teamName: string;
  wins: number;
  losses: number;
  finalApRank: number | null;
  confChampion: boolean;
  cfpSeed: number | null;
  bowlName: string | null;
  bowlWon: boolean;
  nationalChampion: boolean;
  fieldStormingCount: number;
}

export interface NflCareerSummary {
  lastTeamId: string;
  lastTeamName: string;
  lastTeamAbbr: string;
  primaryColor: string;
  secondaryColor: string;
  seasonsCoached: number;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  playoffAppearances: number;
  superBowlWins: number;
  lastSeasonYear: number;
}

export interface CfbCoachCareer {
  coachName: string;
  startAge: number;
  currentAge: number;
  careerYear: number;
  totalWins: number;
  totalLosses: number;
  confChampionships: number;
  cfpAppearances: number;
  bowlWins: number;
  nationalChampionships: number;
  fieldStormings: number;
  seasonHistory: CfbSeasonHistoryRow[];
  rivalryTrophies?: CfbRivalryTrophyRecord[];
  heismanTrophies?: CfbHeismanTrophyRecord[];
  nflCareerSummary?: NflCareerSummary;
}

export type CfbClassYear = 'FR' | 'SO' | 'JR' | 'SR';
export type CfbPlayerOrigin = 'INITIAL' | 'RECRUIT' | 'FLIP' | 'TRANSFER_PORTAL';

export interface CfbRosterPlayer {
  id: string;
  name: string;
  position: string;
  side: 'OFF' | 'DEF' | 'BOTH';
  number: string;
  classYear: CfbClassYear;
  stars: 5 | 4 | 3;
  origin: CfbPlayerOrigin;
  signedYear: number;
  hometown?: string;
  previousSchool?: string;
  offenseDelta?: number;
  defenseDelta?: number;
  note: string;
  heismanYear?: number;
  graduatedYear?: number;
}

export interface CfbDynastyState {
  mode: 'cfb';
  seasonYear: number;
  userTeamId: string;
  currentWeek: number; // 1..12, or 13 when regular season finished
  totalWeeks: number; // 12
  weeks: CfbWeekSchedule[];
  teamRatings: TeamRatingsMap;
  userPerks: FranchiseTeamPerks;
  apPoll: ApPollEntry[];
  apRanks: Record<string, number>; // teamId -> 1..25
  postseason: CfbPostseasonState | null;
  offseason: CfbOffseasonState | null;
  fanSupport: number;
  ownerTrust: number;
  difficulty: GameDifficulty;
  career: CfbCoachCareer;
  fieldStormingEvents: FieldStormingEvent[];
  pendingFieldStorming: FieldStormingEvent | null;
  prologueDismissed?: boolean;
  weeklyBuff?: WeeklyCoachingBuff | null;
  weeklyChoiceResolvedWeek?: number | null;
  userRoster?: CfbRosterPlayer[];
  graduatedAlumni?: CfbRosterPlayer[];
  coordinator?: CoordinatorCareerState;
}

const BOWL_GAME_CATALOG: { name: string; site: string }[] = [
  { name: 'Citrus Bowl', site: 'Camping World Stadium (Orlando)' },
  { name: 'Alamo Bowl', site: 'Alamodome (San Antonio)' },
  { name: 'Gator Bowl', site: 'EverBank Stadium (Jacksonville)' },
  { name: 'ReliaQuest Bowl', site: 'Raymond James Stadium (Tampa)' },
  { name: 'Holiday Bowl', site: 'Snapdragon Stadium (San Diego)' },
  { name: 'Pop-Tarts Bowl', site: 'Camping World Stadium (Orlando)' },
  { name: 'Texas Bowl', site: 'NRG Stadium (Houston)' },
  { name: 'Las Vegas Bowl', site: 'Allegiant Stadium (Las Vegas)' },
  { name: 'Sun Bowl', site: 'Sun Bowl Stadium (El Paso)' },
  { name: 'Liberty Bowl', site: 'Simmons Bank Liberty Stadium (Memphis)' },
  { name: "Duke's Mayo Bowl", site: 'Bank of America Stadium (Charlotte)' },
  { name: 'Music City Bowl', site: 'Nissan Stadium (Nashville)' },
  { name: 'Guaranteed Rate Bowl', site: 'Chase Field (Phoenix)' },
  { name: 'Independence Bowl', site: 'Independence Stadium (Shreveport)' },
];

const RECRUIT_FIRST_NAMES = [
  'Jayden', 'Malik', 'Caleb', 'Trey', 'Cam', 'Kyler', 'Darius', 'Devon',
  'Marcus', 'Braylon', 'Jalen', 'Tyson', 'Aiden', 'Landon', 'Xavier', 'Micah',
  'Bryce', 'Kobe', 'Jordan', 'Elijah', 'Mason', 'Carter', 'Nolan', 'Isaiah',
];

const RECRUIT_LAST_NAMES = [
  'Vance', 'Hawkins', 'Mercer', 'Sterling', 'Booker', 'Calhoun', 'Gaines', 'Thornton',
  'Maddox', 'Kincaid', 'Halloway', 'Brooks', 'Fletcher', 'Dawson', 'Tate', 'Pruitt',
  'Calloway', 'Sutton', 'Langford', 'Whitaker', 'Raines', 'Harmon', 'Benson', 'Cole',
];

const RECRUIT_HOMETOWNS = [
  'Dallas, TX', 'Atlanta, GA', 'Miami, FL', 'Los Angeles, CA', 'Columbus, OH',
  'Charlotte, NC', 'Birmingham, AL', 'New Orleans, LA', 'Phoenix, AZ', 'Salt Lake City, UT',
  'Detroit, MI', 'Nashville, TN', 'Houston, TX', 'Tampa, FL', 'Chicago, IL', 'Seattle, WA',
];

function shuffle<T>(items: T[], rng: RngFn): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const CLASS_YEAR_ORDER: CfbClassYear[] = ['FR', 'SO', 'JR', 'SR'];

function advanceClassYear(
  cls: CfbClassYear,
  steps = 1
): CfbClassYear | 'GRADUATED' {
  const idx = CLASS_YEAR_ORDER.indexOf(cls);
  const next = idx + steps;
  if (next >= CLASS_YEAR_ORDER.length) return 'GRADUATED';
  return CLASS_YEAR_ORDER[Math.max(0, next)];
}

function inferPositionSide(position: string): 'OFF' | 'DEF' | 'BOTH' {
  const upper = position.toUpperCase();
  if (['QB', 'RB', 'WR', 'TE', 'OL', 'OT', 'OG', 'C'].includes(upper)) {
    return 'OFF';
  }
  return 'DEF';
}

function deterministicHash(input: string): number {
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function pickJerseyNumber(position: string, seed: string): string {
  const h = deterministicHash(seed);
  const upper = position.toUpperCase();
  if (upper === 'QB') return String((h % 16) + 1);
  if (upper === 'WR') return String((h % 19) + 1);
  if (upper === 'RB') return String((h % 28) + 1);
  if (upper === 'OL' || upper === 'OT' || upper === 'OG' || upper === 'C') {
    return String(50 + (h % 29));
  }
  if (upper === 'EDGE' || upper === 'DL' || upper === 'DT') {
    return String(h % 2 === 0 ? (h % 15) + 1 : 90 + (h % 10));
  }
  if (upper === 'LB') return String((h % 45) + 1);
  return String((h % 29) + 1);
}

function generateNextGenPlayerName(seed: string): string {
  const h1 = deterministicHash(`${seed}-first`);
  const h2 = deterministicHash(`${seed}-last`);
  return `${RECRUIT_FIRST_NAMES[h1 % RECRUIT_FIRST_NAMES.length]} ${
    RECRUIT_LAST_NAMES[h2 % RECRUIT_LAST_NAMES.length]
  }`;
}

/**
 * Builds a school's active roster & graduated alumni snapshot for a given seasonYear.
 * Properly ages 2026 star players so seniors from past years never linger on active rosters.
 */
export function buildInitialCfbUserRoster(
  teamId: string,
  seasonYear = CFB_START_YEAR
): { active: CfbRosterPlayer[]; alumni: CfbRosterPlayer[] } {
  const team = getCfbTeamById(teamId);
  const yearsElapsed = Math.max(0, seasonYear - CFB_START_YEAR);
  const active: CfbRosterPlayer[] = [];
  const alumni: CfbRosterPlayer[] = [];

  for (let i = 0; i < team.starPlayers2026.length; i++) {
    const star = team.starPlayers2026[i];
    const aged = advanceClassYear(star.classYear, yearsElapsed);
    const baseStars: 5 | 4 | 3 = team.prestige >= 4 ? 5 : 4;
    const side = inferPositionSide(star.position);
    if (aged === 'GRADUATED') {
      const gradOffset = 3 - CLASS_YEAR_ORDER.indexOf(star.classYear);
      alumni.push({
        id: `init-${team.id}-${i}-${star.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: star.name,
        position: star.position,
        side,
        number: String(star.jersey),
        classYear: 'SR',
        stars: baseStars,
        origin: 'INITIAL',
        signedYear: CFB_START_YEAR,
        note: star.note,
        graduatedYear: CFB_START_YEAR + gradOffset,
      });
    } else {
      active.push({
        id: `init-${team.id}-${i}-${star.name.toLowerCase().replace(/\s+/g, '-')}`,
        name: star.name,
        position: star.position,
        side,
        number: String(star.jersey),
        classYear: aged,
        stars: baseStars,
        origin: 'INITIAL',
        signedYear: CFB_START_YEAR,
        note: star.note,
      });
    }
  }

  // Ensure multi-year legacy saves always have eligible active core stars after 2026 players graduate
  const fallbackTemplates: {
    pos: 'QB' | 'WR' | 'EDGE';
    side: 'OFF' | 'DEF';
    cls: CfbClassYear;
    note: string;
  }[] = [
    { pos: 'QB', side: 'OFF', cls: 'JR', note: '차세대 주전 쿼터백 · 포켓 장악력 우수' },
    { pos: 'WR', side: 'OFF', cls: 'SO', note: '폭발적인 스피드의 차세대 에이스 리시버' },
    { pos: 'EDGE', side: 'DEF', cls: 'FR', note: '특급 패스러셔 유망주 · 수비 라인의 핵심' },
  ];

  for (let i = 0; i < fallbackTemplates.length && active.length < 3; i++) {
    const tpl = fallbackTemplates[i];
    const seed = `${team.id}-${seasonYear}-legacy-${tpl.pos}`;
    const name = generateNextGenPlayerName(seed);
    active.push({
      id: `gen-${team.id}-${seasonYear}-${i}`,
      name,
      position: tpl.pos,
      side: tpl.side,
      number: pickJerseyNumber(tpl.pos, seed),
      classYear: tpl.cls,
      stars: team.prestige >= 4 ? 5 : 4,
      origin: 'RECRUIT',
      signedYear: Math.max(CFB_START_YEAR, seasonYear - CLASS_YEAR_ORDER.indexOf(tpl.cls)),
      note: tpl.note,
    });
  }

  return { active, alumni };
}

/**
 * Returns the live active roster and graduated alumni list for a CFB dynasty save,
 * automatically migrating older saved games that predated roster tracking.
 */
export function ensureCfbUserRoster(
  season: Pick<
    CfbDynastyState,
    'userTeamId' | 'seasonYear' | 'userRoster' | 'graduatedAlumni'
  >
): { active: CfbRosterPlayer[]; alumni: CfbRosterPlayer[] } {
  if (Array.isArray(season.userRoster)) {
    return {
      active: season.userRoster,
      alumni: Array.isArray(season.graduatedAlumni) ? season.graduatedAlumni : [],
    };
  }
  return buildInitialCfbUserRoster(season.userTeamId, season.seasonYear);
}

export function getCfbTeamWithRatings(
  season: Pick<CfbDynastyState, 'teamRatings'>,
  teamId: string
): CfbTeam {
  const base = getCfbTeamById(teamId);
  const ov = season.teamRatings[teamId];
  if (!ov) return base;
  return {
    ...base,
    offenseRating: ov.offenseRating,
    defenseRating: ov.defenseRating,
  };
}

export function createInitialCfbRatings(): TeamRatingsMap {
  const map: TeamRatingsMap = {};
  for (const t of ALL_CFB_TEAMS) {
    map[t.id] = {
      offenseRating: t.offenseRating,
      defenseRating: t.defenseRating,
    };
  }
  return map;
}

export function formatApRank(rank: number | null | undefined): string {
  return rank && rank >= 1 && rank <= 25 ? `#${rank}` : 'NR';
}

/**
 * Generates circle-method round-robin pairings for an even-sized list of IDs.
 * Returns `numRounds` rounds, each containing `ids.length / 2` disjoint pairs.
 */
function buildCircleRounds(ids: string[], numRounds: number): [string, string][][] {
  const n = ids.length;
  const arr = [...ids];
  const rounds: [string, string][][] = [];
  for (let r = 0; r < numRounds; r++) {
    const pairs: [string, string][] = [];
    for (let i = 0; i < n / 2; i++) {
      const a = arr[i];
      const b = arr[n - 1 - i];
      pairs.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push(pairs);
    // Rotate everything except index 0
    const last = arr.pop()!;
    arr.splice(1, 0, last);
  }
  return rounds;
}

/**
 * Builds an airtight 12-week, 64-team College Football regular season schedule:
 * - Weeks 1–3: 3 Non-Conference games (featuring the 28 opponent-only teams + marquee P4 cross-conference clashes)
 * - Weeks 4–12: 9 Conference games (for SEC/Big Ten/Big 12/ACC; Notre Dame plays its 9 national/ACC games)
 * - Zero double-bookings: all 64 teams play exactly 1 game per week (32 games/week, 12 games/team)
 */
function arrangeForRivalryWeek(
  ids: string[],
  pinnedPairs: [string, string][],
  pivotTeamId?: string
): string[] {
  const n = ids.length;
  const slots: (string | null)[] = new Array(n).fill(null);
  const used = new Set<string>();

  const validPairs = pinnedPairs.filter(
    ([a, b]) => ids.includes(a) && ids.includes(b) && a !== b
  );

  // If pivotTeamId belongs to a pinned pair, put it at index 0 and its rival at index n-1
  let nextSlot = 0;
  if (pivotTeamId && ids.includes(pivotTeamId)) {
    const pivotPair = validPairs.find(
      ([a, b]) => a === pivotTeamId || b === pivotTeamId
    );
    if (pivotPair) {
      const other = pivotPair[0] === pivotTeamId ? pivotPair[1] : pivotPair[0];
      slots[0] = pivotTeamId;
      slots[n - 1] = other;
      used.add(pivotTeamId);
      used.add(other);
      nextSlot = 1;
    } else {
      slots[0] = pivotTeamId;
      used.add(pivotTeamId);
      nextSlot = 1;
    }
  }

  for (const [a, b] of validPairs) {
    if (used.has(a) || used.has(b)) continue;
    while (nextSlot < n / 2 && (slots[nextSlot] !== null || slots[n - 1 - nextSlot] !== null)) {
      nextSlot += 1;
    }
    if (nextSlot >= n / 2) break;
    slots[nextSlot] = a;
    slots[n - 1 - nextSlot] = b;
    used.add(a);
    used.add(b);
    nextSlot += 1;
  }

  const remaining = ids.filter((id) => !used.has(id));
  let remIdx = 0;
  for (let i = 0; i < n; i += 1) {
    if (slots[i] === null) {
      slots[i] = remaining[remIdx++];
    }
  }
  return slots as string[];
}

export function generateCfbRegularSeasonSchedule(
  userTeamId: string,
  rng: RngFn = Math.random
): CfbWeekSchedule[] {
  const usedPairs = new Set<string>();
  const pairKey = (a: string, b: string) => (a < b ? `${a}|${b}` : `${b}|${a}`);

  const secShuffled = shuffle(
    ALL_CFB_TEAMS.filter((t) => t.scheduleConference === 'SEC').map((t) => t.id),
    rng
  ); // 14
  const secIds = arrangeForRivalryWeek(secShuffled, [
    ['AUB', 'ALA'], // Iron Bowl
    ['TEX', 'OU'], // Red River Rivalry
    ['FLA', 'UGA'], // Cocktail Party
    ['MISS', 'LSU'], // Magnolia Bowl
  ]);

  const big12Shuffled = shuffle(
    ALL_CFB_TEAMS.filter((t) => t.scheduleConference === 'BIG_12').map((t) => t.id),
    rng
  ); // 12
  const big12Ids = arrangeForRivalryWeek(big12Shuffled, [
    ['UTAH', 'BYU'], // Holy War
    ['KSU', 'ISU'], // Farmageddon
  ]);

  const accShuffled = shuffle(
    ALL_CFB_TEAMS.filter((t) => t.scheduleConference === 'ACC_IND').map((t) => t.id),
    rng
  ); // 12
  const accIds = arrangeForRivalryWeek(accShuffled, [
    ['CLEM', 'FSU'], // Bowden Bowl
    ['MIA', 'VT'],
  ]);

  const b10Raw = shuffle(
    ALL_CFB_TEAMS.filter((t) => t.scheduleConference === 'BIG_TEN').map((t) => t.id),
    rng
  ); // 13
  // Keep user's Big Ten team at index 0 (pivot) so it NEVER hits __BYE_B10__ in Weeks 4-12
  const b10WithBye = arrangeForRivalryWeek(
    [...b10Raw, '__BYE_B10__'],
    [
      ['OSU', 'MICH'], // The Game
      ['ORE', 'WASH'], // Cascade Clash
      ['IOWA', 'WIS'], // Heartland Trophy
      ['PSU', 'MSU'], // Land Grant Trophy
    ],
    b10Raw.includes(userTeamId) ? userTeamId : undefined
  );
  // Ensure __BYE_B10__ is never at index 0
  if (b10WithBye[0] === '__BYE_B10__') {
    const swapIdx = b10WithBye.findIndex((id) => id !== '__BYE_B10__' && id !== 'OSU' && id !== 'MICH');
    if (swapIdx > 0) {
      [b10WithBye[0], b10WithBye[swapIdx]] = [b10WithBye[swapIdx], b10WithBye[0]];
    }
  }

  const g5Raw = shuffle(
    ALL_CFB_TEAMS.filter((t) => t.scheduleConference === 'G5_FCS').map((t) => t.id),
    rng
  ); // 13
  const g5WithBye = arrangeForRivalryWeek([...g5Raw, '__BYE_G5__'], [
    ['ARMY', 'NAVY'],
  ]);

  // --- Weeks 4..12 (9 Conference Rounds; Round 0 moved to Week 12 as Rivalry Week!) ---
  const moveRivalryRoundToWeek12 = <T,>(rounds: T[]): T[] => [
    ...rounds.slice(1),
    rounds[0],
  ];
  const secRounds = moveRivalryRoundToWeek12(buildCircleRounds(secIds, 9));
  const b12Rounds = moveRivalryRoundToWeek12(buildCircleRounds(big12Ids, 9));
  const accRounds = moveRivalryRoundToWeek12(buildCircleRounds(accIds, 9));
  const b10Rounds = moveRivalryRoundToWeek12(buildCircleRounds(b10WithBye, 9));
  const g5Rounds = moveRivalryRoundToWeek12(buildCircleRounds(g5WithBye, 9));

  const confWeeks: CfbWeekSchedule[] = [];
  for (let r = 0; r < 9; r++) {
    const weekNum = 4 + r;
    const rawGames: { home: string; away: string; isConf: boolean }[] = [];

    for (const [h, a] of secRounds[r]) rawGames.push({ home: h, away: a, isConf: true });
    for (const [h, a] of b12Rounds[r]) rawGames.push({ home: h, away: a, isConf: true });
    for (const [h, a] of accRounds[r]) {
      const isNd = h === 'ND' || a === 'ND';
      rawGames.push({ home: h, away: a, isConf: !isNd });
    }

    let leftoverB10: string | null = null;
    for (const [h, a] of b10Rounds[r]) {
      if (h === '__BYE_B10__') leftoverB10 = a;
      else if (a === '__BYE_B10__') leftoverB10 = h;
      else rawGames.push({ home: h, away: a, isConf: true });
    }

    let leftoverG5: string | null = null;
    for (const [h, a] of g5Rounds[r]) {
      if (h === '__BYE_G5__') leftoverG5 = a;
      else if (a === '__BYE_G5__') leftoverG5 = h;
      else rawGames.push({ home: h, away: a, isConf: true });
    }

    if (leftoverB10 && leftoverG5) {
      rawGames.push({ home: leftoverB10, away: leftoverG5, isConf: false });
    }

    // Week 12 Rivalry Week special: Guarantee Notre Dame vs USC (Jeweled Shillelagh) on Week 12!
    if (weekNum === 12) {
      const ndIdx = rawGames.findIndex((g) => g.home === 'ND' || g.away === 'ND');
      const uscIdx = rawGames.findIndex((g) => g.home === 'USC' || g.away === 'USC');
      if (ndIdx >= 0 && uscIdx >= 0 && ndIdx !== uscIdx) {
        const ndOpp = rawGames[ndIdx].home === 'ND' ? rawGames[ndIdx].away : rawGames[ndIdx].home;
        const uscOpp = rawGames[uscIdx].home === 'USC' ? rawGames[uscIdx].away : rawGames[uscIdx].home;
        if (!usedPairs.has(pairKey(ndOpp, uscOpp)) && ndOpp !== uscOpp) {
          rawGames[ndIdx] = { home: 'USC', away: 'ND', isConf: false };
          rawGames[uscIdx] = {
            home: uscOpp,
            away: ndOpp,
            isConf:
              getCfbTeamById(uscOpp).scheduleConference ===
              getCfbTeamById(ndOpp).scheduleConference,
          };
        }
      }
    }

    for (const g of rawGames) {
      usedPairs.add(pairKey(g.home, g.away));
    }

    confWeeks.push({
      week: weekNum,
      games: rawGames.map((g, idx) => {
        const homeTeam = getCfbTeamById(g.home);
        const awayTeam = getCfbTeamById(g.away);
        const rivalryMeta = getCfbRivalryMeta(g.home, g.away);
        const isRivalry =
          Boolean(rivalryMeta) ||
          homeTeam.rivals.includes(awayTeam.id) ||
          awayTeam.rivals.includes(homeTeam.id);
        return {
          id: `cfb-w${weekNum}-g${idx + 1}`,
          week: weekNum,
          homeTeamId: g.home,
          awayTeamId: g.away,
          isConferenceGame: g.isConf,
          isRivalryGame: isRivalry,
          rivalryName: rivalryMeta?.name,
          rivalryTrophy: rivalryMeta?.trophyName,
          played: false,
          homeScore: 0,
          awayScore: 0,
          homeRankAtKickoff: null,
          awayRankAtKickoff: null,
          boxScore: null,
        };
      }),
    });
  }

  // --- Weeks 1..3 (3 Non-Conference Weeks: Mix P4 vs G5/FCS Darkhorses & P4 Cross-Conf Showdowns) ---
  const nonConfWeeks: CfbWeekSchedule[] = [];
  // Split the 64 teams into two 32-team halves by conference so every pairing in Weeks 1..3 is cross-conference!
  // Group A (32): SEC (14) + BIG_12 (12) + 6 G5/FCS
  // Group B (32): BIG_TEN (13) + ACC_IND (12) + 7 G5/FCS
  const groupA = shuffle([...secIds, ...big12Ids, ...g5Raw.slice(0, 6)], rng);
  const groupB = shuffle([...b10Raw, ...accIds, ...g5Raw.slice(6)], rng);

  // Rotate Group B across 3 weeks with a cross-conference offset so every team gets 3 fresh Non-Conf games
  for (let w = 0; w < 3; w++) {
    const weekNum = w + 1;
    const weekPairs: [string, string][] = [];
    const remainingA = [...groupA];
    const remainingB = [...groupB];

    // Guarantee user gets varied Non-Conf opponents: e.g. G5/FCS darkhorse + marquee P4 cross-conference opponent
    const userInA = remainingA.includes(userTeamId);
    const userTeam = getCfbTeamById(userTeamId);
    if (userInA) {
      const uIdx = remainingA.indexOf(userTeamId);
      remainingA.splice(uIdx, 1);
      // Week 1: prefer G5/FCS opponent-only team; Week 2: prefer marquee P4 cross-conf; Week 3: G5/P4 depth
      const preferredOppIdx = remainingB.findIndex((oppId) => {
        const opp = getCfbTeamById(oppId);
        if (usedPairs.has(pairKey(userTeamId, oppId))) return false;
        if (opp.scheduleConference === userTeam.scheduleConference) return false;
        if (w === 0) return !opp.playable && opp.conference === 'G5_FCS';
        if (w === 1) return opp.playable;
        return !opp.playable;
      });
      const fallbackIdx = remainingB.findIndex(
        (oppId) => !usedPairs.has(pairKey(userTeamId, oppId))
      );
      const pickIdx = preferredOppIdx >= 0 ? preferredOppIdx : Math.max(0, fallbackIdx);
      const [oppId] = remainingB.splice(pickIdx, 1);
      const home = w === 1 ? oppId : userTeamId;
      const away = w === 1 ? userTeamId : oppId;
      weekPairs.push([home, away]);
      usedPairs.add(pairKey(home, away));
    } else {
      const uIdx = remainingB.indexOf(userTeamId);
      if (uIdx >= 0) {
        remainingB.splice(uIdx, 1);
        const preferredOppIdx = remainingA.findIndex((oppId) => {
          const opp = getCfbTeamById(oppId);
          if (usedPairs.has(pairKey(userTeamId, oppId))) return false;
          if (opp.scheduleConference === userTeam.scheduleConference) return false;
          if (w === 0) return !opp.playable && opp.conference === 'G5_FCS';
          if (w === 1) return opp.playable;
          return !opp.playable;
        });
        const fallbackIdx = remainingA.findIndex(
          (oppId) => !usedPairs.has(pairKey(userTeamId, oppId))
        );
        const pickIdx = preferredOppIdx >= 0 ? preferredOppIdx : Math.max(0, fallbackIdx);
        const [oppId] = remainingA.splice(pickIdx, 1);
        const home = w === 1 ? oppId : userTeamId;
        const away = w === 1 ? userTeamId : oppId;
        weekPairs.push([home, away]);
        usedPairs.add(pairKey(home, away));
      }
    }

    // Match remaining Group A <-> Group B avoiding repeats and same-conference clashes
    const shuffledB = shuffle(remainingB, rng);
    for (const aId of remainingA) {
      const aConf = getCfbTeamById(aId).scheduleConference;
      let matchIdx = shuffledB.findIndex(
        (bId) =>
          !usedPairs.has(pairKey(aId, bId)) &&
          getCfbTeamById(bId).scheduleConference !== aConf
      );
      if (matchIdx < 0) {
        matchIdx = shuffledB.findIndex((bId) => !usedPairs.has(pairKey(aId, bId)));
      }
      if (matchIdx < 0) matchIdx = 0;
      const [bId] = shuffledB.splice(matchIdx, 1);
      // Higher-prestige P4 schools usually host G5/FCS non-conference games
      const aTeam = getCfbTeamById(aId);
      const bTeam = getCfbTeamById(bId);
      let home = (w + weekPairs.length) % 2 === 0 ? aId : bId;
      let away = home === aId ? bId : aId;
      if (aTeam.conference !== 'G5_FCS' && bTeam.conference === 'G5_FCS') {
        home = aId;
        away = bId;
      } else if (bTeam.conference !== 'G5_FCS' && aTeam.conference === 'G5_FCS') {
        home = bId;
        away = aId;
      }
      weekPairs.push([home, away]);
      usedPairs.add(pairKey(home, away));
    }

    nonConfWeeks.push({
      week: weekNum,
      games: weekPairs.map(([home, away], idx) => {
        const homeTeam = getCfbTeamById(home);
        const awayTeam = getCfbTeamById(away);
        const rivalryMeta = getCfbRivalryMeta(home, away);
        const isRivalry =
          Boolean(rivalryMeta) ||
          homeTeam.rivals.includes(away) ||
          awayTeam.rivals.includes(home);
        return {
          id: `cfb-w${weekNum}-g${idx + 1}`,
          week: weekNum,
          homeTeamId: home,
          awayTeamId: away,
          isConferenceGame: false,
          isRivalryGame: isRivalry,
          rivalryName: rivalryMeta?.name,
          rivalryTrophy: rivalryMeta?.trophyName,
          played: false,
          homeScore: 0,
          awayScore: 0,
          homeRankAtKickoff: null,
          awayRankAtKickoff: null,
          boxScore: null,
        };
      }),
    });
  }

  return [...nonConfWeeks, ...confWeeks];
}

/**
 * Computes live standings across all 64 CFB teams.
 */
export function computeCfbStandings(
  season: Pick<CfbDynastyState, 'weeks' | 'teamRatings' | 'apRanks' | 'postseason'>
): Record<string, CfbTeamStanding> {
  const map: Record<string, CfbTeamStanding> = {};
  const resultsByTeam: Record<string, ('W' | 'L')[]> = {};
  const oppIdsByTeam: Record<string, string[]> = {};

  for (const t of ALL_CFB_TEAMS) {
    const rated = getCfbTeamWithRatings(season, t.id);
    map[t.id] = {
      team: rated,
      wins: 0,
      losses: 0,
      confWins: 0,
      confLosses: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      qualityWinsTop25: 0,
      qualityWinsTop10: 0,
      stylePointWins: 0,
      sosScore: 0,
      apRank: season.apRanks[t.id] ?? null,
      streak: '-',
    };
    resultsByTeam[t.id] = [];
    oppIdsByTeam[t.id] = [];
  }

  // Regular season games
  for (const wk of season.weeks) {
    for (const g of wk.games) {
      if (!g.played) continue;
      const home = map[g.homeTeamId];
      const away = map[g.awayTeamId];
      if (!home || !away) continue;

      home.pointsFor += g.homeScore;
      home.pointsAgainst += g.awayScore;
      away.pointsFor += g.awayScore;
      away.pointsAgainst += g.homeScore;
      oppIdsByTeam[g.homeTeamId].push(g.awayTeamId);
      oppIdsByTeam[g.awayTeamId].push(g.homeTeamId);

      const homeWon = g.homeScore >= g.awayScore;
      const margin = Math.abs(g.homeScore - g.awayScore);
      if (homeWon) {
        home.wins += 1;
        away.losses += 1;
        resultsByTeam[g.homeTeamId].push('W');
        resultsByTeam[g.awayTeamId].push('L');
        if (margin >= 21) home.stylePointWins += 1;
        if (g.isConferenceGame) {
          home.confWins += 1;
          away.confLosses += 1;
        }
        if (g.awayRankAtKickoff && g.awayRankAtKickoff <= 25) {
          home.qualityWinsTop25 += 1;
        }
        if (g.awayRankAtKickoff && g.awayRankAtKickoff <= 10) {
          home.qualityWinsTop10 += 1;
        }
      } else {
        away.wins += 1;
        home.losses += 1;
        resultsByTeam[g.awayTeamId].push('W');
        resultsByTeam[g.homeTeamId].push('L');
        if (margin >= 21) away.stylePointWins += 1;
        if (g.isConferenceGame) {
          away.confWins += 1;
          home.confLosses += 1;
        }
        if (g.homeRankAtKickoff && g.homeRankAtKickoff <= 25) {
          away.qualityWinsTop25 += 1;
        }
        if (g.homeRankAtKickoff && g.homeRankAtKickoff <= 10) {
          away.qualityWinsTop10 += 1;
        }
      }
    }
  }

  // Include played postseason games in overall W-L
  if (season.postseason) {
    const postGames = [
      ...season.postseason.confChampGames,
      ...season.postseason.cfpMatchups,
      ...season.postseason.bowlGames,
    ];
    for (const g of postGames) {
      if (!g.played) continue;
      const home = map[g.homeTeamId];
      const away = map[g.awayTeamId];
      if (!home || !away) continue;
      home.pointsFor += g.homeScore;
      home.pointsAgainst += g.awayScore;
      away.pointsFor += g.awayScore;
      away.pointsAgainst += g.homeScore;
      oppIdsByTeam[g.homeTeamId].push(g.awayTeamId);
      oppIdsByTeam[g.awayTeamId].push(g.homeTeamId);

      if (g.homeScore >= g.awayScore) {
        home.wins += 1;
        away.losses += 1;
        resultsByTeam[g.homeTeamId].push('W');
        resultsByTeam[g.awayTeamId].push('L');
        if (g.awayRank && g.awayRank <= 25) home.qualityWinsTop25 += 1;
        if (g.awayRank && g.awayRank <= 10) home.qualityWinsTop10 += 1;
      } else {
        away.wins += 1;
        home.losses += 1;
        resultsByTeam[g.awayTeamId].push('W');
        resultsByTeam[g.homeTeamId].push('L');
        if (g.homeRank && g.homeRank <= 25) away.qualityWinsTop25 += 1;
        if (g.homeRank && g.homeRank <= 10) away.qualityWinsTop10 += 1;
      }
    }
  }

  for (const id of Object.keys(map)) {
    const row = map[id];
    row.pointDiff = row.pointsFor - row.pointsAgainst;
    const opps = oppIdsByTeam[id];
    if (opps.length > 0) {
      let sum = 0;
      for (const oppId of opps) {
        const o = map[oppId];
        const oGames = o.wins + o.losses;
        const oWinPct = oGames > 0 ? o.wins / oGames : 0.5;
        const oOvr = (o.team.offenseRating + o.team.defenseRating) / 2;
        sum += oWinPct * 50 + (oOvr - 75) * 2.5;
      }
      row.sosScore = Math.round((sum / opps.length) * 10) / 10;
    } else {
      row.sosScore = 50;
    }

    const res = resultsByTeam[id];
    if (res.length > 0) {
      const last = res[res.length - 1];
      let count = 0;
      for (let i = res.length - 1; i >= 0 && res[i] === last; i--) count++;
      row.streak = `${last}${count}`;
    }
  }

  return map;
}

/**
 * Computes the weekly AP Top 25 National Poll (#1..#25, rest NR) using
 * win-loss record, opponent strength (SOS), Top 10 / Top 25 wins, point differential,
 * and early-season preseason prestige anchor.
 */
export function computeApTop25(
  season: Pick<CfbDynastyState, 'weeks' | 'teamRatings' | 'apRanks' | 'postseason'>,
  prevRanks: Record<string, number> = {}
): { apPoll: ApPollEntry[]; apRanks: Record<string, number> } {
  const standings = computeCfbStandings(season);
  const scored: {
    teamId: string;
    wins: number;
    losses: number;
    score: number;
  }[] = [];

  for (const row of Object.values(standings)) {
    const games = row.wins + row.losses;
    const ovr = (row.team.offenseRating + row.team.defenseRating) / 2;
    // Anchor fades cleanly from 1.0 (preseason) down to 0.18 (late season)
    const preseasonWeight = Math.max(0.18, 1 - games * 0.085);
    const preseasonBase = (ovr - 75) * 4.4 + row.team.prestige * 5.5;

    const confBonus =
      row.team.conference === 'SEC' || row.team.conference === 'BIG_TEN'
        ? 6
        : row.team.conference === 'BIG_12' || row.team.conference === 'ACC_IND'
          ? 4
          : row.team.tierLabel === 'FCS_POWER'
            ? -8
            : -2;

    const winPct = games > 0 ? row.wins / games : 0.5;
    const recordScore =
      games > 0
        ? row.wins * 13.5 - row.losses * 19.5 + winPct * 34
        : 0;
    const sosBonus = games > 0 ? (row.sosScore - 42) * 0.45 : 0;
    const qualityBonus = row.qualityWinsTop25 * 5.5 + row.qualityWinsTop10 * 7.0;
    const stylePointsBonus = row.stylePointWins * 6.5; // CFP Committee Style Points (21+ pt blowout wins!)
    const diffBonus =
      games > 0 ? Math.max(-12, Math.min(18, (row.pointDiff / games) * 0.6)) : 0;

    // Bonus for Conference Champions & National Champion
    let hardwareBonus = 0;
    if (season.postseason) {
      if (
        Object.values(season.postseason.conferenceChampions).includes(row.team.id)
      ) {
        hardwareBonus += 10;
      }
      if (season.postseason.nationalChampionId === row.team.id) {
        hardwareBonus += 120;
      } else if (season.postseason.runnerUpId === row.team.id) {
        hardwareBonus += 45;
      }
    }

    const total =
      preseasonBase * preseasonWeight +
      recordScore +
      sosBonus +
      qualityBonus +
      stylePointsBonus +
      diffBonus +
      confBonus +
      hardwareBonus;

    scored.push({
      teamId: row.team.id,
      wins: row.wins,
      losses: row.losses,
      score: Math.round(total * 10) / 10,
    });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return a.losses - b.losses;
  });

  const top25 = scored.slice(0, 25);
  const apRanks: Record<string, number> = {};
  const apPoll: ApPollEntry[] = top25.map((entry, idx) => {
    const rank = idx + 1;
    apRanks[entry.teamId] = rank;
    const prevRank = prevRanks[entry.teamId] ?? null;
    return {
      rank,
      prevRank,
      delta: prevRank !== null ? prevRank - rank : null,
      teamId: entry.teamId,
      wins: entry.wins,
      losses: entry.losses,
      pollScore: entry.score,
    };
  });

  return { apPoll, apRanks };
}

export function getCfbConferenceStandings(
  standings: Record<string, CfbTeamStanding>,
  conf: CfbConference,
  excludeIndependent = false
): CfbTeamStanding[] {
  return Object.values(standings)
    .filter(
      (s) =>
        s.team.scheduleConference === conf &&
        (!excludeIndependent || !s.team.isIndependent)
    )
    .sort((a, b) => {
      if (b.confWins !== a.confWins) return b.confWins - a.confWins;
      if (a.confLosses !== b.confLosses) return a.confLosses - b.confLosses;
      if (b.wins !== a.wins) return b.wins - a.wins;
      if (a.losses !== b.losses) return a.losses - b.losses;
      return b.pointDiff - a.pointDiff;
    });
}

function createEmptyTeamStats(): TeamMatchStats {
  return {
    totalYards: 0,
    rushingYards: 0,
    passingYards: 0,
    firstDowns: 0,
    turnovers: 0,
    penalties: 0,
    penaltyYards: 0,
    sacks: 0,
    playsRun: 0,
    thirdDownAttempts: 0,
    thirdDownConversions: 0,
    possessionSeconds: 1800,
  };
}

/**
 * Fast realistic CFB CPU game simulator (guaranteed no ties — college games always resolve in OT).
 */
export function simulateCfbCpuGame(
  home: CfbTeam,
  away: CfbTeam,
  options: {
    neutralSite?: boolean;
    rng?: RngFn;
    statusLabel?: string;
    difficulty?: GameDifficulty;
    isPlayoff?: boolean;
    isCfbRivalryWeek?: boolean;
    isRivalryGame?: boolean;
  } = {}
): { homeScore: number; awayScore: number; boxScore: BoxScoreSnapshot } {
  const {
    neutralSite = false,
    rng = Math.random,
    statusLabel = 'FINAL',
    difficulty = 'PRO',
    isPlayoff = false,
    isCfbRivalryWeek = false,
    isRivalryGame = false,
  } = options;
  const homeAdv = neutralSite ? 0 : 2.8;
  const tierEdge = computeQuickSimTierGapEdge({
    homeTeam: home,
    awayTeam: away,
    difficulty,
    isPlayoff,
    isCfbRivalryWeek,
  });

  // Rivalry underdog close-game grit boost (+2.0 margin pull toward underdog)
  let rivalryUnderdogHomeShift = 0;
  if (isRivalryGame || isCfbRivalryWeek) {
    const homeAvg = (home.offenseRating + home.defenseRating) / 2;
    const awayAvg = (away.offenseRating + away.defenseRating) / 2;
    if (homeAvg < awayAvg - 1) rivalryUnderdogHomeShift = 2.0;
    else if (awayAvg < homeAvg - 1) rivalryUnderdogHomeShift = -2.0;
  }

  const homeAttack =
    (home.offenseRating - away.defenseRating) * 0.65 +
    homeAdv +
    tierEdge.homeScoreShift +
    rivalryUnderdogHomeShift * 0.5;
  const awayAttack =
    (away.offenseRating - home.defenseRating) * 0.65 +
    tierEdge.awayScoreShift -
    rivalryUnderdogHomeShift * 0.5;

  const rollScore = (edge: number) => {
    const base = 24 + edge * 0.95 + (rng() - 0.5) * 22 + (rng() - 0.5) * 12;
    const raw = Math.max(3, Math.min(66, Math.round(base)));
    // Snap toward realistic football totals (7, 10, 14, 17, 20, 24, 27, 31, 35, 38...)
    const tdCount = Math.max(0, Math.floor(raw / 7));
    const rem = raw - tdCount * 7;
    const fgCount = rem >= 5 ? 2 : rem >= 2 ? 1 : 0;
    return tdCount * 7 + fgCount * 3;
  };

  let homeScore = rollScore(homeAttack);
  let awayScore = rollScore(awayAttack);
  let wentToOvertime = false;
  const homeQ = [0, 0, 0, 0];
  const awayQ = [0, 0, 0, 0];

  const distribute = (total: number, arr: number[]) => {
    let rem = total;
    for (let i = 0; i < 3; i++) {
      const share = Math.min(rem, Math.round((rem * (0.2 + rng() * 0.3)) / 3) * 3);
      arr[i] = share;
      rem -= share;
    }
    arr[3] = rem;
  };
  distribute(homeScore, homeQ);
  distribute(awayScore, awayQ);

  // College football has NO ties — simulate OT periods (OT1/OT2 = 0/3/7/8, 3OT+ = 0/2)
  let otPeriod = 0;
  while (homeScore === awayScore && otPeriod < 6) {
    wentToOvertime = true;
    otPeriod += 1;
    let hOt = 0;
    let aOt = 0;
    if (otPeriod <= 2) {
      const roll = () => {
        const r = rng();
        return r < 0.45 ? 7 : r < 0.72 ? 3 : 0;
      };
      hOt = roll();
      aOt = roll();
    } else {
      // 3OT+ 2-point conversion shootout
      hOt = rng() < 0.48 ? 2 : 0;
      aOt = rng() < 0.48 ? 2 : 0;
    }
    if (otPeriod === 6 && hOt === aOt) {
      if (homeAttack >= awayAttack) hOt += 2;
      else aOt += 2;
    }
    homeQ.push(hOt);
    awayQ.push(aOt);
    homeScore += hOt;
    awayScore += aOt;
  }

  const homeStats = createEmptyTeamStats();
  const awayStats = createEmptyTeamStats();
  homeStats.rushingYards = Math.round(115 + homeScore * 3.1 + rng() * 65);
  homeStats.passingYards = Math.round(165 + homeScore * 4.4 + rng() * 90);
  homeStats.totalYards = homeStats.rushingYards + homeStats.passingYards;
  homeStats.firstDowns = Math.max(10, Math.round(homeStats.totalYards / 19));
  awayStats.rushingYards = Math.round(110 + awayScore * 3.0 + rng() * 65);
  awayStats.passingYards = Math.round(160 + awayScore * 4.3 + rng() * 90);
  awayStats.totalYards = awayStats.rushingYards + awayStats.passingYards;
  awayStats.firstDowns = Math.max(10, Math.round(awayStats.totalYards / 19));

  const finalLabel = wentToOvertime
    ? otPeriod > 1
      ? `FINAL (${otPeriod}OT)`
      : 'FINAL (OT)'
    : statusLabel;

  return {
    homeScore,
    awayScore,
    boxScore: {
      homeTeam: cfbTeamToMatchTeam(home),
      awayTeam: cfbTeamToMatchTeam(away),
      homeScore,
      awayScore,
      quarterScores: { home: homeQ, away: awayQ },
      wentToOvertime,
      stats: { home: homeStats, away: awayStats },
      statusLabel: finalLabel,
    },
  };
}

/**
 * Checks whether an unranked (NR) team just upset a Top 10 opponent -> 🚨 UPSET! FIELD STORMING!
 */
export function checkFieldStormingUpset(params: {
  seasonYear: number;
  weekLabel: string;
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  homeRank: number | null;
  awayRank: number | null;
  userTeamId: string;
}): FieldStormingEvent | null {
  const {
    seasonYear,
    weekLabel,
    homeTeamId,
    awayTeamId,
    homeScore,
    awayScore,
    homeRank,
    awayRank,
    userTeamId,
  } = params;
  const homeWon = homeScore > awayScore;
  const winnerId = homeWon ? homeTeamId : awayTeamId;
  const loserId = homeWon ? awayTeamId : homeTeamId;
  const winnerRank = homeWon ? homeRank : awayRank;
  const loserRank = homeWon ? awayRank : homeRank;
  const winnerScore = homeWon ? homeScore : awayScore;
  const loserScore = homeWon ? awayScore : homeScore;

  // NR (unranked) defeats Top 10 (#1 ~ #10)
  if (winnerRank === null && loserRank !== null && loserRank <= 10) {
    const underdog = getCfbTeamById(winnerId);
    const victim = getCfbTeamById(loserId);
    const isUserUnderdog = winnerId === userTeamId;
    return {
      id: `storm-${seasonYear}-${weekLabel}-${winnerId}-${loserId}`,
      seasonYear,
      weekLabel,
      underdogTeamId: winnerId,
      underdogName: underdog.name,
      underdogAbbr: underdog.abbr,
      upsetVictimTeamId: loserId,
      upsetVictimName: victim.name,
      upsetVictimRank: loserRank,
      underdogScore: winnerScore,
      victimScore: loserScore,
      isUserUnderdog,
      fanSupportDelta: isUserUnderdog ? 20 : 0,
      ownerTrustDelta: isUserUnderdog ? 12 : 0,
      headline: `🚨 UPSET! FIELD STORMING! NR ${underdog.school}가 #${loserRank} ${victim.school}를 ${winnerScore}-${loserScore}로 격침했습니다! 관중들이 필드 위로 쏟아져 내려 골포스트를 점령합니다!`,
    };
  }
  return null;
}

export function createCfbDynastySeason(
  userTeamId: string,
  rng: RngFn = Math.random,
  options: {
    coachName?: string;
    coachStartAge?: number;
    difficulty?: GameDifficulty;
    startingRole?: CoachCareerRole;
    existingCoordinator?: CoordinatorCareerState;
    seasonYear?: number;
    existingRatings?: TeamRatingsMap;
    existingCareer?: CfbCoachCareer;
    existingPerks?: FranchiseTeamPerks;
    existingFanSupport?: number;
    existingOwnerTrust?: number;
    existingRoster?: CfbRosterPlayer[];
    existingAlumni?: CfbRosterPlayer[];
  } = {}
): CfbDynastyState {
  const seasonYear = options.seasonYear ?? CFB_START_YEAR;
  const teamRatings = options.existingRatings ?? createInitialCfbRatings();
  const weeks = generateCfbRegularSeasonSchedule(userTeamId, rng);

  const initialRosterPack = options.existingRoster
    ? {
        active: options.existingRoster,
        alumni: options.existingAlumni ?? [],
      }
    : buildInitialCfbUserRoster(userTeamId, seasonYear);

  const coachName = options.coachName?.trim() || DEFAULT_COACH_NAME;
  const startAge = options.coachStartAge ?? DEFAULT_COACH_START_AGE;
  const career: CfbCoachCareer = options.existingCareer ?? {
    coachName,
    startAge,
    currentAge: startAge,
    careerYear: 1,
    totalWins: 0,
    totalLosses: 0,
    confChampionships: 0,
    cfpAppearances: 0,
    bowlWins: 0,
    nationalChampionships: 0,
    fieldStormings: 0,
    seasonHistory: [],
  };

  const draftState: CfbDynastyState = {
    mode: 'cfb',
    seasonYear,
    userTeamId,
    currentWeek: 1,
    totalWeeks: CFB_REGULAR_WEEKS,
    weeks,
    teamRatings,
    userPerks: options.existingPerks ?? createEmptyPerks(),
    apPoll: [],
    apRanks: {},
    postseason: null,
    offseason: null,
    fanSupport: options.existingFanSupport ?? INITIAL_FAN_SUPPORT,
    ownerTrust: options.existingOwnerTrust ?? INITIAL_OWNER_TRUST,
    difficulty: options.difficulty ?? DEFAULT_DIFFICULTY,
    career,
    fieldStormingEvents: [],
    pendingFieldStorming: null,
    prologueDismissed: Boolean(options.existingCareer),
    weeklyBuff: null,
    weeklyChoiceResolvedWeek: null,
    userRoster: initialRosterPack.active,
    graduatedAlumni: initialRosterPack.alumni,
    coordinator:
      options.existingCoordinator ??
      createInitialCoordinatorState(options.startingRole ?? 'HC'),
  };

  const { apPoll, apRanks } = computeApTop25(draftState);
  return {
    ...draftState,
    apPoll,
    apRanks,
  };
}

export function installCfbCoordinatorGameplan(
  season: CfbDynastyState,
  planId: CoordinatorGameplanId
): CfbDynastyState {
  const prev = season.coordinator ?? createInitialCoordinatorState('HC');
  return {
    ...season,
    coordinator: {
      ...prev,
      weeklyGameplan: {
        week: season.currentWeek,
        seasonYear: season.seasonYear,
        planId,
      },
    },
  };
}

export function resolveCfbCoordinatorStaffMeeting(
  season: CfbDynastyState,
  choice: CoordinatorStaffChoice
): CfbDynastyState {
  const prev = season.coordinator ?? createInitialCoordinatorState('HC');
  return {
    ...season,
    coordinator: {
      ...prev,
      weeklyStaffMeeting: {
        week: season.currentWeek,
        seasonYear: season.seasonYear,
        choiceId: choice.id,
        focusLabel: choice.focusLabel,
        signatureCall: choice.signatureCall,
        coachReply: choice.coachReply,
      },
    },
  };
}

export function getCfbUserWeekGame(
  season: CfbDynastyState,
  weekNum: number
): CfbScheduledGame | null {
  const wk = season.weeks.find((w) => w.week === weekNum);
  if (!wk) return null;
  return (
    wk.games.find(
      (g) => g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
    ) ?? null
  );
}

/**
 * Resolves the current CFB regular season week (1..12), updates AP Top 25 rankings,
 * detects 🚨 UPSET! FIELD STORMING! events, and updates Fan Support & AD Trust.
 */
export function resolveCfbSeasonWeek(
  season: CfbDynastyState,
  userGameResult?: { gameId: string; boxScore: BoxScoreSnapshot },
  rng: RngFn = Math.random
): CfbDynastyState {
  if (season.currentWeek > season.totalWeeks) return season;
  const weekIdx = season.currentWeek - 1;
  const targetWeek = season.weeks[weekIdx];
  if (!targetWeek) return season;

  const preRanks = season.apRanks;
  let fanSupport = season.fanSupport;
  let ownerTrust = season.ownerTrust;
  const newStormings: FieldStormingEvent[] = [];
  let userStorming: FieldStormingEvent | null = null;
  let userWon = false;
  let userPlayed = false;

  const diffProfile = DIFFICULTY_PROFILES[season.difficulty ?? DEFAULT_DIFFICULTY];

  const resolvedGames: CfbScheduledGame[] = targetWeek.games.map((g) => {
    const homeRank = preRanks[g.homeTeamId] ?? null;
    const awayRank = preRanks[g.awayTeamId] ?? null;
    const isRivalryWeekGame = targetWeek.week === 12 && g.isRivalryGame;

    let homeScore = g.homeScore;
    let awayScore = g.awayScore;
    let boxScore = g.boxScore;

    if (userGameResult && g.id === userGameResult.gameId) {
      homeScore = userGameResult.boxScore.homeScore;
      awayScore = userGameResult.boxScore.awayScore;
      boxScore = userGameResult.boxScore;
    } else {
      let homeTeam = getCfbTeamWithRatings(season, g.homeTeamId);
      let awayTeam = getCfbTeamWithRatings(season, g.awayTeamId);
      // Apply difficulty boost when quick-simming user's game
      if (g.homeTeamId === season.userTeamId && diffProfile.opponentOvrBoost !== 0) {
        awayTeam = {
          ...awayTeam,
          offenseRating: Math.min(99, awayTeam.offenseRating + diffProfile.opponentOvrBoost),
          defenseRating: Math.min(99, awayTeam.defenseRating + diffProfile.opponentOvrBoost),
        };
      } else if (g.awayTeamId === season.userTeamId && diffProfile.opponentOvrBoost !== 0) {
        homeTeam = {
          ...homeTeam,
          offenseRating: Math.min(99, homeTeam.offenseRating + diffProfile.opponentOvrBoost),
          defenseRating: Math.min(99, homeTeam.defenseRating + diffProfile.opponentOvrBoost),
        };
      }
      const sim = simulateCfbCpuGame(homeTeam, awayTeam, {
        rng,
        difficulty: season.difficulty ?? DEFAULT_DIFFICULTY,
        isCfbRivalryWeek: isRivalryWeekGame,
        isRivalryGame: g.isRivalryGame,
      });
      homeScore = sim.homeScore;
      awayScore = sim.awayScore;
      boxScore = sim.boxScore;
    }

    const storm = checkFieldStormingUpset({
      seasonYear: season.seasonYear,
      weekLabel: `WK ${targetWeek.week}`,
      homeTeamId: g.homeTeamId,
      awayTeamId: g.awayTeamId,
      homeScore,
      awayScore,
      homeRank,
      awayRank,
      userTeamId: season.userTeamId,
    });
    if (storm) {
      newStormings.push(storm);
      if (storm.isUserUnderdog) {
        userStorming = storm;
      }
    }

    const margin = Math.abs(homeScore - awayScore);
    const isStylePointsWin = margin >= 21;

    if (g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId) {
      userPlayed = true;
      const isHome = g.homeTeamId === season.userTeamId;
      userWon = isHome ? homeScore > awayScore : awayScore > homeScore;
      const oppRank = isHome ? awayRank : homeRank;

      if (userWon) {
        const rankedBonus = oppRank && oppRank <= 10 ? 6 : oppRank && oppRank <= 25 ? 3 : 0;
        // Rivalry victory grants +12% Fan Support!
        const baseWinFan = g.isRivalryGame ? 12 : 5;
        fanSupport = clampGauge(fanSupport + baseWinFan + rankedBonus);
        ownerTrust = clampGauge(
          ownerTrust + (g.isRivalryGame ? 5 : 3) + (oppRank && oppRank <= 10 ? 4 : 0)
        );
      } else {
        const upsetLossPenalty = (isHome ? homeRank : awayRank) && !oppRank ? 4 : 0;
        fanSupport = clampGauge(fanSupport - 5 - upsetLossPenalty);
        ownerTrust = clampGauge(ownerTrust - 3 - Math.floor(upsetLossPenalty / 2));
      }
    }

    return {
      ...g,
      played: true,
      homeScore,
      awayScore,
      homeRankAtKickoff: homeRank,
      awayRankAtKickoff: awayRank,
      isFieldStorming: Boolean(storm),
      isStylePointsWin,
      boxScore,
    };
  });

  if (userStorming) {
    fanSupport = clampGauge(fanSupport + (userStorming as FieldStormingEvent).fanSupportDelta);
    ownerTrust = clampGauge(ownerTrust + (userStorming as FieldStormingEvent).ownerTrustDelta);
  }

  // Collect Rivalry Trophy into Trophy Case if user won a rivalry game this week
  let nextRivalryTrophies: CfbRivalryTrophyRecord[] = [
    ...(season.career.rivalryTrophies ?? []),
  ];
  const userResolvedGame = resolvedGames.find(
    (g) => g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
  );
  if (userResolvedGame && userWon && userResolvedGame.isRivalryGame) {
    const oppId =
      userResolvedGame.homeTeamId === season.userTeamId
        ? userResolvedGame.awayTeamId
        : userResolvedGame.homeTeamId;
    const oppTeam = getCfbTeamById(oppId);
    const meta = getCfbRivalryMeta(season.userTeamId, oppId);
    const rivalryId =
      meta?.id ?? `rivalry-${[season.userTeamId, oppId].sort().join('-')}`;
    const rivalryName = meta?.name ?? `${oppTeam.school} Rivalry`;
    const trophyName = meta?.trophyName ?? `${oppTeam.school} Rivalry Trophy`;

    const existingIdx = nextRivalryTrophies.findIndex(
      (t) => t.rivalryId === rivalryId
    );
    if (existingIdx >= 0) {
      const prev = nextRivalryTrophies[existingIdx];
      const years = prev.yearsWon.includes(season.seasonYear)
        ? prev.yearsWon
        : [season.seasonYear, ...prev.yearsWon];
      nextRivalryTrophies = nextRivalryTrophies.map((t, idx) =>
        idx === existingIdx
          ? {
              ...t,
              winsCount: years.length,
              lastWonYear: Math.max(t.lastWonYear, season.seasonYear),
              yearsWon: years,
            }
          : t
      );
    } else {
      nextRivalryTrophies = [
        {
          rivalryId,
          rivalryName,
          trophyName,
          opponentId: oppId,
          opponentName: oppTeam.name,
          winsCount: 1,
          lastWonYear: season.seasonYear,
          yearsWon: [season.seasonYear],
        },
        ...nextRivalryTrophies,
      ];
    }
  }

  const nextWeeks = season.weeks.map((wk, idx) =>
    idx === weekIdx ? { ...wk, games: resolvedGames } : wk
  );

  const nextCareer: CfbCoachCareer = {
    ...season.career,
    totalWins: season.career.totalWins + (userPlayed && userWon ? 1 : 0),
    totalLosses: season.career.totalLosses + (userPlayed && !userWon ? 1 : 0),
    fieldStormings: season.career.fieldStormings + (userStorming ? 1 : 0),
    rivalryTrophies: nextRivalryTrophies,
  };

  const updatedBase: CfbDynastyState = {
    ...season,
    currentWeek: season.currentWeek + 1,
    weeks: nextWeeks,
    fanSupport,
    ownerTrust,
    career: nextCareer,
    fieldStormingEvents: [...newStormings, ...season.fieldStormingEvents].slice(0, 40),
    pendingFieldStorming: userStorming ?? season.pendingFieldStorming,
    weeklyBuff: null,
    weeklyChoiceResolvedWeek: null,
  };

  const { apPoll, apRanks } = computeApTop25(updatedBase, preRanks);
  return {
    ...updatedBase,
    apPoll,
    apRanks,
  };
}

/**
 * Stage 1 of Postseason: Creates the 4 Conference Championship Games (SEC, Big Ten, Big 12, ACC).
 */
export function enterCfbConferenceChampionships(
  season: CfbDynastyState
): CfbDynastyState {
  if (season.postseason) return season;
  const standings = computeCfbStandings(season);

  const confChampGames: CfbPostseasonMatchup[] = CFB_PLAYABLE_CONFERENCES.map(
    (conf) => {
      const table = getCfbConferenceStandings(standings, conf, true);
      const team1 = table[0].team;
      const team2 = table[1].team;
      const meta = CFB_CONFERENCE_META[conf];
      return {
        id: `cfb-ccg-${conf}`,
        round: 'CONF_CHAMP',
        gameName: meta.titleGameName,
        siteLabel: meta.titleSite,
        conference: conf,
        homeTeamId: team1.id,
        awayTeamId: team2.id,
        homeSeed: 1,
        awaySeed: 2,
        homeRank: season.apRanks[team1.id] ?? null,
        awayRank: season.apRanks[team2.id] ?? null,
        neutralSite: true,
        played: false,
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
        winnerSeed: null,
        boxScore: null,
      };
    }
  );

  return {
    ...season,
    postseason: {
      currentRound: 'CONF_CHAMP',
      confChampGames,
      conferenceChampions: {},
      cfpSeeds: [],
      cfpMatchups: [],
      bowlGames: [],
      nationalChampionId: null,
      runnerUpId: null,
      heismanWinner: null,
    },
  };
}

/**
 * Selects the 12-Team CFP bracket (Seeds 1-4 Bye, Seeds 5-12 First Round, including highest-ranked G5 darkhorse)
 * and matches all remaining 6+ win teams into Bowl Games (Gator Bowl, Alamo Bowl, etc.).
 */
function build12TeamCfpAndBowls(
  season: CfbDynastyState,
  conferenceChampions: Partial<Record<CfbPlayableConference, string>>
): {
  cfpSeeds: CfbSeedEntry[];
  cfpR1Matchups: CfbPostseasonMatchup[];
  bowlGames: CfbPostseasonMatchup[];
} {
  const standings = computeCfbStandings(season);
  const rankOf = (id: string) => season.apRanks[id] ?? 99;

  // 1. Identify the 4 P4 Conference Champions
  const p4ChampIds = CFB_PLAYABLE_CONFERENCES.map(
    (c) => conferenceChampions[c]
  ).filter((id): id is string => Boolean(id));

  // 2. Identify the highest-ranked G5 Darkhorse champion (automatic G5 CFP bid!)
  const g5Sorted = Object.values(standings)
    .filter((s) => s.team.tierLabel === 'G5_DARKHORSE')
    .sort((a, b) => {
      const ra = rankOf(a.team.id);
      const rb = rankOf(b.team.id);
      if (ra !== rb) return ra - rb;
      if (b.wins !== a.wins) return b.wins - a.wins;
      return b.pointDiff - a.pointDiff;
    });
  const topG5Id = g5Sorted[0]?.team.id ?? 'BOIS';

  // 3. Build 12-team field: 4 P4 Champs + 1 G5 Champ + 7 best At-Large by AP Poll
  const selectedIds = new Set<string>([...p4ChampIds, topG5Id]);
  const allRankedOrder = Object.values(standings).sort((a, b) => {
    const ra = rankOf(a.team.id);
    const rb = rankOf(b.team.id);
    if (ra !== rb) return ra - rb;
    if (b.wins !== a.wins) return b.wins - a.wins;
    return b.pointDiff - a.pointDiff;
  });

  for (const row of allRankedOrder) {
    if (selectedIds.size >= 12) break;
    if (row.team.tierLabel === 'FCS_POWER') continue;
    selectedIds.add(row.team.id);
  }

  // Sort the 12 CFP teams by AP rank (top 4 get First-Round Bye!)
  const sorted12 = Array.from(selectedIds).sort((a, b) => {
    const ra = rankOf(a);
    const rb = rankOf(b);
    if (ra !== rb) return ra - rb;
    const sa = standings[a];
    const sb = standings[b];
    if (sb.wins !== sa.wins) return sb.wins - sa.wins;
    return sb.pointDiff - sa.pointDiff;
  });

  const cfpSeeds: CfbSeedEntry[] = sorted12.map((teamId, idx) => {
    const s = standings[teamId];
    return {
      seed: idx + 1,
      teamId,
      apRank: season.apRanks[teamId] ?? null,
      isConfChamp: p4ChampIds.includes(teamId),
      isG5Bid: teamId === topG5Id,
      hasBye: idx < 4,
      recordLabel: `${s.wins}-${s.losses}`,
    };
  });

  // Seeds 5..12 play First Round on campus sites: 12@5, 11@6, 10@7, 9@8
  const r1Pairs: [number, number][] = [
    [5, 12],
    [6, 11],
    [7, 10],
    [8, 9],
  ];

  const cfpR1Matchups: CfbPostseasonMatchup[] = r1Pairs.map(([highSeed, lowSeed]) => {
    const homeEntry = cfpSeeds[highSeed - 1];
    const awayEntry = cfpSeeds[lowSeed - 1];
    const homeTeam = getCfbTeamById(homeEntry.teamId);
    return {
      id: `cfb-cfp-r1-${highSeed}v${lowSeed}`,
      round: 'CFP_R1',
      gameName: `CFP 1라운드 (#${lowSeed} @ #${highSeed})`,
      siteLabel: `${homeTeam.stadiumName} (캠퍼스 홈)`,
      homeTeamId: homeEntry.teamId,
      awayTeamId: awayEntry.teamId,
      homeSeed: highSeed,
      awaySeed: lowSeed,
      homeRank: homeEntry.apRank,
      awayRank: awayEntry.apRank,
      neutralSite: false,
      played: false,
      homeScore: 0,
      awayScore: 0,
      winnerTeamId: null,
      winnerSeed: null,
      boxScore: null,
    };
  });

  // Non-CFP Bowl Games for 6+ win teams outside the 12-team CFP
  const bowlEligible = allRankedOrder.filter(
    (r) =>
      !selectedIds.has(r.team.id) &&
      r.wins >= 6 &&
      r.team.tierLabel !== 'FCS_POWER'
  );

  // Guarantee user gets a Bowl Game if 6+ wins and missed CFP
  const userInBowls = bowlEligible.some((r) => r.team.id === season.userTeamId);
  const pool = [...bowlEligible];
  if (userInBowls && pool.length % 2 === 1) {
    // Ensure even count without dropping the user
    const dropIdx = pool.findIndex((r) => r.team.id !== season.userTeamId);
    if (dropIdx >= 0) pool.splice(pool.length - 1 === dropIdx ? dropIdx : pool.length - 1, 1);
  }

  const maxBowlTeams = Math.min(
    BOWL_GAME_CATALOG.length * 2,
    Math.floor(pool.length / 2) * 2
  );
  // Make sure user is within maxBowlTeams slice
  const selectedBowlers = pool.slice(0, maxBowlTeams);
  if (
    userInBowls &&
    !selectedBowlers.some((r) => r.team.id === season.userTeamId)
  ) {
    const userRow = pool.find((r) => r.team.id === season.userTeamId)!;
    selectedBowlers[selectedBowlers.length - 1] = userRow;
  }

  const bowlGames: CfbPostseasonMatchup[] = [];
  for (let i = 0; i + 1 < selectedBowlers.length; i += 2) {
    const bowlMeta = BOWL_GAME_CATALOG[Math.floor(i / 2) % BOWL_GAME_CATALOG.length];
    const tA = selectedBowlers[i];
    const tB = selectedBowlers[i + 1];
    bowlGames.push({
      id: `cfb-bowl-${Math.floor(i / 2) + 1}`,
      round: 'BOWL',
      gameName: bowlMeta.name,
      siteLabel: bowlMeta.site,
      homeTeamId: tA.team.id,
      awayTeamId: tB.team.id,
      homeSeed: null,
      awaySeed: null,
      homeRank: season.apRanks[tA.team.id] ?? null,
      awayRank: season.apRanks[tB.team.id] ?? null,
      neutralSite: true,
      played: false,
      homeScore: 0,
      awayScore: 0,
      winnerTeamId: null,
      winnerSeed: null,
      boxScore: null,
    });
  }

  return { cfpSeeds, cfpR1Matchups, bowlGames };
}

export function getUserActiveCfbPostseasonGame(
  season: CfbDynastyState
): CfbPostseasonMatchup | null {
  const po = season.postseason;
  if (!po || po.currentRound === 'COMPLETE') return null;

  if (po.currentRound === 'CONF_CHAMP') {
    return (
      po.confChampGames.find(
        (g) =>
          !g.played &&
          (g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId)
      ) ?? null
    );
  }

  const cfpMatch = po.cfpMatchups.find(
    (g) =>
      g.round === po.currentRound &&
      !g.played &&
      (g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId)
  );
  if (cfpMatch) return cfpMatch;

  // Check if user is playing a Non-CFP Bowl Game during CFP_R1
  if (po.currentRound === 'CFP_R1') {
    return (
      po.bowlGames.find(
        (g) =>
          !g.played &&
          (g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId)
      ) ?? null
    );
  }

  return null;
}

function resolveMatchup(
  season: CfbDynastyState,
  g: CfbPostseasonMatchup,
  userResult: { gameId: string; boxScore: BoxScoreSnapshot } | undefined,
  rng: RngFn
): CfbPostseasonMatchup {
  if (g.played) return g;
  let homeScore = g.homeScore;
  let awayScore = g.awayScore;
  let boxScore = g.boxScore;

  if (userResult && g.id === userResult.gameId) {
    homeScore = userResult.boxScore.homeScore;
    awayScore = userResult.boxScore.awayScore;
    boxScore = userResult.boxScore;
  } else {
    const homeTeam = getCfbTeamWithRatings(season, g.homeTeamId);
    const awayTeam = getCfbTeamWithRatings(season, g.awayTeamId);
    const sim = simulateCfbCpuGame(homeTeam, awayTeam, {
      neutralSite: g.neutralSite,
      rng,
      statusLabel: `FINAL · ${g.gameName}`,
      difficulty: season.difficulty ?? DEFAULT_DIFFICULTY,
      isPlayoff: true,
    });
    homeScore = sim.homeScore;
    awayScore = sim.awayScore;
    boxScore = sim.boxScore;
  }

  const homeWon = homeScore >= awayScore;
  return {
    ...g,
    played: true,
    homeScore,
    awayScore,
    winnerTeamId: homeWon ? g.homeTeamId : g.awayTeamId,
    winnerSeed: homeWon ? g.homeSeed : g.awaySeed,
    boxScore,
  };
}

function pickActiveUserHeismanCandidate(
  activeRoster: CfbRosterPlayer[],
  teamSchool: string
): { id?: string; name: string; position: string } {
  if (activeRoster.length === 0) {
    return {
      name: `${teamSchool} Star QB`,
      position: 'QB',
    };
  }
  const scored = activeRoster
    .map((p) => {
      const pos = p.position.toUpperCase();
      const posScore =
        pos === 'QB'
          ? 42
          : pos === 'WR'
            ? 36
            : pos === 'RB'
              ? 34
              : pos === 'TE'
                ? 22
                : p.side === 'OFF'
                  ? 12
                  : 4;
      const classScore =
        p.classYear === 'SR'
          ? 10
          : p.classYear === 'JR'
            ? 8
            : p.classYear === 'SO'
              ? 5
              : 2;
      const starScore = p.stars * 4;
      const impactScore = (p.offenseDelta ?? 0) * 3;
      const originBonus =
        p.origin === 'FLIP' ? 6 : p.origin === 'TRANSFER_PORTAL' ? 5 : p.origin === 'RECRUIT' ? 3 : 0;
      return {
        player: p,
        score: posScore + classScore + starScore + impactScore + originBonus,
      };
    })
    .sort((a, b) => b.score - a.score);

  const top = scored[0].player;
  return {
    id: top.id,
    name: top.name,
    position: top.position,
  };
}

function pickEligibleCpuHeismanCandidate(
  teamId: string,
  seasonYear: number
): { name: string; position: string } {
  const team = getCfbTeamById(teamId);
  const yearsElapsed = Math.max(0, seasonYear - CFB_START_YEAR);
  // Only 2026 stars whose college eligibility has NOT expired can win the Heisman
  const eligible2026 = team.starPlayers2026.filter(
    (p) => advanceClassYear(p.classYear, yearsElapsed) !== 'GRADUATED'
  );
  const eligibleOff = eligible2026.find((p) =>
    ['QB', 'WR', 'RB'].includes(p.position)
  );
  if (eligibleOff) {
    return { name: eligibleOff.name, position: eligibleOff.position };
  }
  // Once a program's 2026 offensive stars have graduated, spotlight a fresh next-gen star
  const seed = `${team.id}-${seasonYear}-heisman-nextgen`;
  const h = deterministicHash(seed);
  const positions: ('QB' | 'WR' | 'RB')[] = ['QB', 'QB', 'WR', 'RB'];
  return {
    name: generateNextGenPlayerName(seed),
    position: positions[h % positions.length],
  };
}

function pickHeismanWinner(season: CfbDynastyState) {
  const standings = computeCfbStandings(season);
  const candidates = Object.values(standings)
    .filter((row) => row.wins >= 8)
    .map((row) => {
      const isNatChamp = season.postseason?.nationalChampionId === row.team.id;
      const isConfChamp = Boolean(
        season.postseason &&
          Object.values(season.postseason.conferenceChampions).includes(row.team.id)
      );
      const avgPts = row.pointsFor / Math.max(1, row.wins + row.losses);
      const rankBonus = row.apRank && row.apRank <= 5 ? 16 : row.apRank && row.apRank <= 12 ? 9 : 0;
      const heismanScore =
        row.wins * 5.2 +
        avgPts * 0.85 +
        row.stylePointWins * 4.2 +
        row.qualityWinsTop10 * 5.0 +
        rankBonus +
        (isNatChamp ? 18 : 0) +
        (isConfChamp ? 7 : 0);
      return { row, heismanScore, avgPts };
    })
    .sort((a, b) => b.heismanScore - a.heismanScore);

  const winner = candidates[0];
  const topTeamId =
    winner?.row.team.id ??
    season.postseason?.nationalChampionId ??
    season.apPoll[0]?.teamId ??
    season.userTeamId;
  const team = getCfbTeamById(topTeamId);

  const offensiveStar: { id?: string; name: string; position: string } =
    topTeamId === season.userTeamId
      ? pickActiveUserHeismanCandidate(
          ensureCfbUserRoster(season).active,
          team.school
        )
      : pickEligibleCpuHeismanCandidate(topTeamId, season.seasonYear);

  const wins = winner?.row.wins ?? 11;
  const ptsFor = winner?.row.pointsFor ?? 420;
  const estPassYds = Math.round(2850 + ptsFor * 2.8 + wins * 35);
  const estPassTd = Math.round(22 + ptsFor * 0.036);
  const estSkillYds = Math.round(1180 + ptsFor * 1.15);
  const estSkillTd = Math.round(12 + wins * 0.7);

  return {
    playerId: offensiveStar.id,
    playerName: offensiveStar.name,
    position: offensiveStar.position,
    teamId: team.id,
    teamName: team.name,
    statLine:
      offensiveStar.position === 'QB'
        ? `${estPassYds.toLocaleString()} PASS YDS · ${estPassTd} TD · 5 INT`
        : `${estSkillYds.toLocaleString()} YDS · ${estSkillTd} TOTAL TD`,
  };
}

/**
 * Advances the CFB Postseason one full stage:
 * CONF_CHAMP -> CFP_R1 (+ Bowl Games) -> CFP_QF (NY6 Bowls) -> CFP_SF -> CFP_FINAL -> COMPLETE
 */
export function resolveCfbPostseasonRound(
  season: CfbDynastyState,
  userGameResult?: { gameId: string; boxScore: BoxScoreSnapshot },
  rng: RngFn = Math.random
): CfbDynastyState {
  const po = season.postseason;
  if (!po || po.currentRound === 'COMPLETE') return season;

  const preRanks = season.apRanks;
  let fanSupport = season.fanSupport;
  let ownerTrust = season.ownerTrust;
  let userWonThisRound = false;
  let userPlayedThisRound = false;
  let userWonConfTitle = false;
  let userWonBowl = false;
  let userWonNatty = false;

  const trackUserOutcome = (m: CfbPostseasonMatchup) => {
    if (m.homeTeamId === season.userTeamId || m.awayTeamId === season.userTeamId) {
      userPlayedThisRound = true;
      const won = m.winnerTeamId === season.userTeamId;
      userWonThisRound = won;
      if (won) {
        fanSupport = clampGauge(fanSupport + 8);
        ownerTrust = clampGauge(ownerTrust + 6);
        if (m.round === 'CONF_CHAMP') userWonConfTitle = true;
        if (m.round === 'BOWL') userWonBowl = true;
        if (m.round === 'CFP_FINAL') {
          userWonNatty = true;
          fanSupport = clampGauge(fanSupport + 15);
          ownerTrust = clampGauge(ownerTrust + 15);
        }
      } else {
        fanSupport = clampGauge(fanSupport - 4);
        ownerTrust = clampGauge(ownerTrust - 2);
      }
    }
  };

  let nextPo: CfbPostseasonState = { ...po };

  if (po.currentRound === 'CONF_CHAMP') {
    const resolvedCcgs = po.confChampGames.map((g) => {
      const r = resolveMatchup(season, g, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });

    const champs: Partial<Record<CfbPlayableConference, string>> = {};
    for (const g of resolvedCcgs) {
      if (g.conference && g.winnerTeamId) {
        champs[g.conference] = g.winnerTeamId;
      }
    }

    // Recompute AP Poll after Conference Championship Games before selecting 12-Team CFP!
    const midState: CfbDynastyState = {
      ...season,
      postseason: {
        ...po,
        confChampGames: resolvedCcgs,
        conferenceChampions: champs,
      },
    };
    const polled = computeApTop25(midState, preRanks);
    const polledState: CfbDynastyState = {
      ...midState,
      apPoll: polled.apPoll,
      apRanks: polled.apRanks,
    };

    const { cfpSeeds, cfpR1Matchups, bowlGames } = build12TeamCfpAndBowls(
      polledState,
      champs
    );

    const userInCfp = cfpSeeds.some((s) => s.teamId === season.userTeamId);
    const nextCareer: CfbCoachCareer = {
      ...season.career,
      totalWins: season.career.totalWins + (userPlayedThisRound && userWonThisRound ? 1 : 0),
      totalLosses: season.career.totalLosses + (userPlayedThisRound && !userWonThisRound ? 1 : 0),
      confChampionships: season.career.confChampionships + (userWonConfTitle ? 1 : 0),
      cfpAppearances: season.career.cfpAppearances + (userInCfp ? 1 : 0),
    };

    return {
      ...polledState,
      fanSupport: userInCfp ? clampGauge(fanSupport + 6) : fanSupport,
      ownerTrust: userInCfp ? clampGauge(ownerTrust + 6) : ownerTrust,
      career: nextCareer,
      postseason: {
        ...polledState.postseason!,
        currentRound: 'CFP_R1',
        cfpSeeds,
        cfpMatchups: cfpR1Matchups,
        bowlGames,
      },
    };
  }

  if (po.currentRound === 'CFP_R1') {
    const resolvedCfp = po.cfpMatchups.map((g) => {
      if (g.round !== 'CFP_R1') return g;
      const r = resolveMatchup(season, g, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });
    // Also resolve all Non-CFP Bowl Games during CFP_R1 round!
    const resolvedBowls = po.bowlGames.map((b) => {
      const r = resolveMatchup(season, b, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });

    const getR1Winner = (highSeed: number, lowSeed: number) => {
      const m = resolvedCfp.find((x) => x.id === `cfb-cfp-r1-${highSeed}v${lowSeed}`)!;
      return { teamId: m.winnerTeamId!, seed: m.winnerSeed! };
    };

    const w8v9 = getR1Winner(8, 9);
    const w5v12 = getR1Winner(5, 12);
    const w7v10 = getR1Winner(7, 10);
    const w6v11 = getR1Winner(6, 11);

    const qfDefs: {
      id: string;
      name: string;
      site: string;
      byeSeed: number;
      opp: { teamId: string; seed: number };
    }[] = [
      { id: 'cfb-cfp-qf-1', name: 'Rose Bowl (CFP 8강)', site: 'Rose Bowl (Pasadena)', byeSeed: 1, opp: w8v9 },
      { id: 'cfb-cfp-qf-2', name: 'Peach Bowl (CFP 8강)', site: 'Mercedes-Benz Stadium (Atlanta)', byeSeed: 4, opp: w5v12 },
      { id: 'cfb-cfp-qf-3', name: 'Sugar Bowl (CFP 8강)', site: 'Caesars Superdome (New Orleans)', byeSeed: 2, opp: w7v10 },
      { id: 'cfb-cfp-qf-4', name: 'Fiesta Bowl (CFP 8강)', site: 'State Farm Stadium (Glendale)', byeSeed: 3, opp: w6v11 },
    ];

    const qfMatchups: CfbPostseasonMatchup[] = qfDefs.map((q) => {
      const byeTeam = po.cfpSeeds[q.byeSeed - 1];
      return {
        id: q.id,
        round: 'CFP_QF',
        gameName: q.name,
        siteLabel: q.site,
        homeTeamId: byeTeam.teamId,
        awayTeamId: q.opp.teamId,
        homeSeed: q.byeSeed,
        awaySeed: q.opp.seed,
        homeRank: season.apRanks[byeTeam.teamId] ?? null,
        awayRank: season.apRanks[q.opp.teamId] ?? null,
        neutralSite: true,
        played: false,
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
        winnerSeed: null,
        boxScore: null,
      };
    });

    nextPo = {
      ...po,
      currentRound: 'CFP_QF',
      cfpMatchups: [...resolvedCfp, ...qfMatchups],
      bowlGames: resolvedBowls,
    };
  } else if (po.currentRound === 'CFP_QF') {
    const resolvedCfp = po.cfpMatchups.map((g) => {
      if (g.round !== 'CFP_QF') return g;
      const r = resolveMatchup(season, g, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });

    const qf1 = resolvedCfp.find((m) => m.id === 'cfb-cfp-qf-1')!;
    const qf2 = resolvedCfp.find((m) => m.id === 'cfb-cfp-qf-2')!;
    const qf3 = resolvedCfp.find((m) => m.id === 'cfb-cfp-qf-3')!;
    const qf4 = resolvedCfp.find((m) => m.id === 'cfb-cfp-qf-4')!;

    const sfMatchups: CfbPostseasonMatchup[] = [
      {
        id: 'cfb-cfp-sf-1',
        round: 'CFP_SF',
        gameName: 'Orange Bowl (CFP 4강)',
        siteLabel: 'Hard Rock Stadium (Miami Gardens)',
        homeTeamId: qf1.winnerTeamId!,
        awayTeamId: qf2.winnerTeamId!,
        homeSeed: qf1.winnerSeed,
        awaySeed: qf2.winnerSeed,
        homeRank: season.apRanks[qf1.winnerTeamId!] ?? null,
        awayRank: season.apRanks[qf2.winnerTeamId!] ?? null,
        neutralSite: true,
        played: false,
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
        winnerSeed: null,
        boxScore: null,
      },
      {
        id: 'cfb-cfp-sf-2',
        round: 'CFP_SF',
        gameName: 'Cotton Bowl (CFP 4강)',
        siteLabel: 'AT&T Stadium (Arlington)',
        homeTeamId: qf3.winnerTeamId!,
        awayTeamId: qf4.winnerTeamId!,
        homeSeed: qf3.winnerSeed,
        awaySeed: qf4.winnerSeed,
        homeRank: season.apRanks[qf3.winnerTeamId!] ?? null,
        awayRank: season.apRanks[qf4.winnerTeamId!] ?? null,
        neutralSite: true,
        played: false,
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
        winnerSeed: null,
        boxScore: null,
      },
    ];

    nextPo = {
      ...po,
      currentRound: 'CFP_SF',
      cfpMatchups: [...resolvedCfp, ...sfMatchups],
    };
  } else if (po.currentRound === 'CFP_SF') {
    const resolvedCfp = po.cfpMatchups.map((g) => {
      if (g.round !== 'CFP_SF') return g;
      const r = resolveMatchup(season, g, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });

    const sf1 = resolvedCfp.find((m) => m.id === 'cfb-cfp-sf-1')!;
    const sf2 = resolvedCfp.find((m) => m.id === 'cfb-cfp-sf-2')!;

    const natty: CfbPostseasonMatchup = {
      id: 'cfb-cfp-final',
      round: 'CFP_FINAL',
      gameName: `${season.seasonYear} CFP 내셔널 챔피언십`,
      siteLabel: 'Allegiant Stadium (National Championship)',
      homeTeamId: sf1.winnerTeamId!,
      awayTeamId: sf2.winnerTeamId!,
      homeSeed: sf1.winnerSeed,
      awaySeed: sf2.winnerSeed,
      homeRank: season.apRanks[sf1.winnerTeamId!] ?? null,
      awayRank: season.apRanks[sf2.winnerTeamId!] ?? null,
      neutralSite: true,
      played: false,
      homeScore: 0,
      awayScore: 0,
      winnerTeamId: null,
      winnerSeed: null,
      boxScore: null,
    };

    nextPo = {
      ...po,
      currentRound: 'CFP_FINAL',
      cfpMatchups: [...resolvedCfp, natty],
    };
  } else if (po.currentRound === 'CFP_FINAL') {
    const resolvedCfp = po.cfpMatchups.map((g) => {
      if (g.round !== 'CFP_FINAL') return g;
      const r = resolveMatchup(season, g, userGameResult, rng);
      trackUserOutcome(r);
      return r;
    });
    const finalGame = resolvedCfp.find((m) => m.id === 'cfb-cfp-final')!;
    const champId = finalGame.winnerTeamId!;
    const runnerUpId =
      finalGame.homeTeamId === champId
        ? finalGame.awayTeamId
        : finalGame.homeTeamId;

    nextPo = {
      ...po,
      currentRound: 'COMPLETE',
      cfpMatchups: resolvedCfp,
      nationalChampionId: champId,
      runnerUpId,
    };
  }

  const nextCareer: CfbCoachCareer = {
    ...season.career,
    totalWins: season.career.totalWins + (userPlayedThisRound && userWonThisRound ? 1 : 0),
    totalLosses: season.career.totalLosses + (userPlayedThisRound && !userWonThisRound ? 1 : 0),
    bowlWins: season.career.bowlWins + (userWonBowl ? 1 : 0),
    nationalChampionships:
      season.career.nationalChampionships + (userWonNatty ? 1 : 0),
  };

  let nextSeason: CfbDynastyState = {
    ...season,
    fanSupport,
    ownerTrust,
    career: nextCareer,
    postseason: nextPo,
  };

  const polled = computeApTop25(nextSeason, preRanks);
  nextSeason = {
    ...nextSeason,
    apPoll: polled.apPoll,
    apRanks: polled.apRanks,
  };

  // Finalize season history & Heisman once National Championship completes
  if (nextPo.currentRound === 'COMPLETE') {
    const finalStandings = computeCfbStandings(nextSeason);
    const uStanding = finalStandings[season.userTeamId];
    const userTeam = getCfbTeamById(season.userTeamId);
    const userSeed =
      nextPo.cfpSeeds.find((s) => s.teamId === season.userTeamId)?.seed ?? null;
    const userBowl = nextPo.bowlGames.find(
      (b) => b.homeTeamId === season.userTeamId || b.awayTeamId === season.userTeamId
    );
    const userStormsThisYear = nextSeason.fieldStormingEvents.filter(
      (e) => e.seasonYear === season.seasonYear && e.isUserUnderdog
    ).length;

    const historyRow: CfbSeasonHistoryRow = {
      seasonYear: season.seasonYear,
      teamId: userTeam.id,
      teamAbbr: userTeam.abbr,
      teamName: userTeam.name,
      wins: uStanding.wins,
      losses: uStanding.losses,
      finalApRank: nextSeason.apRanks[userTeam.id] ?? null,
      confChampion: Object.values(nextPo.conferenceChampions).includes(userTeam.id),
      cfpSeed: userSeed,
      bowlName: userBowl?.gameName ?? null,
      bowlWon: userBowl ? userBowl.winnerTeamId === userTeam.id : false,
      nationalChampion: nextPo.nationalChampionId === userTeam.id,
      fieldStormingCount: userStormsThisYear,
    };

    const alreadyLogged = nextSeason.career.seasonHistory.some(
      (h) => h.seasonYear === season.seasonYear
    );
    const heismanResult = pickHeismanWinner(nextSeason);
    const heismanWinner = {
      playerName: heismanResult.playerName,
      position: heismanResult.position,
      teamId: heismanResult.teamId,
      teamName: heismanResult.teamName,
      statLine: heismanResult.statLine,
    };
    const prevHeismans = nextSeason.career.heismanTrophies ?? [];
    const alreadyHasHeismanThisYear = prevHeismans.some(
      (h) => h.seasonYear === season.seasonYear
    );
    const nextHeismans: CfbHeismanTrophyRecord[] =
      heismanWinner.teamId === season.userTeamId && !alreadyHasHeismanThisYear
        ? [
            {
              seasonYear: season.seasonYear,
              playerName: heismanWinner.playerName,
              position: heismanWinner.position,
              teamId: heismanWinner.teamId,
              teamName: heismanWinner.teamName,
              statLine: heismanWinner.statLine,
            },
            ...prevHeismans,
          ]
        : prevHeismans;

    const { active: curRoster, alumni: curAlumni } = ensureCfbUserRoster(nextSeason);
    const updatedRoster =
      heismanWinner.teamId === season.userTeamId
        ? curRoster.map((p) =>
            (heismanResult.playerId && p.id === heismanResult.playerId) ||
            p.name === heismanWinner.playerName
              ? { ...p, heismanYear: season.seasonYear }
              : p
          )
        : curRoster;

    nextSeason = {
      ...nextSeason,
      userRoster: updatedRoster,
      graduatedAlumni: curAlumni,
      postseason: {
        ...nextPo,
        heismanWinner,
      },
      career: {
        ...nextSeason.career,
        seasonHistory: alreadyLogged
          ? nextSeason.career.seasonHistory
          : [historyRow, ...nextSeason.career.seasonHistory],
        heismanTrophies: nextHeismans,
      },
    };
  }

  return nextSeason;
}

/**
 * Generates CFB Offseason: 4th-Year Senior Graduation (natural OVR drop) +
 * Recruiting Points & High School 5★ / 4★ / 3★ Prospect Board.
 */
export function openCfbOffseason(
  season: CfbDynastyState,
  rng: RngFn = Math.random
): CfbDynastyState {
  if (season.offseason) return season;
  const userTeam = getCfbTeamWithRatings(season, season.userTeamId);
  const standings = computeCfbStandings(season);
  const uStanding = standings[season.userTeamId];
  const po = season.postseason;

  // 1. Senior Graduation & Early NFL Draft departures (elite 90+ rosters face realistic NFL Draft raid!)
  const calcCfbAttrition = (rating: number): number => {
    if (rating >= 93) return 7 + Math.floor(rng() * 2); // 7..8
    if (rating >= 90) return 6 + Math.floor(rng() * 2); // 6..7
    if (rating >= 86) return 5 + Math.floor(rng() * 2); // 5..6
    if (rating >= 82) return 4 + Math.floor(rng() * 2); // 4..5
    return 3 + Math.floor(rng() * 2); // 3..4
  };
  const offLoss = calcCfbAttrition(userTeam.offenseRating);
  const defLoss = calcCfbAttrition(userTeam.defenseRating);

  const postGradOffense = Math.max(72, userTeam.offenseRating - offLoss);
  const postGradDefense = Math.max(72, userTeam.defenseRating - defLoss);

  // List actual current-roster graduating seniors (SR), never re-graduating already retired 2026 stars
  const { active: currentActiveRoster } = ensureCfbUserRoster(season);
  const seniorStars = currentActiveRoster
    .filter((p) => p.classYear === 'SR')
    .map((p) => ({
      name: p.name,
      position: p.position,
      note:
        p.origin === 'TRANSFER_PORTAL'
          ? '대학원/4학년 졸업 · NFL 드래프트 진출'
          : '4학년 졸업 / NFL 드래프트 선언',
    }));
  const fallbackSeniors = [
    { name: `${userTeam.school} 주전 오펜시브 라인맨`, position: 'OL', note: '4학년 졸업 (라인 경험 공백)' },
    { name: `${userTeam.school} 베테랑 디펜시브 백`, position: 'CB/S', note: '4학년 졸업 (세컨더리 세대교체)' },
    { name: `${userTeam.school} 핵심 패스러셔`, position: 'EDGE', note: 'NFL 드래프트 조기 진출' },
  ];
  const graduatingSeniors = [...seniorStars, ...fallbackSeniors].slice(0, Math.max(3, seniorStars.length));

  // 2. Rebalanced Recruiting Points Budget (even Natty champs get ~235-265 PT to defend 90-93, not buy the whole board)
  const breakdown: { label: string; points: number }[] = [
    { label: `프로그램 명성 (${'★'.repeat(userTeam.prestige)})`, points: userTeam.prestige * 20 },
    { label: `시즌 ${uStanding.wins}승 성적 보너스`, points: uStanding.wins * 5 },
  ];
  const finalRank = season.apRanks[season.userTeamId] ?? null;
  if (finalRank && finalRank <= 10) {
    breakdown.push({ label: `AP Top 10 피니시 (#${finalRank})`, points: 25 });
  } else if (finalRank && finalRank <= 25) {
    breakdown.push({ label: `AP Top 25 피니시 (#${finalRank})`, points: 15 });
  }
  if (po && Object.values(po.conferenceChampions).includes(season.userTeamId)) {
    breakdown.push({ label: '컨퍼런스 챔피언십 우승', points: 20 });
  }
  if (po?.nationalChampionId === season.userTeamId) {
    breakdown.push({ label: 'CFP 내셔널 챔피언십 우승!', points: 30 });
  } else if (po?.cfpSeeds.some((s) => s.teamId === season.userTeamId)) {
    breakdown.push({ label: '12팀 CFP 플레이오프 진출', points: 15 });
  } else if (
    po?.bowlGames.some((b) => b.winnerTeamId === season.userTeamId)
  ) {
    breakdown.push({ label: '볼 게임 우승 보너스', points: 10 });
  }
  if (season.fanSupport >= 80) {
    breakdown.push({ label: '홈 팬 열기 & NIL 후원 보너스', points: 10 });
  }

  const recruitingPoints = breakdown.reduce((sum, item) => sum + item.points, 0);

  // 3. Generate 12 High School Prospects (3x 5★, 5x 4★, 4x 3★) with balanced OVR deltas
  const positionsOff: ('QB' | 'RB' | 'WR' | 'OL')[] = ['QB', 'WR', 'RB', 'OL'];
  const positionsDef: ('EDGE' | 'LB' | 'CB' | 'S')[] = ['EDGE', 'CB', 'LB', 'S'];
  const usedNames = new Set<string>();
  const pickName = () => {
    for (let i = 0; i < 20; i++) {
      const n = `${RECRUIT_FIRST_NAMES[Math.floor(rng() * RECRUIT_FIRST_NAMES.length)]} ${RECRUIT_LAST_NAMES[Math.floor(rng() * RECRUIT_LAST_NAMES.length)]}`;
      if (!usedNames.has(n)) {
        usedNames.add(n);
        return n;
      }
    }
    return 'Jordan Brooks';
  };

  const tiers: { stars: 5 | 4 | 3; side: 'OFF' | 'DEF'; cost: number; boost: number }[] = [
    { stars: 5, side: 'OFF', cost: 115, boost: 3 },
    { stars: 5, side: 'DEF', cost: 115, boost: 3 },
    { stars: 5, side: rng() < 0.5 ? 'OFF' : 'DEF', cost: 105, boost: 3 },
    { stars: 4, side: 'OFF', cost: 75, boost: 2 },
    { stars: 4, side: 'DEF', cost: 75, boost: 2 },
    { stars: 4, side: 'OFF', cost: 65, boost: 2 },
    { stars: 4, side: 'DEF', cost: 65, boost: 2 },
    { stars: 4, side: rng() < 0.5 ? 'OFF' : 'DEF', cost: 70, boost: 2 },
    { stars: 3, side: 'OFF', cost: 40, boost: 1 },
    { stars: 3, side: 'DEF', cost: 40, boost: 1 },
    { stars: 3, side: 'OFF', cost: 35, boost: 1 },
    { stars: 3, side: 'DEF', cost: 35, boost: 1 },
  ];

  const recruits: CfbRecruitCard[] = tiers.map((t, idx) => {
    const pos =
      t.side === 'OFF'
        ? positionsOff[idx % positionsOff.length]
        : positionsDef[idx % positionsDef.length];
    const hometown =
      RECRUIT_HOMETOWNS[Math.floor(rng() * RECRUIT_HOMETOWNS.length)];
    const perk =
      t.stars === 5 && t.side === 'OFF'
        ? { deepPassBonus: 0.03, label: '5★ 에어 어택 (+3% 딥패스)' }
        : t.stars === 5 && t.side === 'DEF'
          ? { sackReduction: 0.08, label: '5★ 트렌치 지배력' }
          : undefined;
    const note =
      t.stars === 5
        ? '전국 Top 25 블루칩 초특급 고교 유망주 · 즉시 주전급'
        : t.stars === 4
          ? '전국 Top 150 파워 컨퍼런스 핵심 유망주'
          : '숨은 보석급 3성 육성형 유망주 · 가성비 최고';

    return {
      id: `rec-${season.seasonYear + 1}-${idx + 1}`,
      name: pickName(),
      position: pos,
      side: t.side,
      stars: t.stars,
      hometown,
      cost: t.cost,
      offenseDelta: t.side === 'OFF' ? t.boost : 0,
      defenseDelta: t.side === 'DEF' ? t.boost : 0,
      scoutNote: note,
      perk,
    };
  });

  const transferPortalCandidates = generateTransferPortalCandidates({
    userTeamId: season.userTeamId,
    seasonYear: season.seasonYear,
    rng,
  });

  const prevCoord = season.coordinator ?? createInitialCoordinatorState('HC');
  const effRole = getEffectiveCoachRole(prevCoord);
  const madeCfpOrBowl = Boolean(
    po?.cfpSeeds.some((s) => s.teamId === season.userTeamId) ||
      po?.bowlGames.some(
        (b) => b.homeTeamId === season.userTeamId || b.awayTeamId === season.userTeamId
      )
  );
  const wonNatty = po?.nationalChampionId === season.userTeamId;
  const nextCoordinator: CoordinatorCareerState = isCoordinatorRole(effRole)
    ? {
        ...prevCoord,
        lastSeasonEval: evaluateCoordinatorSeasonPerformance({
          league: 'CFB',
          seasonYear: season.seasonYear,
          role: effRole,
          currentReputation: prevCoord.reputation,
          userTeamId: season.userTeamId,
          wins: uStanding.wins,
          losses: uStanding.losses,
          gamesPlayed: Math.max(1, uStanding.wins + uStanding.losses),
          pointsFor: uStanding.pointsFor,
          pointsAgainst: uStanding.pointsAgainst,
          madePostseason: madeCfpOrBowl,
          wonChampionship: wonNatty,
          rng,
        }),
      }
    : prevCoord;

  return {
    ...season,
    coordinator: nextCoordinator,
    offseason: {
      completedYear: season.seasonYear,
      graduatingSeniors,
      graduationOffLoss: offLoss,
      graduationDefLoss: defLoss,
      postGradOffense,
      postGradDefense,
      recruitingPoints,
      pointsBreakdown: breakdown,
      recruits,
      transferPortalCandidates,
      summaryHeadline: `${season.seasonYear} 시즌 종료! 4학년 주전 졸업(OFF -${offLoss}, DEF -${defLoss}) 공백을 고교 리크루팅(${recruitingPoints} PT)과 트랜스퍼 포털 즉시 전력 영입으로 메우세요!`,
    },
  };
}

export const CFB_MIN_TEAM_OVR = 72;
export const CFB_MAX_TEAM_OVR = 94;

/**
 * Diminishing-returns college rating curve so dynasties plateau around 90–94 instead of snowballing to 97/97:
 * - Up to 87: full 1.0x gain (rebuilding programs climb smoothly)
 * - 88..90: 0.50x gain (elite territory requires serious recruiting haul)
 * - 91..94: 0.30x gain (capped strictly at 94 OVR)
 */
export function applyCfbCollegeRatingCap(base: number, rawGain: number): number {
  let cur = Math.max(CFB_MIN_TEAM_OVR, Math.min(CFB_MAX_TEAM_OVR, Math.round(base)));
  if (rawGain <= 0) return cur;

  let remaining = rawGain;
  let accumulated = 0;

  if (cur < 88 && remaining > 0) {
    const room = 88 - cur;
    const used = Math.min(remaining, room);
    accumulated += used;
    cur += used;
    remaining -= used;
  }

  if (cur < 91 && remaining > 0) {
    const roomPoints = (91 - cur) / 0.5;
    const used = Math.min(remaining, roomPoints);
    accumulated += used * 0.5;
    cur += used * 0.5;
    remaining -= used;
  }

  if (remaining > 0) {
    accumulated += remaining * 0.3;
  }

  const finalRating = Math.round(
    Math.max(CFB_MIN_TEAM_OVR, Math.min(CFB_MAX_TEAM_OVR, Math.round(base) + accumulated))
  );
  return Math.max(CFB_MIN_TEAM_OVR, Math.min(CFB_MAX_TEAM_OVR, finalRating));
}

/**
 * Applies High School Recruiting class + Transfer Portal signing + AI league roster churn,
 * advances coach age & academic year, and generates a brand-new 12-week regular season schedule.
 */
export function completeCfbOffseasonAndStartNextSeason(
  season: CfbDynastyState,
  signedRecruits: CfbRecruitCard[],
  rng: RngFn = Math.random,
  selectedTransfer?: CfbTransferPortalCard | null,
  promoteToHcTeamId?: string
): CfbDynastyState {
  const off = season.offseason;
  const baseOff = off ? off.postGradOffense : getCfbTeamWithRatings(season, season.userTeamId).offenseRating;
  const baseDef = off ? off.postGradDefense : getCfbTeamWithRatings(season, season.userTeamId).defenseRating;

  const recOffGain =
    signedRecruits.reduce((s, r) => s + r.offenseDelta, 0) +
    (selectedTransfer?.offenseDelta ?? 0);
  const recDefGain =
    signedRecruits.reduce((s, r) => s + r.defenseDelta, 0) +
    (selectedTransfer?.defenseDelta ?? 0);

  // Steep diminishing returns above 87 OVR & realistic college hard cap of 94
  // Prevents multi-year 97/97 juggernauts while keeping 90-93 elite dynasties rewarding & competitive
  const nextRatings: TeamRatingsMap = {};
  for (const t of ALL_CFB_TEAMS) {
    if (t.id === season.userTeamId) {
      nextRatings[t.id] = {
        offenseRating: applyCfbCollegeRatingCap(baseOff, recOffGain),
        defenseRating: applyCfbCollegeRatingCap(baseDef, recDefGain),
      };
    } else {
      const cur = season.teamRatings[t.id] ?? {
        offenseRating: t.offenseRating,
        defenseRating: t.defenseRating,
      };
      // Mean-reversion toward competitive prestige tier (5★ ~92, 4★ ~89, 3★ ~86) + yearly volatility
      const target = 77 + t.prestige * 3.05;
      const driftOff = Math.round((target - cur.offenseRating) * 0.28 + (rng() - 0.5) * 5.2);
      const driftDef = Math.round((target - cur.defenseRating) * 0.28 + (rng() - 0.5) * 5.2);
      nextRatings[t.id] = {
        offenseRating: Math.max(73, Math.min(CFB_MAX_TEAM_OVR, cur.offenseRating + driftOff)),
        defenseRating: Math.max(73, Math.min(CFB_MAX_TEAM_OVR, cur.defenseRating + driftDef)),
      };
    }
  }

  const newPerks = [
    ...signedRecruits.filter((r) => Boolean(r.perk)).map((r) => r.perk!),
    ...(selectedTransfer?.perk ? [selectedTransfer.perk] : []),
  ];
  const mergedPerks = mergePerks(season.userPerks, newPerks);

  const nextCareer: CfbCoachCareer = {
    ...season.career,
    currentAge: season.career.currentAge + 1,
    careerYear: season.career.careerYear + 1,
  };

  // Graduate SR players permanently into graduatedAlumni, advance returning classes,
  // and add newly signed High School Recruits (incl. Commit Flips) + Transfer Portal stars!
  const { active: prevActive, alumni: prevAlumni } = ensureCfbUserRoster(season);
  const newlyGraduated: CfbRosterPlayer[] = [];
  const returningRoster: CfbRosterPlayer[] = [];

  for (const player of prevActive) {
    const nextCls = advanceClassYear(player.classYear, 1);
    if (nextCls === 'GRADUATED') {
      newlyGraduated.push({
        ...player,
        graduatedYear: season.seasonYear,
      });
    } else {
      returningRoster.push({
        ...player,
        classYear: nextCls,
      });
    }
  }

  const nextYear = season.seasonYear + 1;
  const incomingRecruits: CfbRosterPlayer[] = signedRecruits.map((r) => {
    const isFlip =
      r.id.startsWith('flip-') ||
      r.scoutNote.includes('플립') ||
      r.scoutNote.includes('FLIP');
    return {
      id: r.id,
      name: r.name,
      position: r.position,
      side: r.side,
      number: pickJerseyNumber(r.position, `${r.id}-${r.name}`),
      classYear: 'FR',
      stars: r.stars,
      origin: isFlip ? 'FLIP' : 'RECRUIT',
      signedYear: nextYear,
      hometown: r.hometown,
      offenseDelta: r.offenseDelta,
      defenseDelta: r.defenseDelta,
      note: r.scoutNote,
    };
  });

  const incomingTransfer: CfbRosterPlayer[] = selectedTransfer
    ? [
        {
          id: selectedTransfer.id,
          name: selectedTransfer.name,
          position: selectedTransfer.position,
          side: selectedTransfer.side,
          number: pickJerseyNumber(
            selectedTransfer.position,
            `${selectedTransfer.id}-${selectedTransfer.name}`
          ),
          classYear: selectedTransfer.classYear === 'JR' ? 'JR' : 'SR',
          stars: 5,
          origin: 'TRANSFER_PORTAL',
          signedYear: nextYear,
          previousSchool: selectedTransfer.originSchool,
          offenseDelta: selectedTransfer.offenseDelta,
          defenseDelta: selectedTransfer.defenseDelta,
          note: selectedTransfer.scoutNote,
        },
      ]
    : [];

  const nextUserRoster: CfbRosterPlayer[] = [
    ...incomingTransfer,
    ...incomingRecruits,
    ...returningRoster,
  ];
  const nextGraduatedAlumni: CfbRosterPlayer[] = [
    ...newlyGraduated,
    ...prevAlumni,
  ];

  const prevCoord = season.coordinator ?? createInitialCoordinatorState('HC');
  const prevRole = getEffectiveCoachRole(prevCoord);
  const updatedRep = prevCoord.lastSeasonEval?.newReputation ?? prevCoord.reputation;
  const isExternalPromotion = Boolean(
    promoteToHcTeamId && promoteToHcTeamId !== season.userTeamId
  );
  const targetSchoolId = promoteToHcTeamId ?? season.userTeamId;

  const nextCoordinator: CoordinatorCareerState = isCoordinatorRole(prevRole)
    ? promoteToHcTeamId
      ? {
          role: 'HC',
          reputation: Math.max(updatedRep, 70),
          seasonsAsCoordinator: prevCoord.seasonsAsCoordinator + 1,
          promotedYear: nextYear,
          promotedFromRole: prevRole,
          weeklyGameplan: null,
          weeklyStaffMeeting: null,
          lastSeasonEval: null,
        }
      : {
          role: prevRole,
          reputation: updatedRep,
          seasonsAsCoordinator: prevCoord.seasonsAsCoordinator + 1,
          promotedYear: null,
          promotedFromRole: null,
          weeklyGameplan: null,
          weeklyStaffMeeting: null,
          lastSeasonEval: null,
        }
    : {
        ...prevCoord,
        weeklyGameplan: null,
        weeklyStaffMeeting: null,
        lastSeasonEval: null,
      };

  return createCfbDynastySeason(targetSchoolId, rng, {
    seasonYear: nextYear,
    difficulty: season.difficulty,
    existingRatings: nextRatings,
    existingCareer: nextCareer,
    existingPerks: isExternalPromotion ? createEmptyPerks() : mergedPerks,
    existingFanSupport: isExternalPromotion
      ? INITIAL_FAN_SUPPORT
      : clampGauge(Math.round(season.fanSupport * 0.85 + 10)),
    existingOwnerTrust: isExternalPromotion
      ? INITIAL_OWNER_TRUST
      : clampGauge(Math.round(season.ownerTrust * 0.85 + 10)),
    existingRoster: isExternalPromotion ? undefined : nextUserRoster,
    existingAlumni: isExternalPromotion ? [] : nextGraduatedAlumni,
    existingCoordinator: nextCoordinator,
  });
}

export function simulateRemainingCfbRegularSeason(
  season: CfbDynastyState,
  rng: RngFn = Math.random
): CfbDynastyState {
  let cur = season;
  let guard = 0;
  while (cur.currentWeek <= cur.totalWeeks && guard < 16) {
    cur = resolveCfbSeasonWeek(cur, undefined, rng);
    guard += 1;
  }
  return cur;
}

export function dismissCfbFieldStorming(
  season: CfbDynastyState
): CfbDynastyState {
  if (!season.pendingFieldStorming) return season;
  return {
    ...season,
    pendingFieldStorming: null,
  };
}

export function setCfbDifficulty(
  season: CfbDynastyState,
  difficulty: GameDifficulty
): CfbDynastyState {
  return {
    ...season,
    difficulty,
  };
}

export function applyCfbWeeklyRpgChoice(
  season: CfbDynastyState,
  choice: WeeklyRpgChoice
): CfbDynastyState {
  return {
    ...season,
    weeklyBuff: {
      ...choice.buff,
      week: season.currentWeek,
    },
    weeklyChoiceResolvedWeek: season.currentWeek,
  };
}

export function dismissCfbPrologue(
  season: CfbDynastyState
): CfbDynastyState {
  return {
    ...season,
    prologueDismissed: true,
  };
}


