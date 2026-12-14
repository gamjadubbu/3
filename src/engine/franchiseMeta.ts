import { NFL_TEAMS, getTeamById, type NFLTeam } from '../data/nflTeams';
import {
  DRAFT_PROSPECT_POOLS,
  FREE_AGENT_POOLS,
  getPlayerEraBucket,
  type DraftProspectTemplate,
  type FreeAgentTemplate,
} from '../data/nflPlayersPool';
import type { CoachJobOffer, CoachProfile } from './coachChronicle';
import type { OffseasonTurnoverReport } from './offseasonRebalance';
import type { FranchiseTeamPerks } from './types';
import type { RngFn } from './simulator';
import type { LeagueChronicleEntry } from './rivalryAndChronicle';
import type {
  JerseyRetirementCeremonyEvent,
  RetiredLegendRecord,
} from './keyPlayers';

export interface TeamRatingPair {
  offenseRating: number;
  defenseRating: number;
}

export type TeamRatingsMap = Record<string, TeamRatingPair>;

export type ScorigamiTier =
  | 'NORMAL'
  | 'UNCOMMON'
  | 'RARE'
  | 'SPECIAL'
  | 'LEGENDARY';

export const SCORIGAMI_TIERS: ScorigamiTier[] = [
  'NORMAL',
  'UNCOMMON',
  'RARE',
  'SPECIAL',
  'LEGENDARY',
];

export interface ScorigamiTierMeta {
  tier: ScorigamiTier;
  rank: number;
  labelKo: string;
  labelEn: string;
  description: string;
  cellColor: string; // solid hex for matrix cell fill
  badgeClass: string;
  cardBorderClass: string;
  swatchClass: string;
}

export const SCORIGAMI_TIER_META: Record<ScorigamiTier, ScorigamiTierMeta> = {
  NORMAL: {
    tier: 'NORMAL',
    rank: 1,
    labelKo: '노말',
    labelEn: 'NORMAL',
    description: 'NFL에서 자주 등장하는 대표 스코어 (예: 20-17, 24-21, 27-20)',
    cellColor: '#10B981',
    badgeClass: 'bg-emerald-500/20 border-emerald-400/60 text-emerald-200',
    cardBorderClass: 'border-emerald-500/35',
    swatchClass: 'bg-emerald-500',
  },
  UNCOMMON: {
    tier: 'UNCOMMON',
    rank: 2,
    labelKo: '언커먼',
    labelEn: 'UNCOMMON',
    description: 'TD·FG 표준 조합 중 다소 덜 흔한 점수 (예: 33-16, 26-10)',
    cellColor: '#38BDF8',
    badgeClass: 'bg-sky-500/20 border-sky-400/60 text-sky-200',
    cardBorderClass: 'border-sky-500/40',
    swatchClass: 'bg-sky-400',
  },
  RARE: {
    tier: 'RARE',
    rank: 3,
    labelKo: '레어',
    labelEn: 'RARE',
    description: '비정형 득점(8, 12, 15, 18, 22, 25, 29점 등) 또는 38+ 다득점',
    cellColor: '#A78BFA',
    badgeClass: 'bg-violet-500/25 border-violet-400/70 text-violet-200',
    cardBorderClass: 'border-violet-400/50',
    swatchClass: 'bg-violet-400',
  },
  SPECIAL: {
    tier: 'SPECIAL',
    rank: 4,
    labelKo: '스페셜',
    labelEn: 'SPECIAL',
    description: '42+ 초다득점, 11점/세이프티 포함 특이 점수, 희귀 무승부',
    cellColor: '#FBBF24',
    badgeClass: 'bg-amber-500/25 border-amber-400/75 text-amber-200',
    cardBorderClass: 'border-amber-400/60',
    swatchClass: 'bg-amber-400',
  },
  LEGENDARY: {
    tier: 'LEGENDARY',
    rank: 5,
    labelKo: '레전더리',
    labelEn: 'LEGENDARY',
    description: '4-2, 39-38 난타전, 47+ 폭격, 양 팀 동시 비정형 점수 등 극희귀',
    cellColor: '#E879F9',
    badgeClass:
      'bg-fuchsia-500/30 border-fuchsia-400/80 text-fuchsia-100 shadow-[0_0_12px_rgba(232,121,249,0.45)]',
    cardBorderClass:
      'border-fuchsia-400/75 shadow-[0_0_14px_rgba(232,121,249,0.25)]',
    swatchClass: 'bg-fuchsia-400',
  },
};

