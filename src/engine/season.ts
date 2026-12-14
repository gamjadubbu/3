import {
  CONFERENCES,
  DIVISIONS,
  NFL_TEAMS,
  type Conference,
  type Division,
  type NFLTeam,
} from '../data/nflTeams';
import {
  HISTORICAL_START_YEAR,
  MODERN_START_YEAR,
  createHistorical1966Ratings,
  getActiveTeamsForYear,
  getEraRulesForYear,
  getHistoricalEventsForYear,
  resolveTeamForYear,
  type HistoricalEraRules,
  type HistoricalSeasonEvent,
  type SeasonEraMode,
} from '../data/nflHistory';
import type {
  BoxScoreSnapshot,
  FranchiseTeamPerks,
  TeamMatchStats,
} from './types';
import type { RngFn } from './simulator';
import type { PostseasonState } from './playoffs';
import { computeQuickSimTierGapEdge } from './tierGapBonus';
import {
  buildOffseasonDraftAndFa,
  checkScorigami,
  createEmptyPerks,
  createInitialCareerStats,
  createInitialTeamRatings,
  getTeamWithRatings,
  mergePerks,
  type CoachCareerStats,
  type DraftProspectCard,
  type FreeAgentCard,
  type OffseasonMoverSummary,
  type OffseasonState,
  type ScorigamiEntry,
  type ScorigamiTier,
  type TeamRatingsMap,
  type TradeDeadlineChoice,
  type TradeDeadlineSummary,
} from './franchiseMeta';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  createInitialCoachProfile,
  generateCoachingCarouselOffers,
  type CoachProfile,
  type WeeklyCoachingBuff,
  type WeeklyRpgChoice,
} from './coachChronicle';
import {
  INITIAL_FAN_SUPPORT,
  INITIAL_OWNER_TRUST,
  OWNER_FIRING_THRESHOLD,
  applyGameResultToFanOwner,
  buildSeasonEndFanOwnerVerdict,
  clampGauge,
  getFanHomeAdvantageEffect,
  type FanOwnerUpdateResult,
  type PressChallengeBet,
  type PressEventChoice,
} from './fanOwnerSystem';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_PROFILES,
  type GameDifficulty,
} from './difficultyAndRecognition';
import {
  applyLatePickDraftDowngrade,
  applySoftCapGain,
  generateOffseasonTurnoverReport,
  rebalanceLeagueRatingsWithMeanReversion,
} from './offseasonRebalance';
import {
  advanceInjuriesAfterWeek,
  getInjuryOvrPenalties,
  rollSimWeekInjury,
  type InjuredStarter,
  type InjuryWeeklyDecision,
} from './halftimeAndInjury';
import {
  detectDivisionSweepNemeses,
  extractCoachingTreeFromOffseason,
  getOpponentMatchupNarrative,
  mergeCoachingTree,
  mergeNemesisRecords,
  type CoachingTreeEntry,
  type NemesisRecord,
} from './rivalryAndChronicle';
import {
  accumulateKeyPlayersFromGame,
  appendLegendsToSharedArchive,
  createInitialKeyPlayers,
  evaluateOffseasonKeyPlayerRetirements,
  type FranchiseKeyPlayer,
  type JerseyRetirementCeremonyEvent,
} from './keyPlayers';
import {
  applyOffseasonToNflRoster,
  applyTradeDeadlineToNflRoster,
  buildInitialNflUserRoster,
  ensureNflUserRoster,
  type NflRosterPlayer,
} from './nflRoster';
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

export interface HeadToHeadRecord {
  wins: number;
  losses: number;
  ties: number;
}

export interface ScheduledGame {
  id: string;
  week: number; // 1..18
  homeTeamId: string;
  awayTeamId: string;
  isDivisionGame: boolean;
  played: boolean;
  homeScore: number;
  awayScore: number;
  boxScore: BoxScoreSnapshot | null;
  isScorigami?: boolean;
  scorigamiTier?: ScorigamiTier;
}

export interface WeekSchedule {
  week: number; // 1..18
  games: ScheduledGame[];
  byeTeamIds: string[];
}

export interface TeamStanding {
  team: NFLTeam;
  wins: number;
  losses: number;
  ties: number;
  winPct: number;
  pointsFor: number;
  pointsAgainst: number;
  pointDiff: number;
  divWins: number;
  divLosses: number;
  divTies: number;
  confWins: number;
  confLosses: number;
  confTies: number;
  headToHead: Record<string, HeadToHeadRecord>;
  streak: string; // e.g. "W3", "L1", "T1", "-"
  gamesPlayed: number;
}

export interface PlayoffSeedEntry {
  seed: number; // 1..7 for playoff teams, 8..16 for hunt/eliminated
  standing: TeamStanding;
  isDivisionLeader: boolean;
  status: 'BYE' | 'DIV_LEADER' | 'WILD_CARD' | 'IN_THE_HUNT' | 'OUT';
}

export interface FranchiseSeasonState {
  mode: SeasonEraMode;
  seasonYear: number;
  userTeamId: string;
  activeTeamIds: string[];
  gamesPerTeam: number;
  totalWeeks: number;
  currentWeek: number; // 1..totalWeeks, or totalWeeks + 1 when regular season is complete
  weeks: WeekSchedule[];
  postseason: PostseasonState | null;
  teamRatings: TeamRatingsMap;
  userPerks: FranchiseTeamPerks;
  tradeDeadlineResolved: boolean;
  tradeDeadlineSummary: TradeDeadlineSummary | null;
  nextDraftPickCount: number; // 0 (Buyer), 1 (Pass), 2 (Seller)
  career: CoachCareerStats;
  offseason: OffseasonState | null;
  lastOffseasonMovers: OffseasonMoverSummary[];
  eraEvents: HistoricalSeasonEvent[];
  eraChronicleDismissed: boolean;
  weeklyBuff?: WeeklyCoachingBuff | null;
  resolvedWeeklyEventWeeks?: number[];
  prologueDismissed?: boolean;
  retirementAdviceDismissedYear?: number | null;
  fanSupport?: number;
  ownerTrust?: number;
  difficulty?: GameDifficulty;
  resolvedPressEventWeeks?: number[];
  pressChallengeBet?: PressChallengeBet | null;
  lastFanOwnerUpdate?: FanOwnerUpdateResult | null;
  activeInjuries?: InjuredStarter[];
  lastInjurySummary?: string | null;
  nemesisList?: NemesisRecord[];
  coachingTree?: CoachingTreeEntry[];
  keyPlayers?: FranchiseKeyPlayer[];
  userRoster?: NflRosterPlayer[];
  departedPlayers?: NflRosterPlayer[];
  coordinator?: CoordinatorCareerState;
}

export function ensureSeasonKeyPlayers(
  season: FranchiseSeasonState
): FranchiseKeyPlayer[] {
  if (season.keyPlayers && season.keyPlayers.length === 3) {
    return season.keyPlayers;
  }
  return createInitialKeyPlayers(
    season.userTeamId,
    season.seasonYear,
    season.mode ?? 'modern'
  );
}

export function applyInjuryWeeklyDecision(
  season: FranchiseSeasonState,
  injuryId: string,
  decision: InjuryWeeklyDecision
): FranchiseSeasonState {
  const nextInjuries = (season.activeInjuries ?? []).map((inj) =>
    inj.id === injuryId ? { ...inj, decisionThisWeek: decision } : inj
  );
  return {
    ...season,
    activeInjuries: nextInjuries,
  };
}

export function mergeLiveMatchInjuries(
  season: FranchiseSeasonState,
  newInjuries: InjuredStarter[]
): FranchiseSeasonState {
  if (!newInjuries || newInjuries.length === 0) return season;
  const existing = season.activeInjuries ?? [];
  const occupied = new Set(existing.map((i) => i.position));
  const additions = newInjuries.filter((i) => !occupied.has(i.position));
  if (additions.length === 0) return season;
  return {
    ...season,
    activeInjuries: [...existing, ...additions].slice(0, 2),
  };
}

export function getSeasonEraRules(
  season: Pick<FranchiseSeasonState, 'seasonYear' | 'mode' | 'activeTeamIds'>
): HistoricalEraRules {
  return getEraRulesForYear(
    season.seasonYear,
    season.mode ?? 'modern',
    season.activeTeamIds?.length
  );
}

export function getSeasonTeam(
  season: Pick<FranchiseSeasonState, 'teamRatings'> &
    Partial<Pick<FranchiseSeasonState, 'seasonYear' | 'mode'>>,
  teamId: string
): NFLTeam {
  const mode = season.mode ?? 'modern';
  if (mode === 'historical' && season.seasonYear !== undefined) {
    const resolved = resolveTeamForYear(teamId, season.seasonYear, 'historical');
    const override = season.teamRatings?.[teamId];
    if (!override) return resolved;
    return {
      ...resolved,
      offenseRating: override.offenseRating,
      defenseRating: override.defenseRating,
    };
  }
  return getTeamWithRatings(teamId, season.teamRatings);
}

interface RawPair {
  homeTeamId: string;
  awayTeamId: string;
  isDivisionGame: boolean;
}

function getDivisionTeams(conf: Conference, div: Division): NFLTeam[] {
  return NFL_TEAMS.filter((t) => t.conference === conf && t.division === div);
}

function shuffleWithRng<T>(arr: T[], rng: RngFn): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Generates an airtight 18-week, 272-game NFL regular season schedule:
 * - Every one of the 32 teams plays EXACTLY 17 games + 1 Bye Week (distributed across Weeks 5–12)
 * - Every team plays each of its 3 division rivals TWICE (1 Home, 1 Away = 6 division games)
 * - Plus 11 non-division games (4 in-conf paired div, 4 cross-conf paired div, 2 in-conf same-slot, 1 cross-conf 17th game)
 * - Zero double-bookings in any week!
 */