export interface ScorigamiEntry {
  id: string;
  scoreKey: string; // normalized "high-low", e.g. "39-38", "29-11"
  winnerScore: number;
  loserScore: number;
  seasonYear: number;
  stageLabel: string; // e.g. "WK 6", "WC", "SB LX"
  homeTeamId: string;
  awayTeamId: string;
  homeScore: number;
  awayScore: number;
  isUserGame: boolean;
  rarity: 'HISTORIC_RARE' | 'SESSION_FIRST';
  tier: ScorigamiTier;
}

export interface LombardiTrophyRecord {
  seasonYear: number;
  teamId: string;
  opponentId: string;
  score: string;
  mvpName: string;
  record: string;
}

export interface SeasonSummaryRecord {
  seasonYear: number;
  teamId: string;
  wins: number;
  losses: number;
  ties: number;
  madePlayoffs: boolean;
  playoffResult: string;
  championTeamId: string;
}

export interface CollegeCareerSummary {
  schoolId: string;
  schoolName: string;
  schoolAbbr: string;
  primaryColor: string;
  secondaryColor: string;
  conferenceShort: string;
  seasonsCoached: number;
  totalWins: number;
  totalLosses: number;
  confChampionships: number;
  cfpAppearances: number;
  nationalChampionships: number;
  heismanWinners: number;
  lastSeasonYear: number;
}

export interface CoachCareerStats {
  seasonsCompleted: number;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  playoffAppearances: number;
  superBowlWins: number;
  lombardiTrophies: LombardiTrophyRecord[];
  seasonHistory: SeasonSummaryRecord[];
  scorigamis: ScorigamiEntry[];
  seenScoreKeys: string[];
  scoreCounts: Record<string, number>;
  seenOffseasonPlayers?: string[];
  coachProfile?: CoachProfile;
  coyAwardsCount?: number;
  coyAwardYears?: number[];
  leagueChronicle?: LeagueChronicleEntry[];
  retiredLegends?: RetiredLegendRecord[];
  collegeCareerSummary?: CollegeCareerSummary;
}

export type TradeDeadlineChoice =
  | { type: 'BUYER'; target: 'OFF' | 'DEF' }
  | { type: 'SELLER'; target: 'OFF' | 'DEF' }
  | { type: 'PASS' };

export interface TradeDeadlineSummary {
  choice: TradeDeadlineChoice['type'];
  target?: 'OFF' | 'DEF';
  headline: string;
  detail: string;
}

export interface OffseasonCardPerk {
  deepPassBonus?: number;
  sackReduction?: number;
  fgBonus?: number;
  label: string;
}

export interface DraftProspectCard {
  id: string;
  name: string;
  position: string;
  archetype: string;
  college: string;
  tagline: string;
  offenseDelta: number;
  defenseDelta: number;
  perk?: OffseasonCardPerk;
}

export interface FreeAgentCard {
  id: string;
  name: string;
  position: string;
  archetype: string;
  age: number;
  cost: number; // Out of 100 PT budget
  tagline: string;
  offenseDelta: number;
  defenseDelta: number;
  perk?: OffseasonCardPerk;
}

export interface OffseasonSeasonVerdict {
  headline: string;
  comment: string;
  tone: 'LEGEND' | 'POSITIVE' | 'MIXED' | 'DANGER';
  isFired: boolean;
  finalFanSupport: number;
  finalOwnerTrust: number;
}

export interface OffseasonState {
  fromSeasonYear: number;
  draftSlot: number; // 1..32 (reverse order of finish)
  totalFirstRoundPicks: number; // 0 (Buyer), 1 (Pass), 2 (Seller)
  draftRounds: DraftProspectCard[][]; // 1 array of 5 real-name prospects per pick owned
  freeAgents: FreeAgentCard[]; // 5 real-name free agents
  faBudget: number;
  tradePickNote: string;
  jobOffers?: CoachJobOffer[];
  turnoverReport?: OffseasonTurnoverReport;
  ownerFiringWarning?: boolean;
  seasonVerdict?: OffseasonSeasonVerdict;
  latePickDowngraded?: boolean;
  jerseyRetirements?: JerseyRetirementCeremonyEvent[];
}

export interface OffseasonMoverSummary {
  teamId: string;
  offDelta: number;
  defDelta: number;
  totalDelta: number;
}

export function createEmptyPerks(): FranchiseTeamPerks {
  return {
    deepPassBonus: 0,
    sackReduction: 0,
    fgBonus: 0,
    labels: [],
  };
}

export function createInitialTeamRatings(): TeamRatingsMap {
  const map: TeamRatingsMap = {};
  for (const t of NFL_TEAMS) {
    map[t.id] = {
      offenseRating: t.offenseRating,
      defenseRating: t.defenseRating,
    };
  }
  return map;
}

export function getTeamWithRatings(
  teamId: string,
  ratings?: TeamRatingsMap
): NFLTeam {
  const base = getTeamById(teamId);
  const override = ratings?.[teamId];
  if (!override) return base;
  return {
    ...base,
    offenseRating: override.offenseRating,
    defenseRating: override.defenseRating,
  };
}

export function createInitialCareerStats(): CoachCareerStats {
  return {
    seasonsCompleted: 0,
    totalWins: 0,
    totalLosses: 0,
    totalTies: 0,
    playoffAppearances: 0,
    superBowlWins: 0,
    lombardiTrophies: [],
    seasonHistory: [],
    scorigamis: [],
    seenScoreKeys: [],
    scoreCounts: {},
    seenOffseasonPlayers: [],
  };
}

/**
 * Most common historical NFL final scores (high-low).
 * Any final score outside this set (or with rare NFL score digits like 11, 4-2, 39-38)
 * that has not occurred yet in the current franchise session triggers 🚨 SCORIGAMI!
 */
export const COMMON_NFL_SCORES = new Set<string>([
  // Top historical NFL final scores (pure standard 7/3 combinations)
  '20-17', '27-24', '24-21', '17-14', '24-17', '21-17', '23-20', '27-20',
  '31-24', '28-21', '17-10', '20-10', '24-10', '14-10', '13-10', '16-13',
  '27-17', '31-17', '34-24', '28-14', '24-14', '21-14', '21-10', '20-13',
  '23-17', '27-14', '30-24', '30-27', '31-28', '34-31', '28-24', '24-20',
  '27-21', '17-13', '19-16', '20-14', '23-14', '26-23', '17-7', '24-7',
  '21-7', '14-7', '10-7', '20-16', '26-20', '27-10', '31-21', '34-21',
  '35-28', '38-31', '24-13', '27-13', '30-17', '31-20', '28-17', '30-20',
  '27-23', '24-23', '34-27', '31-27', '21-20', '17-16', '20-19', '23-16',
  '27-16', '28-20', '24-16', '30-13', '31-14', '34-17', '35-24', '34-20',
  '24-19', '27-19', '21-13', '23-13', '16-10', '19-13', '26-17', '26-14',
  '23-10', '20-7', '24-3', '27-3', '21-3', '17-3', '20-3', '14-3', '13-3',
  '10-3', '17-0', '24-0', '21-0', '27-0', '14-0', '10-0', '13-0', '20-0',
  '28-0', '31-0', '31-10', '34-14', '35-17', '35-21', '38-24', '38-28',
  '38-21', '38-17', '38-14', '31-13', '28-10', '28-13', '30-21', '30-14',
  '30-10', '30-7', '31-7', '34-10', '34-13', '34-7', '35-14', '35-10',
  '27-7', '28-7', '23-7', '26-24', '23-21', '21-19', '28-27', '31-30',
  '34-30', '35-31', '27-27', '24-24', '20-20', '17-17', '21-21', '23-23',
  '30-23', '31-23', '34-23', '28-23', '34-28', '23-19', '26-19', '19-17',
  '19-14', '19-10', '16-14', '16-7', '14-13', '13-7', '13-6', '17-6',
  '20-6', '21-6', '24-6', '27-6', '21-16', '28-16', '31-16', '30-16',
  '26-16', '26-13', '26-10', '33-20', '33-17', '33-24', '33-27', '37-20',
  '37-24', '37-17', '37-27', '37-34', '17-9', '20-9', '24-9', '27-9',
  '16-9', '13-9', '9-6', '7-3',
]);