export function generateRegularSeasonSchedule(
  rng: RngFn = Math.random
): WeekSchedule[] {
  // 8 divisions in canonical order: 0..3 = AFC (E,N,S,W), 4..7 = NFC (E,N,S,W)
  const divBuckets: NFLTeam[][] = [];
  for (const conf of CONFERENCES) {
    for (const div of DIVISIONS) {
      divBuckets.push(getDivisionTeams(conf, div));
    }
  }

  // 1. 6 Intra-Division Rounds (3 rivals x Home & Away = 6 games/team)
  // Round pairs for 4 teams [0,1,2,3]
  const divLegDefs: [number, number][][] = [
    [[0, 1], [2, 3]],
    [[0, 2], [1, 3]],
    [[0, 3], [1, 2]],
    [[1, 0], [3, 2]],
    [[2, 0], [3, 1]],
    [[3, 0], [2, 1]],
  ];

  const intraDivRounds: RawPair[][] = divLegDefs.map((pairs) => {
    const games: RawPair[] = [];
    for (let d = 0; d < 8; d++) {
      const bucket = divBuckets[d];
      for (const [hIdx, aIdx] of pairs) {
        games.push({
          homeTeamId: bucket[hIdx].id,
          awayTeamId: bucket[aIdx].id,
          isDivisionGame: true,
        });
      }
    }
    return games;
  });

  // 2. 4 In-Conference Paired Division Rounds using XOR Latin Square (i ^ r)
  // Pairs: AFC (East 0 <-> North 1, South 2 <-> West 3), NFC (East 4 <-> North 5, South 6 <-> West 7)
  const inConfDivPairs: [number, number][] = [
    [0, 1],
    [2, 3],
    [4, 5],
    [6, 7],
  ];

  const inConfInterDivRounds: RawPair[][] = [0, 1, 2, 3].map((r) => {
    const games: RawPair[] = [];
    for (const [dA, dB] of inConfDivPairs) {
      const bucketA = divBuckets[dA];
      const bucketB = divBuckets[dB];
      for (let i = 0; i < 4; i++) {
        const j = i ^ r;
        const flipHome = (i + r) % 2 === 1;
        games.push({
          homeTeamId: flipHome ? bucketB[j].id : bucketA[i].id,
          awayTeamId: flipHome ? bucketA[i].id : bucketB[j].id,
          isDivisionGame: false,
        });
      }
    }
    return games;
  });

  // 3. 4 Cross-Conference Paired Division Rounds using XOR Latin Square
  // Pairs: AFC E(0)<->NFC E(4), AFC N(1)<->NFC N(5), AFC S(2)<->NFC S(6), AFC W(3)<->NFC W(7)
  const crossConfDivPairs: [number, number][] = [
    [0, 4],
    [1, 5],
    [2, 6],
    [3, 7],
  ];

  const crossConfInterDivRounds: RawPair[][] = [0, 1, 2, 3].map((r) => {
    const games: RawPair[] = [];
    for (const [dA, dB] of crossConfDivPairs) {
      const bucketA = divBuckets[dA];
      const bucketB = divBuckets[dB];
      for (let i = 0; i < 4; i++) {
        const j = i ^ r;
        const flipHome = (i + r) % 2 === 0;
        games.push({
          homeTeamId: flipHome ? bucketB[j].id : bucketA[i].id,
          awayTeamId: flipHome ? bucketA[i].id : bucketB[j].id,
          isDivisionGame: false,
        });
      }
    }
    return games;
  });

  // 4. 3 Remaining Non-Division Rounds (2 in-conf same-slot + 1 cross-conf 17th game)
  const extraRound1: RawPair[] = [];
  const extraRound2: RawPair[] = [];
  const extraRound3: RawPair[] = [];

  for (let i = 0; i < 4; i++) {
    // In-conf East vs South & North vs West
    extraRound1.push(
      { homeTeamId: divBuckets[0][i].id, awayTeamId: divBuckets[2][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[1][i].id, awayTeamId: divBuckets[3][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[4][i].id, awayTeamId: divBuckets[6][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[5][i].id, awayTeamId: divBuckets[7][i].id, isDivisionGame: false }
    );
    // In-conf East vs West & North vs South (flipped home/away)
    extraRound2.push(
      { homeTeamId: divBuckets[3][i].id, awayTeamId: divBuckets[0][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[2][i].id, awayTeamId: divBuckets[1][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[7][i].id, awayTeamId: divBuckets[4][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[6][i].id, awayTeamId: divBuckets[5][i].id, isDivisionGame: false }
    );
    // 17th Game: Cross-conference shifted division match
    extraRound3.push(
      { homeTeamId: divBuckets[0][i].id, awayTeamId: divBuckets[5][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[1][i].id, awayTeamId: divBuckets[6][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[2][i].id, awayTeamId: divBuckets[7][i].id, isDivisionGame: false },
      { homeTeamId: divBuckets[3][i].id, awayTeamId: divBuckets[4][i].id, isDivisionGame: false }
    );
  }

  // Now construct Weeks 5..12 (8 Bye Weeks) and move 2 disjoint games per bye week into Week 18!
  // Weeks 5..10 use intraDivRounds[0..5], moving Division d's 2 games out of Week (5+d) into Week 18 (covers Divisions 0..5 = 24 teams)
  // Week 11 uses inConfInterDivRounds[0] (r=0: S0-W0, S1-W1 moved -> covers S0,S1,W0,W1 of NFC South/West)
  // Week 12 uses inConfInterDivRounds[1] (r=1: S2-W3, S3-W2 moved -> covers S2,S3,W2,W3 of NFC South/West)
  const week18Raw: RawPair[] = [];
  const byeWeekRounds: RawPair[][] = [];

  for (let d = 0; d < 6; d++) {
    const divTeamSet = new Set(divBuckets[d].map((t) => t.id));
    const kept: RawPair[] = [];
    for (const g of intraDivRounds[d]) {
      if (divTeamSet.has(g.homeTeamId)) {
        week18Raw.push(g);
      } else {
        kept.push(g);
      }
    }
    byeWeekRounds.push(kept);
  }

  // Week 11: move NFC South[0,1] vs NFC West[0,1] from inConfInterDivRounds[0]
  const w11MoveSet = new Set([
    divBuckets[6][0].id,
    divBuckets[6][1].id,
    divBuckets[7][0].id,
    divBuckets[7][1].id,
  ]);
  const w11Kept: RawPair[] = [];
  for (const g of inConfInterDivRounds[0]) {
    if (w11MoveSet.has(g.homeTeamId) && w11MoveSet.has(g.awayTeamId)) {
      week18Raw.push(g);
    } else {
      w11Kept.push(g);
    }
  }
  byeWeekRounds.push(w11Kept);

  // Week 12: move NFC South[2,3] vs NFC West[3,2] from inConfInterDivRounds[1]
  const w12MoveSet = new Set([
    divBuckets[6][2].id,
    divBuckets[6][3].id,
    divBuckets[7][2].id,
    divBuckets[7][3].id,
  ]);
  const w12Kept: RawPair[] = [];
  for (const g of inConfInterDivRounds[1]) {
    if (w12MoveSet.has(g.homeTeamId) && w12MoveSet.has(g.awayTeamId)) {
      week18Raw.push(g);
    } else {
      w12Kept.push(g);
    }
  }
  byeWeekRounds.push(w12Kept);

  // Remaining 9 full 16-game rounds for Weeks 1..4 and 13..17
  const fullRoundsPool = shuffleWithRng(
    [
      inConfInterDivRounds[2],
      inConfInterDivRounds[3],
      ...crossConfInterDivRounds,
      extraRound1,
      extraRound2,
      extraRound3,
    ],
    rng
  );

  const shuffledByeWeeks = shuffleWithRng(byeWeekRounds, rng);

  // Assemble Weeks 1..18
  const orderedRawWeeks: RawPair[][] = [
    ...fullRoundsPool.slice(0, 4), // Weeks 1-4 (16 games each)
    ...shuffledByeWeeks, // Weeks 5-12 (14 games each, 4 teams on bye)
    ...fullRoundsPool.slice(4, 9), // Weeks 13-17 (16 games each)
    week18Raw, // Week 18 (16 games, mostly division finales!)
  ];

  const allTeamIds = NFL_TEAMS.map((t) => t.id);

  return orderedRawWeeks.map((rawGames, idx) => {
    const weekNum = idx + 1;
    const playingSet = new Set<string>();
    const games: ScheduledGame[] = rawGames.map((rg, gIdx) => {
      playingSet.add(rg.homeTeamId);
      playingSet.add(rg.awayTeamId);
      return {
        id: `w${weekNum}-g${gIdx + 1}-${rg.awayTeamId}@${rg.homeTeamId}`,
        week: weekNum,
        homeTeamId: rg.homeTeamId,
        awayTeamId: rg.awayTeamId,
        isDivisionGame: rg.isDivisionGame,
        played: false,
        homeScore: 0,
        awayScore: 0,
        boxScore: null,
      };
    });

    const byeTeamIds = allTeamIds.filter((id) => !playingSet.has(id));
    return {
      week: weekNum,
      games,
      byeTeamIds,
    };
  });
}

/**
 * Misra–Gries edge coloring for any simple graph of max degree Δ using Δ + 1 colors.
 * Guarantees 100% valid, conflict-free weekly matchings for ANY team count (even or odd: 24..32)
 * and ANY gamesPerTeam (14, 16, 17).
 */
function edgeColorSimpleGraph(
  numVertices: number,
  edges: [number, number][],
  numColors: number
): Map<string, number> {
  // adjColor[u][c] = neighbor vertex connected to u with color c, or -1 if free
  const adjColor: number[][] = Array.from({ length: numVertices }, () =>
    new Array<number>(numColors).fill(-1)
  );
  const edgeColors = new Map<string, number>();

  const edgeKey = (a: number, b: number) => (a < b ? `${a}-${b}` : `${b}-${a}`);

  const setColor = (a: number, b: number, c: number) => {
    adjColor[a][c] = b;
    adjColor[b][c] = a;
    edgeColors.set(edgeKey(a, b), c);
  };

  const unsetColor = (a: number, b: number) => {
    const k = edgeKey(a, b);
    const c = edgeColors.get(k);
    if (c === undefined) return;
    if (adjColor[a][c] === b) adjColor[a][c] = -1;
    if (adjColor[b][c] === a) adjColor[b][c] = -1;
    edgeColors.delete(k);
  };

  const getFreeColor = (v: number): number => {
    for (let c = 0; c < numColors; c++) {
      if (adjColor[v][c] === -1) return c;
    }
    return -1;
  };

  // Track colored neighbors of each vertex for fast fan construction
  const coloredNeighbors: Set<number>[] = Array.from(
    { length: numVertices },
    () => new Set<number>()
  );

  for (const [u, v] of edges) {
    // Fast path: common free color
    let common = -1;
    for (let c = 0; c < numColors; c++) {
      if (adjColor[u][c] === -1 && adjColor[v][c] === -1) {
        common = c;
        break;
      }
    }
    if (common !== -1) {
      setColor(u, v, common);
      coloredNeighbors[u].add(v);
      coloredNeighbors[v].add(u);
      continue;
    }

    // Build maximal fan F = [v0, v1, ..., vk] around u
    const fan: number[] = [v];
    const inFan = new Set<number>([v]);
    let extended = true;
    while (extended) {
      extended = false;
      const last = fan[fan.length - 1];
      for (const nb of coloredNeighbors[u]) {
        if (inFan.has(nb)) continue;
        const col = edgeColors.get(edgeKey(u, nb));
        if (col !== undefined && adjColor[last][col] === -1) {
          fan.push(nb);
          inFan.add(nb);
          extended = true;
          break;
        }
      }
    }

    const c = getFreeColor(u);
    const d = getFreeColor(fan[fan.length - 1]);

    // Invert maximal (c, d)-alternating Kempe path starting at u (first step along d)
    if (adjColor[u][d] !== -1) {
      const pathEdges: [number, number, number][] = [];
      let curr = u;
      let wantColor = d;
      while (adjColor[curr][wantColor] !== -1) {
        const next = adjColor[curr][wantColor];
        pathEdges.push([curr, next, wantColor]);
        curr = next;
        wantColor = wantColor === d ? c : d;
      }
      // Clear path edges first, then reassign swapped colors
      for (const [a, b] of pathEdges) {
        unsetColor(a, b);
      }
      for (const [a, b, oldCol] of pathEdges) {
        setColor(a, b, oldCol === d ? c : d);
      }
    }

    // Find prefix F[0..w] that remains a valid fan and has color d free at F[w]
    let w = 0;
    for (let idx = 0; idx < fan.length; idx++) {
      if (idx > 0) {
        const prevCol = edgeColors.get(edgeKey(u, fan[idx]));
        if (prevCol === undefined || adjColor[fan[idx - 1]][prevCol] !== -1) {
          break;
        }
      }
      if (adjColor[fan[idx]][d] === -1) {
        w = idx;
        break;
      }
    }

    // Rotate fan F[0..w]: shift colors from (u, F[i+1]) onto (u, F[i])
    const shiftColors: number[] = [];
    for (let i = 0; i < w; i++) {
      const col = edgeColors.get(edgeKey(u, fan[i + 1]))!;
      shiftColors.push(col);
      unsetColor(u, fan[i + 1]);
    }
    for (let i = 0; i < w; i++) {
      setColor(u, fan[i], shiftColors[i]);
    }
    setColor(u, fan[w], d);
    coloredNeighbors[u].add(v);
    coloredNeighbors[v].add(u);
  }

  return edgeColors;
}

/**
 * Generates an airtight regular season schedule for ANY historical NFL/AFL era:
 * - Works for 24, 25, 26, 28, 30, 31, or 32 active teams
 * - Works for 14-game (14 or 15 weeks), 16-game (17 weeks), and 17-game (18 weeks) seasons
 * - Guarantees EVERY active team plays EXACTLY gamesPerTeam games with ZERO double-bookings!
 */
export function generateHistoricalRegularSeasonSchedule(
  activeTeams: NFLTeam[],
  gamesPerTeam: number,
  totalWeeks: number,
  rng: RngFn = Math.random
): WeekSchedule[] {
  // Delegate to exact modern 32-team 17-game schedule when in 32-team 8-division modern format
  if (
    activeTeams.length === 32 &&
    gamesPerTeam === 17 &&
    totalWeeks === 18 &&
    CONFERENCES.every((c) =>
      DIVISIONS.every(
        (d) =>
          activeTeams.filter((t) => t.conference === c && t.division === d)
            .length === 4
      )
    )
  ) {
    return generateRegularSeasonSchedule(rng);
  }

  // Group active teams by conference & division (shuffled within division) so rivals are adjacent
  const orderedTeams: NFLTeam[] = [];
  for (const conf of CONFERENCES) {
    for (const div of DIVISIONS) {
      const divGroup = activeTeams.filter(
        (t) => t.conference === conf && t.division === div
      );
      if (divGroup.length > 0) {
        orderedTeams.push(...shuffleWithRng(divGroup, rng));
      }
    }
  }

  const N = orderedTeams.length;
  const homeCount = new Map<string, number>();
  for (const t of orderedTeams) homeCount.set(t.id, 0);

  const assignHomeAway = (a: NFLTeam, b: NFLTeam): RawPair => {
    const hA = homeCount.get(a.id) ?? 0;
    const hB = homeCount.get(b.id) ?? 0;
    let aIsHome: boolean;
    if (hA < hB) aIsHome = true;
    else if (hB < hA) aIsHome = false;
    else aIsHome = rng() < 0.5;

    const home = aIsHome ? a : b;
    const away = aIsHome ? b : a;
    homeCount.set(home.id, (homeCount.get(home.id) ?? 0) + 1);
    return {
      homeTeamId: home.id,
      awayTeamId: away.id,
      isDivisionGame:
        home.conference === away.conference && home.division === away.division,
    };
  };

  let rawWeekBuckets: RawPair[][];

  if (N % 2 === 0 && totalWeeks === gamesPerTeam) {
    // Even team count, zero byes (e.g. 24/14/14, 26/14/14, 28/14/14): Circle Method 1-factorization
    const fixed = orderedTeams[0];
    const ring = orderedTeams.slice(1);
    const allRounds: { pairs: [NFLTeam, NFLTeam][]; score: number }[] = [];

    for (let r = 0; r < N - 1; r++) {
      const pairs: [NFLTeam, NFLTeam][] = [];
      pairs.push([fixed, ring[0]]);
      for (let i = 1; i < N / 2; i++) {
        pairs.push([ring[i], ring[N - 1 - i]]);
      }

      // Favor rounds with higher intra-division / intra-conference density
      let score = rng() * 0.5;
      for (const [t1, t2] of pairs) {
        if (t1.conference === t2.conference) {
          score += t1.division === t2.division ? 2.5 : 1.0;
        }
      }
      allRounds.push({ pairs, score });

      // Rotate ring clockwise
      ring.unshift(ring.pop()!);
    }

    const chosenRounds = shuffleWithRng(
      allRounds
        .sort((a, b) => b.score - a.score)
        .slice(0, gamesPerTeam),
      rng
    );

    rawWeekBuckets = chosenRounds.map((rd) =>
      rd.pairs.map(([a, b]) => assignHomeAway(a, b))
    );
  } else {
    // General case with Bye Weeks (handles odd N like 25, 31 AND even N with bye like 28/30/32 in 17w):
    // Build G-regular circulant graph H_{G, N} on orderedTeams so adjacent division rivals face off,
    // then edge-color into totalWeeks (= gamesPerTeam + 1) disjoint weekly matchings via Misra–Gries.
    const edges: [number, number][] = [];
    const halfG = Math.floor(gamesPerTeam / 2);
    for (let d = 1; d <= halfG; d++) {
      for (let i = 0; i < N; i++) {
        const j = (i + d) % N;
        if (i < j || d * 2 !== N) {
          // For d < N/2, every i -> (i+d)%N is a unique undirected edge!
          edges.push([i, j]);
        }
      }
    }
    if (gamesPerTeam % 2 === 1 && N % 2 === 0) {
      for (let i = 0; i < N / 2; i++) {
        edges.push([i, i + N / 2]);
      }
    }

    const numColors = Math.max(totalWeeks, gamesPerTeam + 1);
    const colorMap = edgeColorSimpleGraph(N, edges, numColors);

    const buckets: [NFLTeam, NFLTeam][][] = Array.from(
      { length: numColors },
      () => []
    );
    for (const [u, v] of edges) {
      const k = u < v ? `${u}-${v}` : `${v}-${u}`;
      const c = colorMap.get(k)!;
      buckets[c].push([orderedTeams[u], orderedTeams[v]]);
    }

    const shuffledBuckets = shuffleWithRng(buckets, rng).slice(0, totalWeeks);
    rawWeekBuckets = shuffledBuckets.map((pairs) =>
      pairs.map(([a, b]) => assignHomeAway(a, b))
    );
  }

  const allActiveIds = orderedTeams.map((t) => t.id);

  return rawWeekBuckets.map((rawGames, idx) => {
    const weekNum = idx + 1;
    const playingSet = new Set<string>();
    const games: ScheduledGame[] = rawGames.map((rg, gIdx) => {
      playingSet.add(rg.homeTeamId);
      playingSet.add(rg.awayTeamId);
      return {
        id: `w${weekNum}-g${gIdx + 1}-${rg.awayTeamId}@${rg.homeTeamId}`,
        week: weekNum,
        homeTeamId: rg.homeTeamId,
        awayTeamId: rg.awayTeamId,
        isDivisionGame: rg.isDivisionGame,
        played: false,
        homeScore: 0,
        awayScore: 0,
        boxScore: null,
      };
    });

    const byeTeamIds = allActiveIds.filter((id) => !playingSet.has(id));
    return {
      week: weekNum,
      games,
      byeTeamIds,
    };
  });
}

export interface CreateSeasonOptions {
  mode?: SeasonEraMode;
  startYear?: number;
  coachName?: string;
  coachStartAge?: number;
  difficulty?: GameDifficulty;
  startingRole?: CoachCareerRole;
}

export function createFranchiseSeason(
  userTeamId: string,
  rng: RngFn = Math.random,
  options?: CreateSeasonOptions
): FranchiseSeasonState {
  const mode: SeasonEraMode = options?.mode ?? 'modern';
  const seasonYear =
    options?.startYear ??
    (mode === 'historical' ? HISTORICAL_START_YEAR : MODERN_START_YEAR);
  const activeTeams = getActiveTeamsForYear(seasonYear, mode, userTeamId);
  const activeTeamIds = activeTeams.map((t) => t.id);
  const eraRules = getEraRulesForYear(seasonYear, mode, activeTeams.length);

  const weeks =
    mode === 'modern'
      ? generateRegularSeasonSchedule(rng)
      : generateHistoricalRegularSeasonSchedule(
          activeTeams,
          eraRules.gamesPerTeam,
          eraRules.totalWeeks,
          rng
        );

  const teamRatings =
    mode === 'historical' && seasonYear === HISTORICAL_START_YEAR
      ? createHistorical1966Ratings()
      : createInitialTeamRatings();

  const eraEvents =
    mode === 'historical'
      ? getHistoricalEventsForYear(seasonYear, userTeamId)
      : [];

  const initialCareer = createInitialCareerStats();
  initialCareer.coachProfile = createInitialCoachProfile(
    options?.coachName ?? DEFAULT_COACH_NAME,
    options?.coachStartAge ?? DEFAULT_COACH_START_AGE,
    userTeamId,
    seasonYear,
    mode
  );

  const initialKeyPlayers = createInitialKeyPlayers(userTeamId, seasonYear, mode);
  const initialUserRoster = buildInitialNflUserRoster(
    userTeamId,
    seasonYear,
    mode,
    initialKeyPlayers
  );

  return {
    mode,
    seasonYear,
    userTeamId,
    activeTeamIds,
    gamesPerTeam: eraRules.gamesPerTeam,
    totalWeeks: eraRules.totalWeeks,
    currentWeek: 1,
    weeks,
    postseason: null,
    teamRatings,
    userPerks: createEmptyPerks(),
    tradeDeadlineResolved: false,
    tradeDeadlineSummary: null,
    nextDraftPickCount: 1,
    career: initialCareer,
    offseason: null,
    lastOffseasonMovers: [],
    eraEvents,
    eraChronicleDismissed: eraEvents.length === 0,
    weeklyBuff: null,
    resolvedWeeklyEventWeeks: [],
    prologueDismissed: false,
    retirementAdviceDismissedYear: null,
    fanSupport: INITIAL_FAN_SUPPORT,
    ownerTrust: INITIAL_OWNER_TRUST,
    difficulty: options?.difficulty ?? DEFAULT_DIFFICULTY,
    resolvedPressEventWeeks: [],
    pressChallengeBet: null,
    lastFanOwnerUpdate: null,
    activeInjuries: [],
    lastInjurySummary: null,
    nemesisList: [],
    coachingTree: [],
    keyPlayers: initialKeyPlayers,
    userRoster: initialUserRoster,
    departedPlayers: [],
    coordinator: createInitialCoordinatorState(options?.startingRole ?? 'HC'),
  };
}

export function installNflCoordinatorGameplan(
  season: FranchiseSeasonState,
  planId: CoordinatorGameplanId
): FranchiseSeasonState {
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

export function resolveNflCoordinatorStaffMeeting(
  season: FranchiseSeasonState,
  choice: CoordinatorStaffChoice
): FranchiseSeasonState {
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

export function applyWeeklyRpgChoice(
  season: FranchiseSeasonState,
  choice: WeeklyRpgChoice
): FranchiseSeasonState {
  const week = season.currentWeek;
  const prevResolved = season.resolvedWeeklyEventWeeks ?? [];
  const nextResolved = prevResolved.includes(week)
    ? prevResolved
    : [...prevResolved, week];

  return {
    ...season,
    weeklyBuff: {
      week,
      ...choice.buff,
    },
    resolvedWeeklyEventWeeks: nextResolved,
  };
}

export function dismissPrologue(
  season: FranchiseSeasonState
): FranchiseSeasonState {
  return {
    ...season,
    prologueDismissed: true,
  };
}

export function dismissRetirementAdvice(
  season: FranchiseSeasonState
): FranchiseSeasonState {
  return {
    ...season,
    retirementAdviceDismissedYear: season.seasonYear,
  };
}

export function setSeasonDifficulty(
  season: FranchiseSeasonState,
  difficulty: GameDifficulty
): FranchiseSeasonState {
  return {
    ...season,
    difficulty,
  };
}

export function applyPressEventChoice(
  season: FranchiseSeasonState,
  choice: PressEventChoice
): FranchiseSeasonState {
  const week = season.currentWeek;
  const prevResolved = season.resolvedPressEventWeeks ?? [];
  const nextResolved = prevResolved.includes(week)
    ? prevResolved
    : [...prevResolved, week];

  const curFan = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  const curOwner = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  const nextFan = clampGauge(curFan + choice.fanDelta);
  const nextOwner = clampGauge(curOwner + choice.ownerDelta);

  const nextBet: PressChallengeBet | null = choice.activateNextGameBet
    ? {
        week,
        label: '기자회견 공약: 다음 경기 승리로 증명 (승리 시 둘 다 +7% / 패배 시 -6%)',
        winDelta: 7,
        lossDelta: -6,
      }
    : (season.pressChallengeBet ?? null);

  return {
    ...season,
    fanSupport: nextFan,
    ownerTrust: nextOwner,
    resolvedPressEventWeeks: nextResolved,
    pressChallengeBet: nextBet,
    lastFanOwnerUpdate: {
      fanSupport: nextFan,
      ownerTrust: nextOwner,
      fanDelta: choice.fanDelta,
      ownerDelta: choice.ownerDelta,
      reasonSummary: choice.activateNextGameBet
        ? '기자회견 배수진 선언 (다음 경기 결과 연동)'
        : '기자회견 / 구단주 면담 응답',
    },
  };
}

function clamp(val: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, val));
}

function normalApprox(rng: RngFn): number {
  // Sum of 3 uniforms centered at 0, range [-1.5, 1.5], std ~0.5
  return rng() + rng() + rng() - 1.5;
}

const TWO_PT_CHASE_DIFFS = new Set([-2, -5, -8, -11, -14]);

/**
 * Simulates one NFL scoring event after a touchdown (+6):
 * - Extra Point (XP): ~96.2% good (+1 -> 7 pts), ~3.8% missed (+0 -> 6 pts)
 * - 2-Point Conversion: triggered situationally in Q4 when chasing a specific margin
 *   (~45%), or rarely (~1.0%) in Q1–Q3; ~48% good (+2 -> 8 pts) / ~52% fail (+0 -> 6 pts)
 */
function resolveTouchdownConversion(
  quarterIndex: number,
  scoringTeamScoreAfterTd: number,
  opponentScore: number,
  rng: RngFn,
  twoPointConversionAllowed: boolean = true
): number {
  const diffAfterTd = scoringTeamScoreAfterTd - opponentScore;
  const goForTwo =
    twoPointConversionAllowed &&
    (quarterIndex === 3 && TWO_PT_CHASE_DIFFS.has(diffAfterTd)
      ? rng() < 0.45
      : rng() < 0.01);

  if (goForTwo) {
    return rng() < 0.48 ? 2 : 0;
  }
  return rng() < 0.962 ? 1 : 0;
}

/**
 * Simulates authentic 4-quarter NFL scoring via discrete possessions (TD+XP/2PC, FG, rare Safety).
 * Naturally reproduces real-world NFL score probabilities:
 * - Strong peaks at standard 7/3 combinations (20-17, 24-21, 27-20, 24-17, 17-14, 21-17, 23-20)
 * - Realistic blowouts with Q4 clock-control dampening (42+ pts ~2-3%, 47+ pts <1%)
 * - Rare non-standard digits (8, 11, 12, 15, 18, 22, 25, 29, 32) only from real missed XPs, 2PCs, 4+ FGs, or safeties
 * - Impossible score 1 never occurs
 */
function simulateAuthenticRegulationScoring(
  homeOffEdge: number,
  awayOffEdge: number,
  rng: RngFn,
  twoPointConversionAllowed: boolean = true,
  scoringPaceFactor: number = 1.0
): {
  homeScore: number;
  awayScore: number;
  homeQ: number[];
  awayQ: number[];
} {
  // Realistic NFL single-game form variance
  const homeForm = clamp(1 + normalApprox(rng) * 0.16, 0.52, 1.38);
  const awayForm = clamp(1 + normalApprox(rng) * 0.16, 0.52, 1.38);

  const baseHomeTdProb = clamp(
    (0.238 + homeOffEdge * 0.0155) * homeForm * scoringPaceFactor,
    0.04,
    0.43
  );
  const baseAwayTdProb = clamp(
    (0.238 + awayOffEdge * 0.0155) * awayForm * scoringPaceFactor,
    0.04,
    0.43
  );

  const baseHomeFgProb = clamp(
    (0.168 + homeOffEdge * 0.003) * (0.85 + homeForm * 0.15) * (0.7 + 0.3 * scoringPaceFactor),
    0.06,
    0.22
  );
  const baseAwayFgProb = clamp(
    (0.168 + awayOffEdge * 0.003) * (0.85 + awayForm * 0.15) * (0.7 + 0.3 * scoringPaceFactor),
    0.06,
    0.22
  );

  // NFL safeties occur in ~1.2% of team-games (~0.0012 per drive across 10 drives)
  const SAFETY_PROB_PER_DRIVE = 0.0012;

  // Authentic ~10 meaningful possessions per team across Q1–Q4 (2, 3, 2, 3)
  const drivesPerQuarter = [2, 3, 2, 3];
  const homeQ = [0, 0, 0, 0];
  const awayQ = [0, 0, 0, 0];
  let homeScore = 0;
  let awayScore = 0;
  let homeFgs = 0;
  let awayFgs = 0;

  const getTdPaceFactor = (q: number, myScore: number, oppScore: number): number => {
    let factor = 1;
    // Scoring drives consume clock, naturally curbing 45+ pt outlier frequency
    if (myScore >= 35) factor *= 0.52;
    else if (myScore >= 28) factor *= 0.76;
    // Clock-control mode when leading big late
    if (q === 3 && myScore - oppScore >= 17) factor *= 0.55;
    else if (q === 3 && myScore - oppScore >= 14) factor *= 0.78;
    return factor;
  };

  const getFgDiminishFactor = (fgCount: number, q: number, myScore: number, oppScore: number): number => {
    // Teams trailing by 10+ in Q4 go for TDs instead of settling for 4th/5th FGs
    if (q === 3 && oppScore - myScore >= 10) return 0.45;
    if (fgCount >= 3) return 0.38;
    if (fgCount >= 2) return 0.72;
    return 1;
  };

  for (let q = 0; q < 4; q++) {
    const drives = drivesPerQuarter[q];
    for (let d = 0; d < drives; d++) {
      const homeTdProb = baseHomeTdProb * getTdPaceFactor(q, homeScore, awayScore);
      const homeFgProb = baseHomeFgProb * getFgDiminishFactor(homeFgs, q, homeScore, awayScore);
      const awayTdProb = baseAwayTdProb * getTdPaceFactor(q, awayScore, homeScore);
      const awayFgProb = baseAwayFgProb * getFgDiminishFactor(awayFgs, q, awayScore, homeScore);

      // Home possession
      const hRoll = rng();
      if (hRoll < homeTdProb) {
        const pat = resolveTouchdownConversion(
          q,
          homeScore + 6,
          awayScore,
          rng,
          twoPointConversionAllowed
        );
        const pts = 6 + pat;
        homeScore += pts;
        homeQ[q] += pts;
      } else if (hRoll < homeTdProb + homeFgProb) {
        homeScore += 3;
        homeQ[q] += 3;
        homeFgs += 1;
      } else if (hRoll < homeTdProb + homeFgProb + SAFETY_PROB_PER_DRIVE) {
        awayScore += 2;
        awayQ[q] += 2;
      }

      // Away possession
      const aRoll = rng();
      if (aRoll < awayTdProb) {
        const pat = resolveTouchdownConversion(
          q,
          awayScore + 6,
          homeScore,
          rng,
          twoPointConversionAllowed
        );
        const pts = 6 + pat;
        awayScore += pts;
        awayQ[q] += pts;
      } else if (aRoll < awayTdProb + awayFgProb) {
        awayScore += 3;
        awayQ[q] += 3;
        awayFgs += 1;
      } else if (aRoll < awayTdProb + awayFgProb + SAFETY_PROB_PER_DRIVE) {
        homeScore += 2;
        homeQ[q] += 2;
      }
    }
  }

  return { homeScore, awayScore, homeQ, awayQ };
}

export interface CpuSimOptions {
  allowTie?: boolean;
  neutralSite?: boolean;
  twoPointConversionAllowed?: boolean;
  scoringPaceFactor?: number;
  difficulty?: GameDifficulty;
  isPlayoff?: boolean;
}

/**
 * Simulates a complete NFL game between homeTeam and awayTeam based on
 * Offense/Defense OVR + Home Field Advantage (+2.2 OVR, or 0 on neutral site)
 * + unified OVR Tier Gap Bonus (5+ gap), returning full Box Score stats.
 */
export function simulateCpuGame(
  homeTeam: NFLTeam,
  awayTeam: NFLTeam,
  rng: RngFn = Math.random,
  options?: CpuSimOptions
): BoxScoreSnapshot {
  const allowTie = options?.allowTie ?? true;
  const HOME_FIELD_ADV = options?.neutralSite ? 0 : 2.2;
  const tierEdge = computeQuickSimTierGapEdge({
    homeTeam,
    awayTeam,
    difficulty: options?.difficulty ?? 'PRO',
    isPlayoff: options?.isPlayoff ?? !allowTie,
  });
  const homeOffEdge =
    (homeTeam.offenseRating + HOME_FIELD_ADV - awayTeam.defenseRating) * 0.42 +
    tierEdge.homeScoreShift * 0.92;
  const awayOffEdge =
    (awayTeam.offenseRating - (homeTeam.defenseRating + HOME_FIELD_ADV * 0.4)) * 0.42 +
    tierEdge.awayScoreShift * 0.92;

  const reg = simulateAuthenticRegulationScoring(
    homeOffEdge,
    awayOffEdge,
    rng,
    options?.twoPointConversionAllowed ?? true,
    options?.scoringPaceFactor ?? 1.0
  );
  let homeScore = reg.homeScore;
  let awayScore = reg.awayScore;
  const homeQ = reg.homeQ;
  const awayQ = reg.awayQ;
  let wentToOvertime = false;
  let otPeriods = 0;

  const rollOtPoints = (): number => {
    const r = rng();
    if (r < 0.01) return 2; // Ultra-rare OT walk-off safety
    return r < 0.55 ? 6 : 3; // Walk-off TD (no PAT in sudden-death OT) or FG
  };

  // Overtime if tied after 4Q
  if (homeScore === awayScore) {
    wentToOvertime = true;
    const homeWinProb = clamp(
      0.5 + (homeOffEdge - awayOffEdge) * 0.025 + tierEdge.homeOtWinEdge,
      0.24,
      0.78
    );
    if (allowTie) {
      otPeriods = 1;
      const otRoll = rng();
      if (otRoll < 0.035) {
        // Rare NFL regular-season tie
        homeQ.push(0);
        awayQ.push(0);
      } else if (rng() < homeWinProb) {
        const otPts = rollOtPoints();
        homeQ.push(otPts);
        awayQ.push(0);
        homeScore += otPts;
      } else {
        const otPts = rollOtPoints();
        homeQ.push(0);
        awayQ.push(otPts);
        awayScore += otPts;
      }
    } else {
      // Playoff rules: NO TIES — continue OT periods until someone wins
      while (homeScore === awayScore && otPeriods < 4) {
        otPeriods += 1;
        // Small chance of a scoreless OT period before final cap to allow realistic 2OT thrillers
        if (otPeriods < 4 && rng() < 0.14) {
          homeQ.push(0);
          awayQ.push(0);
          continue;
        }
        const otPts = rollOtPoints();
        if (rng() < homeWinProb) {
          homeQ.push(otPts);
          awayQ.push(0);
          homeScore += otPts;
        } else {
          homeQ.push(0);
          awayQ.push(otPts);
          awayScore += otPts;
        }
      }
    }
  }

  const totalClockSeconds = 3600 + otPeriods * 300;
  const homeTopShare = clamp(
    0.5 + (homeScore - awayScore) * 0.004 + normalApprox(rng) * 0.06,
    0.36,
    0.64
  );
  const homeTop = Math.round(totalClockSeconds * homeTopShare);
  const awayTop = totalClockSeconds - homeTop;

  const buildStats = (
    teamPts: number,
    oppPts: number,
    offRating: number,
    oppDefRating: number,
    topSec: number
  ): TeamMatchStats => {
    const ratingDelta = offRating - oppDefRating;
    const totalYards = Math.round(
      clamp(180 + teamPts * 7.2 + ratingDelta * 2.1 + normalApprox(rng) * 55, 165, 540)
    );
    const rushRatio = clamp(0.32 + normalApprox(rng) * 0.09, 0.18, 0.5);
    const rushingYards = Math.round(totalYards * rushRatio);
    const passingYards = totalYards - rushingYards;
    const firstDowns = Math.round(clamp(totalYards / 17.5 + normalApprox(rng) * 2.5, 9, 34));
    const turnovers = Math.max(
      0,
      Math.round(
        clamp(
          (oppPts > teamPts ? 1.5 : 0.7) - ratingDelta * 0.03 + normalApprox(rng) * 1.1,
          0,
          4
        )
      )
    );
    const thirdDownAttempts = Math.round(clamp(12 + normalApprox(rng) * 3, 8, 18));
    const convRate = clamp(0.38 + (teamPts - 17) * 0.008 + normalApprox(rng) * 0.12, 0.15, 0.75);
    const thirdDownConversions = clamp(
      Math.round(thirdDownAttempts * convRate),
      1,
      thirdDownAttempts
    );
    const sacks = Math.max(0, Math.round(clamp(2.2 + (oppDefRating - 82) * 0.12 + normalApprox(rng) * 1.4, 0, 7)));
    const penalties = Math.max(1, Math.round(clamp(5.5 + normalApprox(rng) * 2.5, 1, 12)));
    const penaltyYards = penalties * Math.round(clamp(8.5 + normalApprox(rng) * 2, 5, 12));

    return {
      totalYards,
      rushingYards,
      passingYards,
      firstDowns,
      turnovers,
      penalties,
      penaltyYards,
      sacks,
      playsRun: Math.round(clamp(56 + (topSec - 1800) / 45, 44, 78)),
      thirdDownAttempts,
      thirdDownConversions,
      possessionSeconds: topSec,
    };
  };

  const homeStats = buildStats(
    homeScore,
    awayScore,
    homeTeam.offenseRating,
    awayTeam.defenseRating,
    homeTop
  );
  const awayStats = buildStats(
    awayScore,
    homeScore,
    awayTeam.offenseRating,
    homeTeam.defenseRating,
    awayTop
  );

  const statusLabel = wentToOvertime
    ? otPeriods > 1
      ? `FINAL / ${otPeriods}OT`
      : 'FINAL / OT'
    : 'FINAL';

  return {
    homeTeam,
    awayTeam,
    homeScore,
    awayScore,
    quarterScores: {
      home: homeQ,
      away: awayQ,
    },
    wentToOvertime,
    stats: {
      home: homeStats,
      away: awayStats,
    },
    statusLabel,
  };
}

/**
 * Completes the current week in Franchise Season:
 * - If userGameResult is supplied, records that played game's exact Box Score.
 * - Automatically simulates every remaining unplayed game in that week.
 * - Advances currentWeek (up to 19 = Regular Season Complete).
 */
export function resolveSeasonWeek(
  season: FranchiseSeasonState,
  userGameResult?: {
    gameId: string;
    boxScore: BoxScoreSnapshot;
  },
  rng: RngFn = Math.random
): FranchiseSeasonState {
  const totalWeeks = season.totalWeeks ?? season.weeks.length;
  if (season.currentWeek > totalWeeks) return season;

  const eraRules = getSeasonEraRules(season);
  const targetWeekIdx = season.currentWeek - 1;
  const seenScoreKeys = [...(season.career?.seenScoreKeys ?? [])];
  const scoreCounts: Record<string, number> = {
    ...(season.career?.scoreCounts ?? {}),
  };
  const newScorigamis: ScorigamiEntry[] = [];

  const nextWeeks = season.weeks.map((wk, idx) => {
    if (idx !== targetWeekIdx) return wk;

    const updatedGames = wk.games.map((game) => {
      let playedBox: BoxScoreSnapshot;
      if (userGameResult && game.id === userGameResult.gameId) {
        playedBox = userGameResult.boxScore;
      } else if (game.played && game.boxScore) {
        return game;
      } else {
        let homeTeam = getSeasonTeam(season, game.homeTeamId);
        let awayTeam = getSeasonTeam(season, game.awayTeamId);
        const activeBuff =
          season.weeklyBuff && season.weeklyBuff.week === season.currentWeek
            ? season.weeklyBuff
            : null;
        if (activeBuff) {
          if (game.homeTeamId === season.userTeamId) {
            homeTeam = {
              ...homeTeam,
              offenseRating: Math.min(99, homeTeam.offenseRating + activeBuff.offenseBonus),
              defenseRating: Math.min(99, homeTeam.defenseRating + activeBuff.defenseBonus),
            };
          } else if (game.awayTeamId === season.userTeamId) {
            awayTeam = {
              ...awayTeam,
              offenseRating: Math.min(99, awayTeam.offenseRating + activeBuff.offenseBonus),
              defenseRating: Math.min(99, awayTeam.defenseRating + activeBuff.defenseBonus),
            };
          }
        }
        // Apply Fan Support home-field effect (+2 if >=80%, -2 if <30%) on user's home game
        const userIsHome = game.homeTeamId === season.userTeamId;
        const userIsAway = game.awayTeamId === season.userTeamId;
        if (userIsHome) {
          const fanHome = getFanHomeAdvantageEffect(
            season.fanSupport ?? INITIAL_FAN_SUPPORT
          );
          if (fanHome.ratingDelta !== 0) {
            homeTeam = {
              ...homeTeam,
              offenseRating: clamp(homeTeam.offenseRating + fanHome.ratingDelta, 70, 99),
              defenseRating: clamp(homeTeam.defenseRating + fanHome.ratingDelta, 70, 99),
            };
          }
        }
        // Apply active IR Injury OVR penalties (unless player is forcing early return)
        const irPen = getInjuryOvrPenalties(season.activeInjuries);
        if (irPen.offPenalty > 0 || irPen.defPenalty > 0) {
          if (userIsHome) {
            homeTeam = {
              ...homeTeam,
              offenseRating: clamp(homeTeam.offenseRating - irPen.offPenalty, 70, 99),
              defenseRating: clamp(homeTeam.defenseRating - irPen.defPenalty, 70, 99),
            };
          } else if (userIsAway) {
            awayTeam = {
              ...awayTeam,
              offenseRating: clamp(awayTeam.offenseRating - irPen.offPenalty, 70, 99),
              defenseRating: clamp(awayTeam.defenseRating - irPen.defPenalty, 70, 99),
            };
          }
        }
        // Apply Difficulty opponent OVR adjustment on user's game
        const diffProfile = DIFFICULTY_PROFILES[season.difficulty ?? DEFAULT_DIFFICULTY];
        if (diffProfile.opponentOvrBoost !== 0) {
          if (userIsHome) {
            awayTeam = {
              ...awayTeam,
              offenseRating: clamp(awayTeam.offenseRating + diffProfile.opponentOvrBoost, 70, 99),
              defenseRating: clamp(awayTeam.defenseRating + diffProfile.opponentOvrBoost, 70, 99),
            };
          } else if (userIsAway) {
            homeTeam = {
              ...homeTeam,
              offenseRating: clamp(homeTeam.offenseRating + diffProfile.opponentOvrBoost, 70, 99),
              defenseRating: clamp(homeTeam.defenseRating + diffProfile.opponentOvrBoost, 70, 99),
            };
          }
        }
        playedBox = simulateCpuGame(homeTeam, awayTeam, rng, {
          twoPointConversionAllowed: eraRules.twoPointConversionAllowed,
          scoringPaceFactor: eraRules.scoringPaceFactor,
        });
      }

      const scori = checkScorigami(
        seenScoreKeys,
        playedBox.homeScore,
        playedBox.awayScore
      );
      scoreCounts[scori.scoreKey] = (scoreCounts[scori.scoreKey] ?? 0) + 1;
      if (!seenScoreKeys.includes(scori.scoreKey)) {
        seenScoreKeys.push(scori.scoreKey);
      }
      if (scori.isScorigami) {
        newScorigamis.push({
          id: `scori-${season.seasonYear}-${game.id}`,
          scoreKey: scori.scoreKey,
          winnerScore: scori.winnerScore,
          loserScore: scori.loserScore,
          seasonYear: season.seasonYear,
          stageLabel: `WK ${wk.week}`,
          homeTeamId: game.homeTeamId,
          awayTeamId: game.awayTeamId,
          homeScore: playedBox.homeScore,
          awayScore: playedBox.awayScore,
          isUserGame:
            game.homeTeamId === season.userTeamId ||
            game.awayTeamId === season.userTeamId,
          rarity: scori.rarity,
          tier: scori.tier,
        });
      }

      return {
        ...game,
        played: true,
        homeScore: playedBox.homeScore,
        awayScore: playedBox.awayScore,
        boxScore: playedBox,
        isScorigami: scori.isScorigami,
        scorigamiTier: scori.tier,
      };
    });

    return {
      ...wk,
      games: updatedGames,
    };
  });

  const baseCareer = season.career ?? createInitialCareerStats();

  // Update Fan Support & Owner Trust based on user's game result this week (if not on Bye)
  let nextFanSupport = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  let nextOwnerTrust = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  let nextPressBet = season.pressChallengeBet ?? null;
  let nextFanOwnerUpdate = season.lastFanOwnerUpdate ?? null;

  const resolvedUserGame = nextWeeks[targetWeekIdx]?.games.find(
    (g) =>
      g.played &&
      (g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId)
  );
  if (resolvedUserGame) {
    const userIsHome = resolvedUserGame.homeTeamId === season.userTeamId;
    const myScore = userIsHome ? resolvedUserGame.homeScore : resolvedUserGame.awayScore;
    const oppScore = userIsHome ? resolvedUserGame.awayScore : resolvedUserGame.homeScore;
    const outcome: 'WIN' | 'LOSS' | 'TIE' =
      myScore > oppScore ? 'WIN' : myScore < oppScore ? 'LOSS' : 'TIE';

    // Compute user's consecutive losing streak including this week
    let losingStreak = 0;
    if (outcome === 'LOSS') {
      for (let wIdx = targetWeekIdx; wIdx >= 0; wIdx--) {
        const g = nextWeeks[wIdx]?.games.find(
          (gm) =>
            gm.played &&
            (gm.homeTeamId === season.userTeamId || gm.awayTeamId === season.userTeamId)
        );
        if (!g) continue;
        const h = g.homeTeamId === season.userTeamId;
        const ms = h ? g.homeScore : g.awayScore;
        const os = h ? g.awayScore : g.homeScore;
        if (ms < os) losingStreak += 1;
        else break;
      }
    }

    const oppId = userIsHome ? resolvedUserGame.awayTeamId : resolvedUserGame.homeTeamId;
    const narrative = getOpponentMatchupNarrative(season, oppId);

    const updated = applyGameResultToFanOwner({
      fanSupport: nextFanSupport,
      ownerTrust: nextOwnerTrust,
      outcome,
      isDivisionRival: resolvedUserGame.isDivisionGame,
      losingStreakAfterGame: losingStreak,
      activeBet: nextPressBet,
      rng,
    });
    // 2x Fan Support & Owner Trust reward when beating a Nemesis, Coaching Tree, or Former Team!
    if (outcome === 'WIN' && narrative && narrative.rewardMultiplier > 1) {
      const extraFan = Math.max(0, updated.fanDelta);
      const extraOwner = Math.max(0, updated.ownerDelta);
      nextFanSupport = clampGauge(updated.fanSupport + extraFan);
      nextOwnerTrust = clampGauge(updated.ownerTrust + extraOwner);
      nextFanOwnerUpdate = {
        ...updated,
        fanSupport: nextFanSupport,
        ownerTrust: nextOwnerTrust,
        fanDelta: updated.fanDelta + extraFan,
        ownerDelta: updated.ownerDelta + extraOwner,
        reasonSummary: `${narrative.badgeText} 승리 2배 보너스! (${updated.reasonSummary})`,
      };
    } else {
      nextFanSupport = updated.fanSupport;
      nextOwnerTrust = updated.ownerTrust;
      nextFanOwnerUpdate = updated;
    }
    if (nextPressBet && outcome !== 'TIE') {
      nextPressBet = null;
    }
  }

  // Accumulate Franchise Key Players career stats from this week's game
  const currentKeyPlayers = ensureSeasonKeyPlayers(season);
  const nextKeyPlayers = resolvedUserGame?.boxScore
    ? accumulateKeyPlayersFromGame(
        currentKeyPlayers,
        season.userTeamId,
        resolvedUserGame.boxScore,
        rng
      )
    : currentKeyPlayers;

  // Advance Injury IR recovery / forced-return re-injury risk + realistic sim-week injury check
  const irAdvance = advanceInjuriesAfterWeek(season.activeInjuries, rng);
  let nextInjuries = irAdvance.nextInjuries;
  let nextInjurySummary = irAdvance.summary;
  if (resolvedUserGame && !userGameResult) {
    const userTeamObj = getSeasonTeam(season, season.userTeamId);
    const simInj = rollSimWeekInjury({
      existingInjuries: nextInjuries,
      week: season.currentWeek,
      teamAbbr: userTeamObj.abbr,
      keyPlayerNames: {
        qb: nextKeyPlayers.find((p) => p.slot === 'QB')?.name,
        skill: nextKeyPlayers.find((p) => p.slot === 'SKILL')?.name,
        defense: nextKeyPlayers.find((p) => p.slot === 'DEFENSE')?.name,
      },
      rng,
    });
    if (simInj) {
      nextInjuries = [...nextInjuries, simInj];
      const msg = `🚑 ${simInj.playerName}(${simInj.position}) ${simInj.injuryName} 발생 (${simInj.weeksRemaining}주 결장)`;
      nextInjurySummary = nextInjurySummary ? `${nextInjurySummary} · ${msg}` : msg;
    }
  }

  return {
    ...season,
    currentWeek: Math.min(totalWeeks + 1, season.currentWeek + 1),
    weeks: nextWeeks,
    weeklyBuff: null,
    fanSupport: nextFanSupport,
    ownerTrust: nextOwnerTrust,
    pressChallengeBet: nextPressBet,
    lastFanOwnerUpdate: nextFanOwnerUpdate,
    activeInjuries: nextInjuries,
    lastInjurySummary: nextInjurySummary,
    keyPlayers: nextKeyPlayers,
    career: {
      ...baseCareer,
      seenScoreKeys,
      scoreCounts,
      scorigamis: [...newScorigamis, ...baseCareer.scorigamis],
    },
  };
}

/**
 * Resolves the Week 8 → Week 9 Trade Deadline decision:
 * - BUYER: Forfeit next offseason's 1st-round pick (0 picks) in exchange for immediate +3 OFF or +3 DEF this season.
 * - SELLER: Trade away a veteran (-2 OFF or -2 DEF this season) to gain an extra 1st-round pick (2 picks) next offseason.
 * - PASS: Keep current roster & 1st-round pick (1 pick).
 */
export function applyTradeDeadline(
  season: FranchiseSeasonState,
  choice: TradeDeadlineChoice
): FranchiseSeasonState {
  if (season.tradeDeadlineResolved) return season;

  const ratings: TeamRatingsMap = { ...season.teamRatings };
  const userRating = ratings[season.userTeamId] ?? {
    offenseRating: getSeasonTeam(season, season.userTeamId).offenseRating,
    defenseRating: getSeasonTeam(season, season.userTeamId).defenseRating,
  };

  let nextDraftPickCount = 1;
  let summary: TradeDeadlineSummary;

  const currentRosterState = ensureNflUserRoster(season);
  const currentKeyPlayers = ensureSeasonKeyPlayers(season);
  const rosterTx = applyTradeDeadlineToNflRoster({
    activeRoster: currentRosterState.active,
    departedPlayers: currentRosterState.departed,
    keyPlayers: currentKeyPlayers,
    choice,
    seasonYear: season.seasonYear,
    teamId: season.userTeamId,
  });

  if (choice.type === 'BUYER') {
    nextDraftPickCount = 0;
    const isOff = choice.target === 'OFF';
    ratings[season.userTeamId] = {
      offenseRating: isOff
        ? Math.min(96, userRating.offenseRating + 3)
        : userRating.offenseRating,
      defenseRating: !isOff
        ? Math.min(96, userRating.defenseRating + 3)
        : userRating.defenseRating,
    };
    const acquiredLabel = rosterTx.acquiredPlayer
      ? `${rosterTx.acquiredPlayer.position} ${rosterTx.acquiredPlayer.name}`
      : `즉시전력 스타`;
    summary = {
      choice: 'BUYER',
      target: choice.target,
      headline: `윈나우 바이어 트레이드 단행 (${isOff ? 'OFF +3' : 'DEF +3'})`,
      detail: `차기 오프시즌 1라운드 드래프트 픽을 포기하고 ${acquiredLabel}(${isOff ? '공격 +3' : '수비 +3'})를 전격 영입해 현역 로스터에 합류시켰습니다.`,
    };
  } else if (choice.type === 'SELLER') {
    nextDraftPickCount = 2;
    const isOff = choice.target === 'OFF';
    ratings[season.userTeamId] = {
      offenseRating: isOff
        ? Math.max(72, userRating.offenseRating - 2)
        : userRating.offenseRating,
      defenseRating: !isOff
        ? Math.max(72, userRating.defenseRating - 2)
        : userRating.defenseRating,
    };
    const tradedLabel = rosterTx.tradedOutPlayer
      ? `${rosterTx.tradedOutPlayer.position} ${rosterTx.tradedOutPlayer.name}`
      : `주전 베테랑`;
    summary = {
      choice: 'SELLER',
      target: choice.target,
      headline: `리빌딩 셀러 트레이드 단행 (1라운드 픽 +1 확보)`,
      detail: `${tradedLabel}(${isOff ? '공격 -2' : '수비 -2'})를 타 구단으로 트레이드 이적시키고 차기 오프시즌 1라운드 드래프트 지명권을 총 2장 확보했습니다.`,
    };
  } else {
    nextDraftPickCount = 1;
    summary = {
      choice: 'PASS',
      headline: '트레이드 데드라인 현상 유지',
      detail: '현재 로스터와 1라운드 드래프트 픽을 그대로 유지한 채 후반기에 돌입합니다.',
    };
  }

  return {
    ...season,
    teamRatings: ratings,
    tradeDeadlineResolved: true,
    tradeDeadlineSummary: summary,
    nextDraftPickCount,
    keyPlayers: rosterTx.nextKeyPlayers,
    userRoster: rosterTx.nextRoster,
    departedPlayers: rosterTx.nextDeparted,
  };
}

/**
 * Calculates the user's 1st-round draft order slot (1..32, reverse order of finish)
 * and opens the 2-step card-based Offseason (Draft + Free Agency).
 */
export function openOffseason(
  season: FranchiseSeasonState,
  rng: RngFn = Math.random
): FranchiseSeasonState {
  const standingsMap = computeStandings(season);
  const sortedBestToWorst = Object.values(standingsMap).sort(compareStandings);
  const totalTeams = sortedBestToWorst.length;
  // Reverse standings order: worst record gets #1, best regular-season gets #N
  const worstToBestIds = [...sortedBestToWorst].reverse().map((s) => s.team.id);

  let draftSlot = Math.max(1, worstToBestIds.indexOf(season.userTeamId) + 1);
  if (season.postseason?.championTeamId === season.userTeamId) {
    draftSlot = totalTeams;
  } else if (season.postseason?.runnerUpTeamId === season.userTeamId) {
    draftSlot = Math.max(1, totalTeams - 1);
  }

  const deadlineWeek = Math.min(8, Math.floor((season.totalWeeks ?? 18) / 2));
  const pickCount = season.nextDraftPickCount ?? 1;
  const tradePickNote =
    pickCount === 0
      ? `${deadlineWeek}주차 윈나우 바이어 트레이드로 이번 시즌 1라운드 픽이 소진되었습니다. 바로 핵심 FA 영입 단계로 이동합니다.`
      : pickCount === 2
        ? `${deadlineWeek}주차 리빌딩 셀러 트레이드로 확보한 추가 픽 포함, 1라운드 신인을 총 2명 지명할 수 있습니다!`
        : `직전 시즌 최종 성적 역순으로 전체 ${draftSlot}순위 지명권을 배정받았습니다.`;

  const baseCareer = season.career ?? createInitialCareerStats();
  const userStanding = standingsMap[season.userTeamId];
  const projectedWins = baseCareer.totalWins + (userStanding?.wins ?? 0);
  const projectedLosses = baseCareer.totalLosses + (userStanding?.losses ?? 0);
  const projectedTies = baseCareer.totalTies + (userStanding?.ties ?? 0);
  const projectedGames = projectedWins + projectedLosses + projectedTies;
  const careerWinPct =
    projectedGames > 0 ? (projectedWins + projectedTies * 0.5) / projectedGames : 0.5;
  const projectedSbs =
    baseCareer.superBowlWins +
    (season.postseason?.championTeamId === season.userTeamId ? 1 : 0);

  const mode = season.mode ?? 'modern';
  const nextSeasonYear = season.seasonYear + 1;
  const nextActiveIds = getActiveTeamsForYear(
    nextSeasonYear,
    mode,
    season.userTeamId
  ).map((t) => t.id);

  const jobOffers = generateCoachingCarouselOffers({
    nextSeasonYear,
    mode,
    currentUserTeamId: season.userTeamId,
    activeTeamIds: nextActiveIds,
    teamRatings: season.teamRatings,
    worstToBestTeamIds: worstToBestIds,
    careerWinPct,
    superBowlWins: projectedSbs,
    rng,
  });

  const po = season.postseason;
  const madePlayoffs = Boolean(
    po &&
      (po.seeds.AFC.some((s) => s.standing.team.id === season.userTeamId) ||
        po.seeds.NFC.some((s) => s.standing.team.id === season.userTeamId))
  );
  const wonSuperBowl = po?.championTeamId === season.userTeamId;

  const turnoverReport = generateOffseasonTurnoverReport({
    seasonYear: season.seasonYear,
    mode,
    userTeamId: season.userTeamId,
    activeTeamIds: nextActiveIds,
    teamRatings: season.teamRatings,
    madePlayoffs,
    wonSuperBowl,
    rng,
  });

  const finalFanSupport = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  const finalOwnerTrust = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  const verdict = buildSeasonEndFanOwnerVerdict({
    fanSupport: finalFanSupport,
    ownerTrust: finalOwnerTrust,
    wonSuperBowl,
    madePlayoffs,
  });
  const ownerFiringWarning = finalOwnerTrust < OWNER_FIRING_THRESHOLD;

  // Check if any Franchise Key Player (35+ age) retires for the 🏆 Jersey Retirement RPG Ceremony
  const currentKeyPlayers = ensureSeasonKeyPlayers(season);
  const retirementPreview = evaluateOffseasonKeyPlayerRetirements({
    keyPlayers: currentKeyPlayers,
    teamId: season.userTeamId,
    seasonYear: season.seasonYear,
    mode,
    rng,
  });

  const rawOffseason = buildOffseasonDraftAndFa(
    season.seasonYear,
    draftSlot,
    pickCount,
    tradePickNote,
    rng,
    {
      excludePlayerNames: baseCareer.seenOffseasonPlayers ?? [],
      jobOffers,
      turnoverReport,
      ownerFiringWarning,
      seasonVerdict: {
        ...verdict,
        finalFanSupport,
        finalOwnerTrust,
      },
      latePickDowngraded: Boolean(turnoverReport.hangoverEvent?.latePickGradeApplied),
      jerseyRetirements: retirementPreview.retirements,
    }
  );

  // Super Bowl / Playoff Hangover: late-pick draft prospect grade scaling
  const offseason = turnoverReport.hangoverEvent?.latePickGradeApplied
    ? {
        ...rawOffseason,
        draftRounds: applyLatePickDraftDowngrade(
          rawOffseason.draftRounds,
          wonSuperBowl
        ),
      }
    : rawOffseason;

  const prevCoordinator =
    season.coordinator ?? createInitialCoordinatorState('HC');
  const effectiveRole = getEffectiveCoachRole(prevCoordinator);
  const nextCoordinator: CoordinatorCareerState = isCoordinatorRole(effectiveRole)
    ? {
        ...prevCoordinator,
        lastSeasonEval: evaluateCoordinatorSeasonPerformance({
          league: 'NFL',
          seasonYear: season.seasonYear,
          role: effectiveRole,
          currentReputation: prevCoordinator.reputation,
          userTeamId: season.userTeamId,
          wins: userStanding?.wins ?? 0,
          losses: userStanding?.losses ?? 0,
          gamesPlayed: userStanding?.gamesPlayed ?? season.gamesPerTeam,
          pointsFor: userStanding?.pointsFor ?? 0,
          pointsAgainst: userStanding?.pointsAgainst ?? 0,
          madePostseason: madePlayoffs,
          wonChampionship: wonSuperBowl,
          activeTeamIds: nextActiveIds,
          rng,
        }),
      }
    : prevCoordinator;

  return {
    ...season,
    offseason,
    coordinator: nextCoordinator,
  };
}

/**
 * Finalizes Offseason Draft & FA selections, archives completed season stats & Lombardi trophies
 * into CoachCareerStats, fluctuates AI teams' OVR ratings organically, applies historical expansions
 * and relocations for the upcoming year, and begins Season N+1 Week 1!
 */
export function completeOffseasonAndStartNextSeason(
  completedSeason: FranchiseSeasonState,
  draftedCards: DraftProspectCard[],
  signedFaCards: FreeAgentCard[],
  rng: RngFn = Math.random,
  transferToTeamId?: string,
  promoteToHcTeamId?: string
): FranchiseSeasonState {
  const standings = computeStandings(completedSeason);
  const userStanding = standings[completedSeason.userTeamId];
  const po = completedSeason.postseason;

  const madePlayoffs = Boolean(
    po &&
      (po.seeds.AFC.some((s) => s.standing.team.id === completedSeason.userTeamId) ||
        po.seeds.NFC.some((s) => s.standing.team.id === completedSeason.userTeamId))
  );
  const wonSuperBowl = po?.championTeamId === completedSeason.userTeamId;
  const wasRunnerUp = po?.runnerUpTeamId === completedSeason.userTeamId;

  const playoffResult = wonSuperBowl
    ? '슈퍼볼 우승 🏆'
    : wasRunnerUp
      ? '슈퍼볼 준우승'
      : madePlayoffs
        ? '플레이오프 진출'
        : '정규시즌 마감';

  const baseCareer = completedSeason.career ?? createInitialCareerStats();
  const nextTrophies = [...baseCareer.lombardiTrophies];

  if (wonSuperBowl && po?.superBowlBoxScore) {
    const sbBox = po.superBowlBoxScore;
    const oppId = po.runnerUpTeamId ?? '';
    const userIsHome = sbBox.homeTeam.id === completedSeason.userTeamId;
    const myPts = userIsHome ? sbBox.homeScore : sbBox.awayScore;
    const oppPts = userIsHome ? sbBox.awayScore : sbBox.homeScore;
    nextTrophies.unshift({
      seasonYear: completedSeason.seasonYear,
      teamId: completedSeason.userTeamId,
      opponentId: oppId,
      score: `${myPts}-${oppPts}`,
      mvpName: po.mvp?.playerName ?? 'Super Bowl MVP',
      record: userStanding ? formatRecord(userStanding) : '12-5',
    });
  }

  const mode = completedSeason.mode ?? 'modern';
  const nextSeasonYear = completedSeason.seasonYear + 1;
  const resolvedTargetTeamId = promoteToHcTeamId ?? transferToTeamId;
  const isTeamTransfer = Boolean(
    resolvedTargetTeamId && resolvedTargetTeamId !== completedSeason.userTeamId
  );
  const nextUserTeamId = isTeamTransfer
    ? (resolvedTargetTeamId as string)
    : completedSeason.userTeamId;

  // Update Coach Profile: record completed stint stats, increment age (+1) & careerYear (+1), handle transfer stint
  const baseProfile: CoachProfile =
    baseCareer.coachProfile ??
    createInitialCoachProfile(
      DEFAULT_COACH_NAME,
      DEFAULT_COACH_START_AGE,
      completedSeason.userTeamId,
      completedSeason.seasonYear,
      mode
    );

  const updatedStints = baseProfile.teamStints.map((stint, idx) => {
    if (idx !== baseProfile.teamStints.length - 1) return stint;
    return {
      ...stint,
      toYear: completedSeason.seasonYear,
      wins: stint.wins + (userStanding?.wins ?? 0),
      losses: stint.losses + (userStanding?.losses ?? 0),
      ties: stint.ties + (userStanding?.ties ?? 0),
      superBowlWins: stint.superBowlWins + (wonSuperBowl ? 1 : 0),
    };
  });

  if (isTeamTransfer) {
    const newTeamMeta = resolveTeamForYear(nextUserTeamId, nextSeasonYear, mode);
    updatedStints.push({
      teamId: newTeamMeta.id,
      teamName: newTeamMeta.name,
      abbr: newTeamMeta.abbr,
      primaryColor: newTeamMeta.primaryColor,
      secondaryColor: newTeamMeta.secondaryColor,
      fromYear: nextSeasonYear,
      toYear: nextSeasonYear,
      wins: 0,
      losses: 0,
      ties: 0,
      superBowlWins: 0,
    });
  } else if (updatedStints.length > 0) {
    const lastIdx = updatedStints.length - 1;
    const nextMeta = resolveTeamForYear(nextUserTeamId, nextSeasonYear, mode);
    updatedStints[lastIdx] = {
      ...updatedStints[lastIdx],
      teamName: nextMeta.name,
      abbr: nextMeta.abbr,
      toYear: nextSeasonYear,
    };
  }

  const nextCoachProfile: CoachProfile = {
    ...baseProfile,
    currentAge: baseProfile.currentAge + 1,
    careerYear: baseProfile.careerYear + 1,
    teamStints: updatedStints,
  };

  // Track shown & acquired offseason players so subsequent seasons surface fresh real names
  const newlySeenNames = new Set<string>(baseCareer.seenOffseasonPlayers ?? []);
  for (const round of completedSeason.offseason?.draftRounds ?? []) {
    for (const c of round) newlySeenNames.add(c.name);
  }
  for (const fa of completedSeason.offseason?.freeAgents ?? []) {
    newlySeenNames.add(fa.name);
  }
  for (const c of draftedCards) newlySeenNames.add(c.name);
  for (const fa of signedFaCards) newlySeenNames.add(fa.name);
  const trimmedSeenNames = Array.from(newlySeenNames).slice(-60);

  const nextCareer: CoachCareerStats = {
    ...baseCareer,
    seasonsCompleted: baseCareer.seasonsCompleted + 1,
    totalWins: baseCareer.totalWins + (userStanding?.wins ?? 0),
    totalLosses: baseCareer.totalLosses + (userStanding?.losses ?? 0),
    totalTies: baseCareer.totalTies + (userStanding?.ties ?? 0),
    playoffAppearances: baseCareer.playoffAppearances + (madePlayoffs ? 1 : 0),
    superBowlWins: baseCareer.superBowlWins + (wonSuperBowl ? 1 : 0),
    lombardiTrophies: nextTrophies,
    seenOffseasonPlayers: trimmedSeenNames,
    coachProfile: nextCoachProfile,
    seasonHistory: [
      {
        seasonYear: completedSeason.seasonYear,
        teamId: completedSeason.userTeamId,
        wins: userStanding?.wins ?? 0,
        losses: userStanding?.losses ?? 0,
        ties: userStanding?.ties ?? 0,
        madePlayoffs,
        playoffResult,
        championTeamId: po?.championTeamId ?? '',
      },
      ...baseCareer.seasonHistory,
    ],
  };

  const nextActiveTeams = getActiveTeamsForYear(
    nextSeasonYear,
    mode,
    nextUserTeamId
  );
  const nextActiveTeamIds = nextActiveTeams.map((t) => t.id);
  const nextEraRules = getEraRulesForYear(
    nextSeasonYear,
    mode,
    nextActiveTeams.length
  );

  // Mean-Reversion League Rebalancing across all active AI teams (strictly realistic 75..93 distribution)
  const { nextRatings, topRisers } = rebalanceLeagueRatingsWithMeanReversion(
    completedSeason.teamRatings,
    nextUserTeamId,
    rng,
    nextActiveTeamIds
  );

  // Initialize brand-new expansion franchises with realistic expansion OVR (76-79)
  const prevActiveSet = new Set(completedSeason.activeTeamIds ?? []);
  for (const id of nextActiveTeamIds) {
    if (mode === 'historical' && !prevActiveSet.has(id) && id !== nextUserTeamId) {
      nextRatings[id] = {
        offenseRating: 75 + Math.floor(rng() * 4),
        defenseRating: 76 + Math.floor(rng() * 4),
      };
    }
  }

  // Update User Team ratings:
  // 1) Apply natural offseason aging/retirement/cap decay (-2..-4; 90+ teams -3..-4) first
  // 2) Apply Draft & FA gains through Diminishing Returns Soft Cap (>88 halved & decimal-rounded)
  const prevUser = nextRatings[nextUserTeamId] ?? {
    offenseRating: getSeasonTeam(completedSeason, nextUserTeamId).offenseRating,
    defenseRating: getSeasonTeam(completedSeason, nextUserTeamId).defenseRating,
  };

  const turnoverReport = completedSeason.offseason?.turnoverReport;
  let baselineOff = prevUser.offenseRating;
  let baselineDef = prevUser.defenseRating;

  if (!isTeamTransfer && turnoverReport) {
    baselineOff = turnoverReport.postDecayOff;
    baselineDef = turnoverReport.postDecayDef;
  } else if (!isTeamTransfer) {
    baselineOff = Math.max(75, baselineOff - 2);
    baselineDef = Math.max(75, baselineDef - 2);
  }

  // Mild Buyer rental unwind (-1 on Buyer rental target when staying)
  if (!isTeamTransfer && completedSeason.tradeDeadlineSummary?.choice === 'BUYER') {
    if (completedSeason.tradeDeadlineSummary.target === 'OFF') {
      baselineOff = Math.max(75, baselineOff - 1);
    }
    if (completedSeason.tradeDeadlineSummary.target === 'DEF') {
      baselineDef = Math.max(75, baselineDef - 1);
    }
  }

  let rawOffGain = 0;
  let rawDefGain = 0;
  for (const card of draftedCards) {
    rawOffGain += card.offenseDelta;
    rawDefGain += card.defenseDelta;
  }
  for (const fa of signedFaCards) {
    rawOffGain += fa.offenseDelta;
    rawDefGain += fa.defenseDelta;
  }

  const softOff = applySoftCapGain(baselineOff, rawOffGain);
  const softDef = applySoftCapGain(baselineDef, rawDefGain);

  nextRatings[nextUserTeamId] = {
    offenseRating: softOff.finalRating,
    defenseRating: softDef.finalRating,
  };

  // Super Bowl / Playoff Hangover resets accumulated tactical perks when coordinator is poached!
  const perksWipedByHangover = Boolean(
    !isTeamTransfer && turnoverReport?.hangoverEvent?.perksReset
  );
  const basePerks =
    isTeamTransfer || perksWipedByHangover
      ? createEmptyPerks()
      : completedSeason.userPerks ?? createEmptyPerks();
  const nextPerks = mergePerks(basePerks, [
    ...draftedCards.map((c) => c.perk),
    ...signedFaCards.map((c) => c.perk),
  ]);

  const nextWeeks =
    mode === 'modern'
      ? generateRegularSeasonSchedule(rng)
      : generateHistoricalRegularSeasonSchedule(
          nextActiveTeams,
          nextEraRules.gamesPerTeam,
          nextEraRules.totalWeeks,
          rng
        );

  const eraEvents =
    mode === 'historical'
      ? getHistoricalEventsForYear(nextSeasonYear, nextUserTeamId)
      : [];

  // Update Nemesis list (add division 0-2 sweepers) & Coaching Tree (add poached coordinator)
  const divSweepNemeses = detectDivisionSweepNemeses(completedSeason);
  const nextNemesisList = mergeNemesisRecords(
    completedSeason.nemesisList,
    divSweepNemeses
  );
  const newDisciple = !isTeamTransfer
    ? extractCoachingTreeFromOffseason(completedSeason)
    : null;
  const nextCoachingTree = mergeCoachingTree(
    completedSeason.coachingTree,
    newDisciple
  );

  // Evaluate Key Players aging (+1) & 35+ Jersey Retirement Ceremony (+10% Fan Support & Legends Archive)
  const prevKeyPlayers = ensureSeasonKeyPlayers(completedSeason);
  let nextKeyPlayers: FranchiseKeyPlayer[];
  let retirementFanBonus = 0;
  let newlyRetiredLegends = baseCareer.retiredLegends ?? [];
  let keyRetirements: JerseyRetirementCeremonyEvent[] = [];

  if (isTeamTransfer) {
    nextKeyPlayers = createInitialKeyPlayers(nextUserTeamId, nextSeasonYear, mode);
  } else {
    const keyEval = evaluateOffseasonKeyPlayerRetirements({
      keyPlayers: prevKeyPlayers,
      teamId: nextUserTeamId,
      seasonYear: completedSeason.seasonYear,
      mode,
      draftedCards,
      signedFaCards,
      rng,
    });
    nextKeyPlayers = keyEval.nextKeyPlayers;
    keyRetirements = keyEval.retirements;
    if (keyEval.retirements.length > 0) {
      const addedLegends = keyEval.retirements.map((r) => r.legend);
      retirementFanBonus = keyEval.retirements.reduce(
        (sum, r) => sum + r.fanSupportBonus,
        0
      );
      newlyRetiredLegends = [...addedLegends, ...newlyRetiredLegends];
      appendLegendsToSharedArchive(addedLegends);
    }
  }

  // Update dynamic NFL userRoster (add drafted rookies & signed FAs; remove retired & FA/Cap-departed veterans)
  const prevRosterState = ensureNflUserRoster(completedSeason);
  let nextUserRoster: NflRosterPlayer[];
  let nextDepartedPlayers: NflRosterPlayer[];

  if (isTeamTransfer) {
    nextUserRoster = buildInitialNflUserRoster(
      nextUserTeamId,
      nextSeasonYear,
      mode,
      nextKeyPlayers
    );
    nextDepartedPlayers = [];
  } else {
    const rosterNext = applyOffseasonToNflRoster({
      prevRoster: prevRosterState.active,
      prevDeparted: prevRosterState.departed,
      nextKeyPlayers,
      keyRetirements,
      turnoverReport,
      draftedCards,
      signedFaCards,
      completedYear: completedSeason.seasonYear,
      teamId: nextUserTeamId,
      rng,
    });
    nextUserRoster = rosterNext.nextRoster;
    nextDepartedPlayers = rosterNext.nextDeparted;
  }

  const finalCareer: CoachCareerStats = {
    ...nextCareer,
    retiredLegends: newlyRetiredLegends,
  };

  // Reset Fan Support & Owner Trust cleanly to 65% on transfer to a brand-new franchise;
  // when staying, gently regress toward 65% by 20% + apply +10% Jersey Retirement Ceremony boost!
  const prevFan = completedSeason.fanSupport ?? INITIAL_FAN_SUPPORT;
  const prevOwner = completedSeason.ownerTrust ?? INITIAL_OWNER_TRUST;
  const nextFanSupport = isTeamTransfer
    ? INITIAL_FAN_SUPPORT
    : clampGauge(
        Math.round(prevFan * 0.8 + INITIAL_FAN_SUPPORT * 0.2) + retirementFanBonus
      );
  const nextOwnerTrust = isTeamTransfer
    ? INITIAL_OWNER_TRUST
    : clampGauge(Math.round(prevOwner * 0.8 + INITIAL_OWNER_TRUST * 0.2));

  const prevCoord =
    completedSeason.coordinator ?? createInitialCoordinatorState('HC');
  const prevCoordRole = getEffectiveCoachRole(prevCoord);
  const updatedRep = prevCoord.lastSeasonEval?.newReputation ?? prevCoord.reputation;
  const nextCoordinator: CoordinatorCareerState = isCoordinatorRole(prevCoordRole)
    ? promoteToHcTeamId
      ? {
          role: 'HC',
          reputation: Math.max(updatedRep, 70),
          seasonsAsCoordinator: prevCoord.seasonsAsCoordinator + 1,
          promotedYear: nextSeasonYear,
          promotedFromRole: prevCoordRole,
          weeklyGameplan: null,
          weeklyStaffMeeting: null,
          lastSeasonEval: null,
        }
      : {
          role: prevCoordRole,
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

  return {
    mode,
    seasonYear: nextSeasonYear,
    userTeamId: nextUserTeamId,
    activeTeamIds: nextActiveTeamIds,
    gamesPerTeam: nextEraRules.gamesPerTeam,
    totalWeeks: nextEraRules.totalWeeks,
    currentWeek: 1,
    weeks: nextWeeks,
    postseason: null,
    teamRatings: nextRatings,
    userPerks: nextPerks,
    tradeDeadlineResolved: false,
    tradeDeadlineSummary: null,
    nextDraftPickCount: 1,
    career: finalCareer,
    offseason: null,
    lastOffseasonMovers: topRisers,
    eraEvents,
    eraChronicleDismissed: eraEvents.length === 0,
    weeklyBuff: null,
    resolvedWeeklyEventWeeks: [],
    prologueDismissed: true,
    retirementAdviceDismissedYear: completedSeason.retirementAdviceDismissedYear ?? null,
    fanSupport: nextFanSupport,
    ownerTrust: nextOwnerTrust,
    difficulty: completedSeason.difficulty ?? DEFAULT_DIFFICULTY,
    resolvedPressEventWeeks: [],
    pressChallengeBet: null,
    lastFanOwnerUpdate: null,
    activeInjuries: [],
    lastInjurySummary: null,
    nemesisList: nextNemesisList,
    coachingTree: nextCoachingTree,
    keyPlayers: nextKeyPlayers,
    userRoster: nextUserRoster,
    departedPlayers: nextDepartedPlayers,
    coordinator: nextCoordinator,
  };
}

export function getUserWeekGame(
  season: FranchiseSeasonState,
  weekNum: number = season.currentWeek
): ScheduledGame | null {
  const wk = season.weeks[weekNum - 1];
  if (!wk) return null;
  return (
    wk.games.find(
      (g) =>
        g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
    ) ?? null
  );
}

export function getUserFullSchedule(
  season: FranchiseSeasonState
): { week: number; game: ScheduledGame | null }[] {
  return season.weeks.map((wk) => ({
    week: wk.week,
    game:
      wk.games.find(
        (g) =>
          g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
      ) ?? null,
  }));
}

export function simulateRemainingRegularSeason(
  season: FranchiseSeasonState,
  rng: RngFn = Math.random
): FranchiseSeasonState {
  let current = season;
  const totalWeeks = current.totalWeeks ?? current.weeks.length;
  while (current.currentWeek <= totalWeeks) {
    current = resolveSeasonWeek(current, undefined, rng);
  }
  return current;
}

export function getDivisionWinPct(s: TeamStanding): number {
  const total = s.divWins + s.divLosses + s.divTies;
  return total > 0 ? (s.divWins + s.divTies * 0.5) / total : 0;
}

/**
 * NFL Tiebreaker Order:
 * 1. Win %
 * 2. Head-to-Head Win % (승자승)
 * 3. Division Win % (디비전 승률)
 * 4. Point Differential (득실점 차)
 * 5. Points For -> Team Abbr fallback
 */
export function compareStandings(a: TeamStanding, b: TeamStanding): number {
  if (b.winPct !== a.winPct) return b.winPct - a.winPct;

  // Tiebreaker 1: Head-to-Head (승자승)
  const h2h = a.headToHead[b.team.id];
  if (h2h) {
    const h2hGames = h2h.wins + h2h.losses + h2h.ties;
    if (h2hGames > 0) {
      const aH2hPct = (h2h.wins + h2h.ties * 0.5) / h2hGames;
      if (aH2hPct !== 0.5) {
        return aH2hPct > 0.5 ? -1 : 1;
      }
    }
  }

  // Tiebreaker 2: Division Win % (디비전 승률)
  const aDivPct = getDivisionWinPct(a);
  const bDivPct = getDivisionWinPct(b);
  if (bDivPct !== aDivPct) return bDivPct - aDivPct;

  // Tiebreaker 3: Point Differential (득실점 차)
  if (b.pointDiff !== a.pointDiff) return b.pointDiff - a.pointDiff;

  // Fallback
  if (b.pointsFor !== a.pointsFor) return b.pointsFor - a.pointsFor;
  return a.team.abbr.localeCompare(b.team.abbr);
}

export function computeStandings(
  season: FranchiseSeasonState
): Record<string, TeamStanding> {
  const map: Record<string, TeamStanding> = {};
  const resultsHistory: Record<string, ('W' | 'L' | 'T')[]> = {};
  const activeIds =
    season.activeTeamIds && season.activeTeamIds.length > 0
      ? season.activeTeamIds
      : NFL_TEAMS.map((t) => t.id);

  for (const id of activeIds) {
    const team = getSeasonTeam(season, id);
    map[team.id] = {
      team,
      wins: 0,
      losses: 0,
      ties: 0,
      winPct: 0,
      pointsFor: 0,
      pointsAgainst: 0,
      pointDiff: 0,
      divWins: 0,
      divLosses: 0,
      divTies: 0,
      confWins: 0,
      confLosses: 0,
      confTies: 0,
      headToHead: {},
      streak: '-',
      gamesPlayed: 0,
    };
    resultsHistory[team.id] = [];
  }

  const ensureH2h = (standing: TeamStanding, oppId: string): HeadToHeadRecord => {
    if (!standing.headToHead[oppId]) {
      standing.headToHead[oppId] = { wins: 0, losses: 0, ties: 0 };
    }
    return standing.headToHead[oppId];
  };

  for (const wk of season.weeks) {
    for (const game of wk.games) {
      if (!game.played) continue;

      const home = map[game.homeTeamId];
      const away = map[game.awayTeamId];
      const sameConf = home.team.conference === away.team.conference;
      const sameDiv = sameConf && home.team.division === away.team.division;

      const homeVsAway = ensureH2h(home, away.team.id);
      const awayVsHome = ensureH2h(away, home.team.id);

      home.gamesPlayed += 1;
      away.gamesPlayed += 1;
      home.pointsFor += game.homeScore;
      home.pointsAgainst += game.awayScore;
      away.pointsFor += game.awayScore;
      away.pointsAgainst += game.homeScore;

      if (game.homeScore > game.awayScore) {
        home.wins += 1;
        away.losses += 1;
        homeVsAway.wins += 1;
        awayVsHome.losses += 1;
        resultsHistory[home.team.id].push('W');
        resultsHistory[away.team.id].push('L');
        if (sameConf) {
          home.confWins += 1;
          away.confLosses += 1;
        }
        if (sameDiv) {
          home.divWins += 1;
          away.divLosses += 1;
        }
      } else if (game.awayScore > game.homeScore) {
        away.wins += 1;
        home.losses += 1;
        awayVsHome.wins += 1;
        homeVsAway.losses += 1;
        resultsHistory[away.team.id].push('W');
        resultsHistory[home.team.id].push('L');
        if (sameConf) {
          away.confWins += 1;
          home.confLosses += 1;
        }
        if (sameDiv) {
          away.divWins += 1;
          home.divLosses += 1;
        }
      } else {
        home.ties += 1;
        away.ties += 1;
        homeVsAway.ties += 1;
        awayVsHome.ties += 1;
        resultsHistory[home.team.id].push('T');
        resultsHistory[away.team.id].push('T');
        if (sameConf) {
          home.confTies += 1;
          away.confTies += 1;
        }
        if (sameDiv) {
          home.divTies += 1;
          away.divTies += 1;
        }
      }
    }
  }

  for (const id of Object.keys(map)) {
    const s = map[id];
    s.pointDiff = s.pointsFor - s.pointsAgainst;
    s.winPct =
      s.gamesPlayed > 0 ? (s.wins + s.ties * 0.5) / s.gamesPlayed : 0;

    const hist = resultsHistory[id];
    if (hist.length > 0) {
      const last = hist[hist.length - 1];
      let count = 0;
      for (let i = hist.length - 1; i >= 0 && hist[i] === last; i--) {
        count += 1;
      }
      s.streak = `${last}${count}`;
    }
  }

  return map;
}

export function getDivisionStandings(
  standingsMap: Record<string, TeamStanding>,
  conference: Conference,
  division: Division
): TeamStanding[] {
  return Object.values(standingsMap)
    .filter((s) => s.team.conference === conference && s.team.division === division)
    .sort(compareStandings);
}

export function getConferencePlayoffPicture(
  standingsMap: Record<string, TeamStanding>,
  conference: Conference,
  eraRules?: Pick<HistoricalEraRules, 'playoffTeamsPerConf' | 'byeCountPerConf'>
): PlayoffSeedEntry[] {
  const playoffCount = eraRules?.playoffTeamsPerConf ?? 7;
  const byeCount = eraRules?.byeCountPerConf ?? 1;

  // 1. Determine active Division Leaders (2 in 1966-69, 3 in 1970-2001, 4 in 2002+)
  const divLeaders: TeamStanding[] = DIVISIONS.map(
    (div) => getDivisionStandings(standingsMap, conference, div)[0]
  )
    .filter((s): s is TeamStanding => Boolean(s))
    .sort(compareStandings);

  const leaderIds = new Set(divLeaders.map((s) => s.team.id));

  // 2. Remaining teams sorted for Wild Card & In The Hunt
  const others: TeamStanding[] = Object.values(standingsMap)
    .filter((s) => s.team.conference === conference && !leaderIds.has(s.team.id))
    .sort(compareStandings);

  const combined = [...divLeaders, ...others];

  return combined.map((standing, idx) => {
    const seed = idx + 1;
    const isDivisionLeader = idx < divLeaders.length;
    let status: PlayoffSeedEntry['status'];
    if (seed <= byeCount) status = 'BYE';
    else if (isDivisionLeader && seed <= playoffCount) status = 'DIV_LEADER';
    else if (seed <= playoffCount) status = 'WILD_CARD';
    else if (seed <= playoffCount + 3) status = 'IN_THE_HUNT';
    else status = 'OUT';

    return {
      seed,
      standing,
      isDivisionLeader,
      status,
    };
  });
}

export function formatRecord(s: TeamStanding): string {
  return s.ties > 0 ? `${s.wins}-${s.losses}-${s.ties}` : `${s.wins}-${s.losses}`;
}

export function formatWinPct(pct: number): string {
  if (pct >= 1) return '1.000';
  return pct.toFixed(3).replace(/^0/, '');
}