const RARE_NFL_SCORE_NUMS = new Set([
  2, 4, 5, 8, 11, 12, 15, 18, 22, 25, 29, 32, 36, 39, 40, 41, 42, 43, 44, 45,
  46, 47, 48, 49, 50,
]);

export function formatNormalizedScoreKey(scoreA: number, scoreB: number): string {
  const high = Math.max(scoreA, scoreB);
  const low = Math.min(scoreA, scoreB);
  return `${high}-${low}`;
}

const QUIRKY_SCORE_NUMS = new Set([2, 4, 5, 8, 11, 12, 15, 18, 22, 25, 29, 32, 36, 39]);

/**
 * Classifies any NFL final score into 5 distinct rarity tiers:
 * 1. NORMAL     - Common historical NFL final scores (e.g. 20-17, 24-21, 27-20)
 * 2. UNCOMMON   - Standard TD(7)/FG(3) multiples outside the top common list
 * 3. RARE       - Non-standard scoring digits (8, 12, 15, 18, 22, 25, 29, 32, 36, 39) or 40+ high scoring
 * 4. SPECIAL    - 42+ points, 11-pt or safety-driven odd scores, big shootouts (36-32+), rare ties
 * 5. LEGENDARY  - Mythical Scorigami territory (4-2, 39-38+, 47+ explosion, ultra-low oddities, double-quirky)
 */
export function classifyScorigamiTier(
  scoreA: number,
  scoreB: number
): ScorigamiTier {
  const high = Math.max(scoreA, scoreB);
  const low = Math.min(scoreA, scoreB);
  const key = `${high}-${low}`;

  // Tier 5: LEGENDARY
  if (
    (high === 4 && low === 2) ||
    (high === 6 && low === 4) ||
    (high <= 8 && low > 0 && low !== 3 && low !== 6 && low !== 7) ||
    (high <= 7 && low === 2) ||
    (high >= 47) ||
    (high >= 39 && low >= 37) ||
    (high >= 44 && low >= 28) ||
    ((high === 11 || low === 11) && (QUIRKY_SCORE_NUMS.has(high) && QUIRKY_SCORE_NUMS.has(low))) ||
    (QUIRKY_SCORE_NUMS.has(high) && QUIRKY_SCORE_NUMS.has(low) && (low <= 11 || high >= 32))
  ) {
    return 'LEGENDARY';
  }

  // Tier 4: SPECIAL
  if (
    high >= 42 ||
    (high >= 36 && low >= 32) ||
    high === 11 ||
    low === 11 ||
    high === 2 ||
    high === 4 ||
    high === 5 ||
    low === 2 ||
    low === 4 ||
    low === 5 ||
    (high === low && (high >= 28 || high <= 13)) ||
    (QUIRKY_SCORE_NUMS.has(high) && QUIRKY_SCORE_NUMS.has(low))
  ) {
    return 'SPECIAL';
  }

  // Tier 1: NORMAL (Top common NFL scores)
  if (COMMON_NFL_SCORES.has(key)) {
    return 'NORMAL';
  }

  // Tier 3: RARE (Contains quirky/unusual scoring digits or 40+ high scoring / big shutouts)
  if (
    RARE_NFL_SCORE_NUMS.has(high) ||
    RARE_NFL_SCORE_NUMS.has(low) ||
    high >= 40 ||
    low >= 31 ||
    (low === 0 && high >= 34)
  ) {
    return 'RARE';
  }

  // Tier 2: UNCOMMON (Remaining standard TD/FG multiples)
  return 'UNCOMMON';
}

export function isHistoricRareScore(scoreA: number, scoreB: number): boolean {
  const tier = classifyScorigamiTier(scoreA, scoreB);
  return tier === 'SPECIAL' || tier === 'LEGENDARY';
}

export function checkScorigami(
  seenScoreKeys: string[],
  homeScore: number,
  awayScore: number
): {
  isScorigami: boolean;
  scoreKey: string;
  winnerScore: number;
  loserScore: number;
  tier: ScorigamiTier;
  rarity: 'HISTORIC_RARE' | 'SESSION_FIRST';
} {
  const winnerScore = Math.max(homeScore, awayScore);
  const loserScore = Math.min(homeScore, awayScore);
  const scoreKey = `${winnerScore}-${loserScore}`;
  const alreadySeen = seenScoreKeys.includes(scoreKey);
  const tier = classifyScorigamiTier(homeScore, awayScore);
  const historicRare = tier === 'SPECIAL' || tier === 'LEGENDARY';

  if (alreadySeen) {
    return {
      isScorigami: false,
      scoreKey,
      winnerScore,
      loserScore,
      tier,
      rarity: historicRare ? 'HISTORIC_RARE' : 'SESSION_FIRST',
    };
  }

  return {
    isScorigami: true,
    scoreKey,
    winnerScore,
    loserScore,
    tier,
    rarity: historicRare ? 'HISTORIC_RARE' : 'SESSION_FIRST',
  };
}

function clampRating(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, Math.round(val)));
}

export interface BuildOffseasonOptions {
  excludePlayerNames?: string[];
  jobOffers?: CoachJobOffer[];
  turnoverReport?: OffseasonTurnoverReport;
  ownerFiringWarning?: boolean;
  seasonVerdict?: OffseasonSeasonVerdict;
  latePickDowngraded?: boolean;
  jerseyRetirements?: JerseyRetirementCeremonyEvent[];
}

function pickDiverseDraftClass(
  pool: DraftProspectTemplate[],
  usedNames: Set<string>,
  count: number,
  rng: RngFn
): DraftProspectTemplate[] {
  const shuffle = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const freshPool = shuffle(pool.filter((p) => !usedNames.has(p.name)));
  const fallbackPool = shuffle(pool.filter((p) => usedNames.has(p.name)));
  const ordered = [...freshPool, ...fallbackPool];

  const picked: DraftProspectTemplate[] = [];
  const usedPos = new Set<string>();
  const pickedNames = new Set<string>();

  const tryPick = (
    predicate: (item: DraftProspectTemplate) => boolean,
    requireUniquePos: boolean
  ) => {
    const found = ordered.find(
      (item) =>
        !pickedNames.has(item.name) &&
        (!requireUniquePos || !usedPos.has(item.position)) &&
        predicate(item)
    );
    if (found) {
      picked.push(found);
      pickedNames.add(found.name);
      usedPos.add(found.position);
      usedNames.add(found.name);
      return true;
    }
    return false;
  };

  // Guarantee balanced class: at least 2 OFF & 2 DEF with unique positions
  tryPick((p) => p.offenseDelta > 0, true);
  tryPick((p) => p.defenseDelta > 0, true);
  tryPick((p) => p.offenseDelta > 0, true);
  tryPick((p) => p.defenseDelta > 0, true);

  // Fill remaining slot(s) up to count (5) with unique positions first
  while (picked.length < count) {
    if (!tryPick(() => true, true)) {
      if (!tryPick(() => true, false)) break;
    }
  }

  return shuffle(picked);
}

function pickDiverseFreeAgents(
  pool: FreeAgentTemplate[],
  usedNames: Set<string>,
  count: number,
  rng: RngFn
): FreeAgentTemplate[] {
  const shuffle = <T,>(items: T[]): T[] => {
    const arr = [...items];
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  };

  const freshPool = shuffle(pool.filter((p) => !usedNames.has(p.name)));
  const fallbackPool = shuffle(pool.filter((p) => usedNames.has(p.name)));
  const ordered = [...freshPool, ...fallbackPool];

  const picked: FreeAgentTemplate[] = [];
  const usedPos = new Set<string>();
  const pickedNames = new Set<string>();

  const tryPick = (
    predicate: (item: FreeAgentTemplate) => boolean,
    requireUniquePos: boolean
  ) => {
    const found = ordered.find(
      (item) =>
        !pickedNames.has(item.name) &&
        (!requireUniquePos || !usedPos.has(item.position)) &&
        predicate(item)
    );
    if (found) {
      picked.push(found);
      pickedNames.add(found.name);
      usedPos.add(found.position);
      usedNames.add(found.name);
      return true;
    }
    return false;
  };

  // Balanced FA class: 1 affordable (<=45), 1 OFF, 1 DEF, 1 K/ST or affordable (<=50), + 1 wildcard
  tryPick((p) => p.cost <= 45, true);
  tryPick((p) => p.offenseDelta > 0, true);
  tryPick((p) => p.defenseDelta > 0, true);
  tryPick((p) => p.position === 'K' || p.cost <= 50, true);

  while (picked.length < count) {
    if (!tryPick(() => true, true)) {
      if (!tryPick(() => true, false)) break;
    }
  }

  return shuffle(picked);
}

export function buildOffseasonDraftAndFa(
  fromSeasonYear: number,
  draftSlot: number,
  totalFirstRoundPicks: number,
  tradePickNote: string,
  rng: RngFn = Math.random,
  options?: BuildOffseasonOptions
): OffseasonState {
  const targetYear = fromSeasonYear + 1;
  const eraBucket = getPlayerEraBucket(targetYear);
  const draftPool = DRAFT_PROSPECT_POOLS[eraBucket];
  const faPool = FREE_AGENT_POOLS[eraBucket];

  const usedDraftNames = new Set<string>(options?.excludePlayerNames ?? []);
  const draftRounds: DraftProspectCard[][] = [];

  for (let roundIdx = 0; roundIdx < totalFirstRoundPicks; roundIdx++) {
    const selected = pickDiverseDraftClass(draftPool, usedDraftNames, 5, rng);
    draftRounds.push(
      selected.map((tpl, idx) => ({
        ...tpl,
        id: `draft-${targetYear}-p${roundIdx + 1}-${idx}`,
      }))
    );
  }

  const usedFaNames = new Set<string>(options?.excludePlayerNames ?? []);
  const selectedFas = pickDiverseFreeAgents(faPool, usedFaNames, 5, rng);
  const freeAgents: FreeAgentCard[] = selectedFas.map((tpl, idx) => ({
    ...tpl,
    id: `fa-${targetYear}-${idx}`,
  }));

  return {
    fromSeasonYear,
    draftSlot,
    totalFirstRoundPicks,
    draftRounds,
    freeAgents,
    faBudget: 100,
    tradePickNote,
    jobOffers: options?.jobOffers ?? [],
    turnoverReport: options?.turnoverReport,
    ownerFiringWarning: options?.ownerFiringWarning ?? false,
    seasonVerdict: options?.seasonVerdict,
    latePickDowngraded: options?.latePickDowngraded ?? false,
    jerseyRetirements: options?.jerseyRetirements ?? [],
  };
}

/**
 * Fluctuates all 31 AI teams' OFF and DEF ratings organically (-4 to +5, clamped 74..94)
 * between seasons so new contenders and dark horses emerge every year.
 */
export function fluctuateAiTeamRatings(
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

    // Mild mean-reversion + organic volatility (-4 to +5)
    const meanRevOff = prev.offenseRating >= 90 ? -1 : prev.offenseRating <= 77 ? 1 : 0;
    const meanRevDef = prev.defenseRating >= 90 ? -1 : prev.defenseRating <= 77 ? 1 : 0;

    const rawOffDelta = Math.floor(rng() * 10) - 4 + meanRevOff; // ~ -4..+5
    const rawDefDelta = Math.floor(rng() * 10) - 4 + meanRevDef;

    const nextOff = clampRating(prev.offenseRating + rawOffDelta, 74, 94);
    const nextDef = clampRating(prev.defenseRating + rawDefDelta, 74, 94);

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

export function mergePerks(
  base: FranchiseTeamPerks,
  additions: (OffseasonCardPerk | undefined)[]
): FranchiseTeamPerks {
  let deepPassBonus = base.deepPassBonus;
  let sackReduction = base.sackReduction;
  let fgBonus = base.fgBonus;
  const labels = [...base.labels];

  for (const perk of additions) {
    if (!perk) continue;
    if (perk.deepPassBonus) {
      deepPassBonus = Math.min(0.18, Number((deepPassBonus + perk.deepPassBonus).toFixed(3)));
    }
    if (perk.sackReduction) {
      sackReduction = Math.min(0.55, Number((sackReduction + perk.sackReduction).toFixed(3)));
    }
    if (perk.fgBonus) {
      fgBonus = Math.min(15, fgBonus + perk.fgBonus);
    }
    if (perk.label && !labels.includes(perk.label)) {
      labels.push(perk.label);
    }
  }

  return {
    deepPassBonus,
    sackReduction,
    fgBonus,
    labels,
  };
}
