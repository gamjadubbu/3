import { CONFERENCES, type Conference } from '../data/nflTeams';
import {
  ERA_FRANCHISE_LEGENDS,
  type HistoricalEraRules,
} from '../data/nflHistory';
import type { BoxScoreSnapshot } from './types';
import type { RngFn } from './simulator';
import {
  computeStandings,
  formatRecord,
  getConferencePlayoffPicture,
  getSeasonEraRules,
  getSeasonTeam,
  simulateCpuGame,
  type FranchiseSeasonState,
  type PlayoffSeedEntry,
} from './season';
import {
  checkScorigami,
  createInitialCareerStats,
  type ScorigamiEntry,
  type ScorigamiTier,
} from './franchiseMeta';
import {
  INITIAL_FAN_SUPPORT,
  INITIAL_OWNER_TRUST,
  applyGameResultToFanOwner,
  applyPlayoffBerthBonus,
  getFanHomeAdvantageEffect,
} from './fanOwnerSystem';
import {
  DEFAULT_DIFFICULTY,
  DIFFICULTY_PROFILES,
} from './difficultyAndRecognition';
import {
  advanceInjuriesAfterWeek,
  getInjuryOvrPenalties,
} from './halftimeAndInjury';
import {
  appendChronicleEntryToSharedArchive,
  buildLeagueChronicleEntry,
  computeSeasonAwards,
  getOpponentMatchupNarrative,
  mergeNemesisRecords,
  type SeasonAwards,
} from './rivalryAndChronicle';
import {
  accumulateKeyPlayersFromGame,
} from './keyPlayers';
import { ensureSeasonKeyPlayers } from './season';
import { ensureNflUserRoster, pickActiveNflUserMvpStar } from './nflRoster';
import { clampGauge } from './fanOwnerSystem';

export type PlayoffRound =
  | 'WILD_CARD'
  | 'DIVISIONAL'
  | 'CONFERENCE'
  | 'SUPER_BOWL'
  | 'COMPLETE';

export type ActivePlayoffRound = Exclude<PlayoffRound, 'COMPLETE'>;

export function toRomanNumeral(num: number): string {
  const n = Math.max(1, Math.floor(num));
  const numerals: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let rem = n;
  let out = '';
  for (const [val, sym] of numerals) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
}

/**
 * Authentic NFL Super Bowl edition number by regular-season year:
 * - 1966 NFL season -> Super Bowl I (played Jan 1967)
 * - 2025 NFL season -> Super Bowl LX (60, played Feb 2026)
 * - 2026 NFL season -> Super Bowl LXI (61, played Feb 2027)
 * - 2027 NFL season -> Super Bowl LXII (62, played Feb 2028)
 */
export function getSuperBowlNumber(seasonYear: number): number {
  return Math.max(1, seasonYear - 1965);
}

export function getSuperBowlRoman(seasonYear: number): string {
  return toRomanNumeral(getSuperBowlNumber(seasonYear));
}

export const PLAYOFF_ROUND_LABELS: Record<
  PlayoffRound,
  { ko: string; en: string; short: string }
> = {
  WILD_CARD: { ko: '와일드카드 라운드', en: 'WILD CARD ROUND', short: 'WC' },
  DIVISIONAL: { ko: '디비저널 라운드', en: 'DIVISIONAL ROUND', short: 'DIV' },
  CONFERENCE: {
    ko: '컨퍼런스 챔피언십',
    en: 'CONFERENCE CHAMPIONSHIP',
    short: 'CONF',
  },
  SUPER_BOWL: { ko: '슈퍼볼 LXI', en: 'SUPER BOWL LXI', short: 'SB LXI' },
  COMPLETE: { ko: '슈퍼볼 우승 확정', en: 'SUPER BOWL CHAMPIONS', short: 'CHAMP' },
};

export function getPlayoffRoundLabel(
  round: PlayoffRound,
  seasonYear: number = 2026
): { ko: string; en: string; short: string } {
  if (round === 'SUPER_BOWL') {
    const roman = getSuperBowlRoman(seasonYear);
    return {
      ko: `슈퍼볼 ${roman}`,
      en: `SUPER BOWL ${roman}`,
      short: `SB ${roman}`,
    };
  }
  return PLAYOFF_ROUND_LABELS[round];
}

export interface PlayoffMatchup {
  id: string;
  round: ActivePlayoffRound;
  conference: Conference | 'SUPER_BOWL';
  slotLabel: string;
  homeTeamId: string;
  awayTeamId: string;
  homeSeed: number;
  awaySeed: number;
  neutralSite: boolean;
  played: boolean;
  homeScore: number;
  awayScore: number;
  winnerTeamId: string | null;
  winnerSeed: number | null;
  boxScore: BoxScoreSnapshot | null;
  isScorigami?: boolean;
  scorigamiTier?: ScorigamiTier;
}

export interface SuperBowlMvpSummary {
  playerName: string;
  position: 'QB' | 'RB' | 'WR';
  jerseyNumber: number;
  teamId: string;
  superBowlStatLine: string;
  seasonStatLine: string;
  headline: string;
}

export interface PostseasonState {
  active: boolean;
  currentRound: PlayoffRound;
  /** Starting round of this era's tournament (CONFERENCE=4-team, DIVISIONAL=8-team, WILD_CARD=10/12/14-team) */
  startingRound?: Exclude<ActivePlayoffRound, 'SUPER_BOWL'>;
  /** Number of teams per conference (2, 4, 5, 6, or 7) */
  teamsPerConf?: number;
  /** Number of teams per conference with a Wild Card Bye (0, 1, 2, or 3) */
  byeCountPerConf?: number;
  /** Locked playoff seeds per conference */
  seeds: Record<Conference, PlayoffSeedEntry[]>;
  matchups: PlayoffMatchup[];
  championTeamId: string | null;
  runnerUpTeamId: string | null;
  superBowlBoxScore: BoxScoreSnapshot | null;
  mvp: SuperBowlMvpSummary | null;
  seasonAwards?: SeasonAwards | null;
}

export interface AdvancingTeamRef {
  teamId: string;
  seed: number;
}

const FRANCHISE_STARS: Record<
  string,
  { name: string; position: 'QB' | 'RB' | 'WR'; number: number }
> = {
  KC: { name: 'Patrick Mahomes', position: 'QB', number: 15 },
  BUF: { name: 'Josh Allen', position: 'QB', number: 17 },
  BAL: { name: 'Lamar Jackson', position: 'QB', number: 8 },
  CIN: { name: 'Joe Burrow', position: 'QB', number: 9 },
  HOU: { name: 'C.J. Stroud', position: 'QB', number: 7 },
  LAC: { name: 'Justin Herbert', position: 'QB', number: 10 },
  MIA: { name: 'Tua Tagovailoa', position: 'QB', number: 1 },
  DEN: { name: 'Bo Nix', position: 'QB', number: 10 },
  PIT: { name: 'T.J. Watt', position: 'WR', number: 90 },
  JAX: { name: 'Trevor Lawrence', position: 'QB', number: 16 },
  IND: { name: 'Jonathan Taylor', position: 'RB', number: 28 },
  CLE: { name: 'Jerry Jeudy', position: 'WR', number: 3 },
  NYJ: { name: 'Garrett Wilson', position: 'WR', number: 5 },
  NE: { name: 'Drake Maye', position: 'QB', number: 10 },
  LV: { name: 'Brock Bowers', position: 'WR', number: 89 },
  TEN: { name: 'Tony Pollard', position: 'RB', number: 20 },
  PHI: { name: 'Jalen Hurts', position: 'QB', number: 1 },
  DET: { name: 'Jared Goff', position: 'QB', number: 16 },
  SF: { name: 'Brock Purdy', position: 'QB', number: 13 },
  GB: { name: 'Jordan Love', position: 'QB', number: 10 },
  MIN: { name: 'Justin Jefferson', position: 'WR', number: 18 },
  WAS: { name: 'Jayden Daniels', position: 'QB', number: 5 },
  LAR: { name: 'Matthew Stafford', position: 'QB', number: 9 },
  TB: { name: 'Baker Mayfield', position: 'QB', number: 6 },
  DAL: { name: 'Dak Prescott', position: 'QB', number: 4 },
  SEA: { name: 'Jaxon Smith-Njigba', position: 'WR', number: 11 },
  ATL: { name: 'Bijan Robinson', position: 'RB', number: 7 },
  ARI: { name: 'Kyler Murray', position: 'QB', number: 1 },
  CHI: { name: 'Caleb Williams', position: 'QB', number: 18 },
  NO: { name: 'Alvin Kamara', position: 'RB', number: 41 },
  NYG: { name: 'Malik Nabers', position: 'WR', number: 1 },
  CAR: { name: 'Bryce Young', position: 'QB', number: 9 },
};

export function getWildCardSeedPairs(
  playoffTeamsPerConf: number
): [number, number][] {
  if (playoffTeamsPerConf === 5) return [[4, 5]]; // 10-team era (1978-1989)
  if (playoffTeamsPerConf === 6) {
    return [
      [3, 6],
      [4, 5],
    ]; // 12-team era (1990-2019)
  }
  return [
    [2, 7],
    [3, 6],
    [4, 5],
  ]; // 14-team era (2020+)
}

/**
 * Builds Wild Card matchups across both conferences (supports 10-team, 12-team, and 14-team eras).
 */
export function buildWildCardMatchups(
  seeds: Record<Conference, PlayoffSeedEntry[]>,
  eraRules?: Pick<HistoricalEraRules, 'playoffTeamsPerConf' | 'conferenceLabels'>
): PlayoffMatchup[] {
  const matchups: PlayoffMatchup[] = [];
  const teamsPerConf = eraRules?.playoffTeamsPerConf ?? 7;
  const confLabels = eraRules?.conferenceLabels ?? { AFC: 'AFC', NFC: 'NFC' };
  const pairs = getWildCardSeedPairs(teamsPerConf);

  for (const conf of CONFERENCES) {
    const confSeeds = seeds[conf];
    const confLabel = confLabels[conf];
    for (const [highSeed, lowSeed] of pairs) {
      const highEntry = confSeeds.find((s) => s.seed === highSeed);
      const lowEntry = confSeeds.find((s) => s.seed === lowSeed);
      if (!highEntry || !lowEntry) continue;

      matchups.push({
        id: `po-wc-${conf}-${highSeed}v${lowSeed}`,
        round: 'WILD_CARD',
        conference: conf,
        slotLabel: `${confLabel} 와일드카드 #${highSeed} vs #${lowSeed}`,
        homeTeamId: highEntry.standing.team.id,
        awayTeamId: lowEntry.standing.team.id,
        homeSeed: highSeed,
        awaySeed: lowSeed,
        neutralSite: false,
        played: false,
        homeScore: 0,
        awayScore: 0,
        winnerTeamId: null,
        winnerSeed: null,
        boxScore: null,
      });
    }
  }

  return matchups;
}

/**
 * Universal Divisional Round builder applying STRICT NFL RESEEDING across 8/10/12/14-team eras:
 * Combines bye seeds + Wild Card winners (always 4 teams total), sorts ascending by seed [s0, s1, s2, s3]:
 * - s0 (#1 seed) ALWAYS hosts s3 (lowest surviving seed)
 * - s1 hosts s2
 */
export function buildDivisionalMatchupsFromFour(
  conference: Conference,
  fourTeams: AdvancingTeamRef[],
  confLabel: string = conference
): PlayoffMatchup[] {
  if (fourTeams.length !== 4) {
    throw new Error(
      `Expected 4 Divisional teams for ${conference}, received ${fourTeams.length}`
    );
  }
  const sorted = [...fourTeams].sort((a, b) => a.seed - b.seed);
  const [s0, s1, s2, s3] = sorted;

  return [
    {
      id: `po-div-${conference}-${s0.seed}v${s3.seed}`,
      round: 'DIVISIONAL',
      conference,
      slotLabel: `${confLabel} 디비저널 #${s0.seed} vs #${s3.seed} (리시딩)`,
      homeTeamId: s0.teamId,
      awayTeamId: s3.teamId,
      homeSeed: s0.seed,
      awaySeed: s3.seed,
      neutralSite: false,
      played: false,
      homeScore: 0,
      awayScore: 0,
      winnerTeamId: null,
      winnerSeed: null,
      boxScore: null,
    },
    {
      id: `po-div-${conference}-${s1.seed}v${s2.seed}`,
      round: 'DIVISIONAL',
      conference,
      slotLabel: `${confLabel} 디비저널 #${s1.seed} vs #${s2.seed}`,
      homeTeamId: s1.teamId,
      awayTeamId: s2.teamId,
      homeSeed: s1.seed,
      awaySeed: s2.seed,
      neutralSite: false,
      played: false,
      homeScore: 0,
      awayScore: 0,
      winnerTeamId: null,
      winnerSeed: null,
      boxScore: null,
    },
  ];
}

/**
 * Builds the 2 Divisional Round matchups for a conference applying STRICT NFL RESEEDING:
 * - #1 Seed (home) ALWAYS faces the lowest-seeded surviving team (highest seed number, e.g. #7 > #6 > #5 > #4).
 * - The remaining 2 surviving Wild Card winners face each other, with the higher seed (smaller seed number) hosting.
 */
export function buildDivisionalMatchups(
  conference: Conference,
  seed1: AdvancingTeamRef,
  wildCardWinners: AdvancingTeamRef[]
): PlayoffMatchup[] {
  if (wildCardWinners.length !== 3) {
    throw new Error(
      `Expected 3 Wild Card winners for ${conference}, received ${wildCardWinners.length}`
    );
  }
  return buildDivisionalMatchupsFromFour(conference, [seed1, ...wildCardWinners]);
}

/**
 * Builds the Conference Championship matchup with higher seed (smaller seed number) hosting.
 */
export function buildConferenceChampionshipMatchup(
  conference: Conference,
  divisionalWinners: AdvancingTeamRef[],
  confLabel: string = conference
): PlayoffMatchup {
  if (divisionalWinners.length !== 2) {
    throw new Error(
      `Expected 2 Divisional winners for ${conference}, received ${divisionalWinners.length}`
    );
  }

  const [higher, lower] = [...divisionalWinners].sort((a, b) => a.seed - b.seed);
  return {
    id: `po-conf-${conference}-${higher.seed}v${lower.seed}`,
    round: 'CONFERENCE',
    conference,
    slotLabel: `${confLabel} 챔피언십 #${higher.seed} vs #${lower.seed}`,
    homeTeamId: higher.teamId,
    awayTeamId: lower.teamId,
    homeSeed: higher.seed,
    awaySeed: lower.seed,
    neutralSite: false,
    played: false,
    homeScore: 0,
    awayScore: 0,
    winnerTeamId: null,
    winnerSeed: null,
    boxScore: null,
  };
}

/**
 * Builds the neutral-site Super Bowl matchup (AFC/AFL Champion vs NFC/NFL Champion).
 */
export function buildSuperBowlMatchup(
  afcChampion: AdvancingTeamRef,
  nfcChampion: AdvancingTeamRef,
  seasonYear: number = 2026
): PlayoffMatchup {
  const sbRoman = getSuperBowlRoman(seasonYear);
  return {
    id: `po-sb-${afcChampion.teamId}-vs-${nfcChampion.teamId}`,
    round: 'SUPER_BOWL',
    conference: 'SUPER_BOWL',
    slotLabel: `SUPER BOWL ${sbRoman} · 중립 구장`,
    homeTeamId: nfcChampion.teamId,
    awayTeamId: afcChampion.teamId,
    homeSeed: nfcChampion.seed,
    awaySeed: afcChampion.seed,
    neutralSite: true,
    played: false,
    homeScore: 0,
    awayScore: 0,
    winnerTeamId: null,
    winnerSeed: null,
    boxScore: null,
  };
}

/**
 * Locks final regular-season playoff seeds according to the current era's format
 * (4-team 1966-69, 8-team 1970-77, 10-team 1978-89, 12-team 1990-2019, 14-team 2020+)
 * and launches the tournament at the era's starting round!
 */
export function enterPostseason(
  season: FranchiseSeasonState
): FranchiseSeasonState {
  if (season.postseason?.active) return season;

  const eraRules = getSeasonEraRules(season);
  const standings = computeStandings(season);
  const afcSeeds = getConferencePlayoffPicture(standings, 'AFC', eraRules).slice(
    0,
    eraRules.playoffTeamsPerConf
  );
  const nfcSeeds = getConferencePlayoffPicture(standings, 'NFC', eraRules).slice(
    0,
    eraRules.playoffTeamsPerConf
  );

  const seeds: Record<Conference, PlayoffSeedEntry[]> = {
    AFC: afcSeeds,
    NFC: nfcSeeds,
  };

  let initialMatchups: PlayoffMatchup[];
  if (eraRules.startingPlayoffRound === 'CONFERENCE') {
    // 1966-1969: 4-team era (AFL #1 vs #2, NFL #1 vs #2)
    initialMatchups = CONFERENCES.map((conf) =>
      buildConferenceChampionshipMatchup(
        conf,
        seeds[conf].slice(0, 2).map((s) => ({
          teamId: s.standing.team.id,
          seed: s.seed,
        })),
        eraRules.conferenceLabels[conf]
      )
    );
  } else if (eraRules.startingPlayoffRound === 'DIVISIONAL') {
    // 1970-1977: 8-team era (#1v#4, #2v#3 per conference)
    initialMatchups = CONFERENCES.flatMap((conf) =>
      buildDivisionalMatchupsFromFour(
        conf,
        seeds[conf].slice(0, 4).map((s) => ({
          teamId: s.standing.team.id,
          seed: s.seed,
        })),
        eraRules.conferenceLabels[conf]
      )
    );
  } else {
    // 1978+: Wild Card round (10-team, 12-team, or 14-team)
    initialMatchups = buildWildCardMatchups(seeds, eraRules);
  }

  const totalWeeks = season.totalWeeks ?? season.weeks.length;
  const userMadePlayoffs =
    afcSeeds.some((s) => s.standing.team.id === season.userTeamId) ||
    nfcSeeds.some((s) => s.standing.team.id === season.userTeamId);

  let nextFanSupport = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  let nextOwnerTrust = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  if (userMadePlayoffs) {
    const berth = applyPlayoffBerthBonus(nextFanSupport, nextOwnerTrust);
    nextFanSupport = berth.fanSupport;
    nextOwnerTrust = berth.ownerTrust;
  }

  return {
    ...season,
    currentWeek: totalWeeks + 1,
    fanSupport: nextFanSupport,
    ownerTrust: nextOwnerTrust,
    postseason: {
      active: true,
      currentRound: eraRules.startingPlayoffRound,
      startingRound: eraRules.startingPlayoffRound,
      teamsPerConf: eraRules.playoffTeamsPerConf,
      byeCountPerConf: eraRules.byeCountPerConf,
      seeds,
      matchups: initialMatchups,
      championTeamId: null,
      runnerUpTeamId: null,
      superBowlBoxScore: null,
      mvp: null,
    },
  };
}

function getEraStarForTeam(
  teamId: string,
  season: FranchiseSeasonState
): { name: string; position: 'QB' | 'RB' | 'WR'; number: number } {
  if (teamId === season.userTeamId) {
    const activeRoster = ensureNflUserRoster(season).active;
    const liveStar = pickActiveNflUserMvpStar(activeRoster);
    if (liveStar) {
      return liveStar;
    }
  }
  if (season.mode === 'historical') {
    const legends = ERA_FRANCHISE_LEGENDS[teamId];
    if (legends) {
      const match = legends.find((l) => season.seasonYear <= l.untilYear);
      if (match) {
        return { name: match.name, position: match.position, number: match.number };
      }
    }
    if (season.seasonYear < 2015) {
      const team = getSeasonTeam(season, teamId);
      return {
        name: `${team.city} Franchise QB`,
        position: 'QB',
        number: 12,
      };
    }
  }
  const modern = FRANCHISE_STARS[teamId];
  if (modern) return modern;
  const team = getSeasonTeam(season, teamId);
  return {
    name: `${team.nickname} Franchise QB`,
    position: 'QB',
    number: 12,
  };
}

export function generateSuperBowlMvp(
  championTeamId: string,
  season: FranchiseSeasonState,
  superBowlBox: BoxScoreSnapshot,
  rng: RngFn = Math.random
): SuperBowlMvpSummary {
  const star = getEraStarForTeam(championTeamId, season);
  const champTeam = getSeasonTeam(season, championTeamId);

  const standings = computeStandings(season);
  const champStanding = standings[championTeamId];
  const recordLabel = champStanding ? formatRecord(champStanding) : '12-5';
  const champIsHome = superBowlBox.homeTeam.id === championTeamId;
  const champStats = champIsHome
    ? superBowlBox.stats.home
    : superBowlBox.stats.away;
  const champPts = champIsHome ? superBowlBox.homeScore : superBowlBox.awayScore;

  const sbTds = Math.max(2, Math.min(5, Math.round(champPts / 8)));
  const offBonus = Math.max(0, champTeam.offenseRating - 80);

  if (star.position === 'RB') {
    const sbRush = Math.max(98, Math.round(champStats.rushingYards * 0.78));
    const sbRec = Math.round(28 + rng() * 34);
    const seasonRush = Math.round(1420 + offBonus * 35 + rng() * 260);
    const seasonTds = Math.round(14 + rng() * 6);
    return {
      playerName: star.name,
      position: 'RB',
      jerseyNumber: star.number,
      teamId: championTeamId,
      superBowlStatLine: `${sbRush} RUSH YDS · ${sbRec} REC YDS · ${sbTds} TD`,
      seasonStatLine: `시즌 ${seasonRush.toLocaleString()} RUSH YDS · ${seasonTds} TD · 정규시즌 ${recordLabel}`,
      headline: '결승 드라이브를 지배한 폭발적 러싱 퍼포먼스',
    };
  }

  if (star.position === 'WR') {
    const sbRec = Math.max(112, Math.round(champStats.passingYards * 0.48));
    const catches = Math.max(7, Math.round(sbRec / 14));
    const seasonRec = Math.round(1480 + offBonus * 32 + rng() * 240);
    const seasonTds = Math.round(12 + rng() * 6);
    return {
      playerName: star.name,
      position: 'WR',
      jerseyNumber: star.number,
      teamId: championTeamId,
      superBowlStatLine: `${catches} REC · ${sbRec} YDS · ${Math.min(3, sbTds)} TD`,
      seasonStatLine: `시즌 ${seasonRec.toLocaleString()} REC YDS · ${seasonTds} TD · 정규시즌 ${recordLabel}`,
      headline: '결정적 빅플레이로 슈퍼볼을 결정지은 에이스 리시버',
    };
  }

  // Default QB MVP
  const sbPass = Math.max(238, champStats.passingYards);
  const sbInt = champStats.turnovers > 1 ? 1 : 0;
  const rating = Math.min(
    148.5,
    Number((106.4 + sbTds * 6.8 - sbInt * 12 + rng() * 9).toFixed(1))
  );
  const seasonPass = Math.round(4180 + offBonus * 52 + rng() * 480);
  const seasonTds = Math.round(31 + offBonus * 0.8 + rng() * 8);

  return {
    playerName: star.name,
    position: 'QB',
    jerseyNumber: star.number,
    teamId: championTeamId,
    superBowlStatLine: `${sbPass} PASS YDS · ${sbTds} TD · ${sbInt} INT · RTG ${rating}`,
    seasonStatLine: `시즌 ${seasonPass.toLocaleString()} PASS YDS · ${seasonTds} TD · 정규시즌 ${recordLabel}`,
    headline: '클러치 드라이브를 완벽하게 지휘한 챔피언십 MVP',
  };
}

export function getRoundMatchups(
  postseason: PostseasonState,
  round: ActivePlayoffRound
): PlayoffMatchup[] {
  return postseason.matchups.filter((m) => m.round === round);
}

export function getUserCurrentPlayoffMatchup(
  season: FranchiseSeasonState
): PlayoffMatchup | null {
  const po = season.postseason;
  if (!po || !po.active || po.currentRound === 'COMPLETE') return null;
  return (
    po.matchups.find(
      (m) =>
        m.round === po.currentRound &&
        !m.played &&
        (m.homeTeamId === season.userTeamId || m.awayTeamId === season.userTeamId)
    ) ?? null
  );
}

export type UserPostseasonStatus =
  | 'NOT_STARTED'
  | 'PLAYING'
  | 'BYE'
  | 'ELIMINATED'
  | 'MISSED'
  | 'CHAMPION'
  | 'RUNNER_UP';

export function getUserPostseasonStatus(
  season: FranchiseSeasonState
): UserPostseasonStatus {
  const po = season.postseason;
  if (!po || !po.active) return 'NOT_STARTED';

  if (po.currentRound === 'COMPLETE') {
    if (po.championTeamId === season.userTeamId) return 'CHAMPION';
    if (po.runnerUpTeamId === season.userTeamId) return 'RUNNER_UP';
  }

  const inSeeds =
    po.seeds.AFC.some((s) => s.standing.team.id === season.userTeamId) ||
    po.seeds.NFC.some((s) => s.standing.team.id === season.userTeamId);

  if (!inSeeds) return 'MISSED';

  if (po.currentRound === 'WILD_CARD') {
    const byeCount = po.byeCountPerConf ?? 1;
    const isBye =
      po.seeds.AFC.slice(0, byeCount).some(
        (s) => s.standing.team.id === season.userTeamId
      ) ||
      po.seeds.NFC.slice(0, byeCount).some(
        (s) => s.standing.team.id === season.userTeamId
      );
    if (isBye) return 'BYE';
  }

  const currentMatch = getUserCurrentPlayoffMatchup(season);
  if (currentMatch) return 'PLAYING';

  return 'ELIMINATED';
}

/**
 * Resolves the active Postseason round:
 * - Records user's played playoff game (if provided).
 * - Simulates all remaining unplayed games in the current round with allowTie: false (no ties!).
 * - Automatically generates the next round's matchups (with strict Divisional Reseeding!)
 *   or completes the Super Bowl and generates the Champion + MVP finale payload.
 */
export function resolvePlayoffRound(
  season: FranchiseSeasonState,
  userMatchResult?: {
    gameId: string;
    boxScore: BoxScoreSnapshot;
  },
  rng: RngFn = Math.random
): FranchiseSeasonState {
  const po = season.postseason;
  if (!po || !po.active || po.currentRound === 'COMPLETE') return season;

  const eraRules = getSeasonEraRules(season);
  const activeRound = po.currentRound;
  const seenScoreKeys = [...(season.career?.seenScoreKeys ?? [])];
  const scoreCounts: Record<string, number> = {
    ...(season.career?.scoreCounts ?? {}),
  };
  const newScorigamis: ScorigamiEntry[] = [];

  const updatedMatchups = po.matchups.map((m) => {
    if (m.round !== activeRound || m.played) return m;

    let box: BoxScoreSnapshot;
    if (userMatchResult && m.id === userMatchResult.gameId) {
      box = userMatchResult.boxScore;
      // Defensive guard: playoff live engine prevents ties, but ensure non-tie winner always
      if (box.homeScore === box.awayScore) {
        box = {
          ...box,
          homeScore: box.homeScore + 3,
        };
      }
    } else {
      let homeTeam = getSeasonTeam(season, m.homeTeamId);
      let awayTeam = getSeasonTeam(season, m.awayTeamId);
      const userIsHome = m.homeTeamId === season.userTeamId;
      const userIsAway = m.awayTeamId === season.userTeamId;
      if (userIsHome && !m.neutralSite) {
        const fanHome = getFanHomeAdvantageEffect(
          season.fanSupport ?? INITIAL_FAN_SUPPORT
        );
        if (fanHome.ratingDelta !== 0) {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + fanHome.ratingDelta)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + fanHome.ratingDelta)),
          };
        }
      }
      const irPen = getInjuryOvrPenalties(season.activeInjuries);
      if (irPen.offPenalty > 0 || irPen.defPenalty > 0) {
        if (userIsHome) {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating - irPen.offPenalty)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating - irPen.defPenalty)),
          };
        } else if (userIsAway) {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, Math.min(99, awayTeam.offenseRating - irPen.offPenalty)),
            defenseRating: Math.max(70, Math.min(99, awayTeam.defenseRating - irPen.defPenalty)),
          };
        }
      }
      const diffProfile = DIFFICULTY_PROFILES[season.difficulty ?? DEFAULT_DIFFICULTY];
      if (diffProfile.opponentOvrBoost !== 0) {
        if (userIsHome) {
          awayTeam = {
            ...awayTeam,
            offenseRating: Math.max(70, Math.min(99, awayTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, awayTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        } else if (userIsAway) {
          homeTeam = {
            ...homeTeam,
            offenseRating: Math.max(70, Math.min(99, homeTeam.offenseRating + diffProfile.opponentOvrBoost)),
            defenseRating: Math.max(70, Math.min(99, homeTeam.defenseRating + diffProfile.opponentOvrBoost)),
          };
        }
      }
      box = simulateCpuGame(homeTeam, awayTeam, rng, {
        allowTie: false,
        neutralSite: m.neutralSite,
        twoPointConversionAllowed: eraRules.twoPointConversionAllowed,
        scoringPaceFactor: eraRules.scoringPaceFactor,
      });
    }

    const scori = checkScorigami(seenScoreKeys, box.homeScore, box.awayScore);
    scoreCounts[scori.scoreKey] = (scoreCounts[scori.scoreKey] ?? 0) + 1;
    if (!seenScoreKeys.includes(scori.scoreKey)) {
      seenScoreKeys.push(scori.scoreKey);
    }
    if (scori.isScorigami) {
      newScorigamis.push({
        id: `scori-${season.seasonYear}-${m.id}`,
        scoreKey: scori.scoreKey,
        winnerScore: scori.winnerScore,
        loserScore: scori.loserScore,
        seasonYear: season.seasonYear,
        stageLabel: getPlayoffRoundLabel(activeRound, season.seasonYear).short,
        homeTeamId: m.homeTeamId,
        awayTeamId: m.awayTeamId,
        homeScore: box.homeScore,
        awayScore: box.awayScore,
        isUserGame:
          m.homeTeamId === season.userTeamId ||
          m.awayTeamId === season.userTeamId,
        rarity: scori.rarity,
        tier: scori.tier,
      });
    }

    const homeWon = box.homeScore > box.awayScore;
    return {
      ...m,
      played: true,
      homeScore: box.homeScore,
      awayScore: box.awayScore,
      winnerTeamId: homeWon ? m.homeTeamId : m.awayTeamId,
      winnerSeed: homeWon ? m.homeSeed : m.awaySeed,
      boxScore: box,
      isScorigami: scori.isScorigami,
      scorigamiTier: scori.tier,
    };
  });

  const baseCareer = season.career ?? createInitialCareerStats();
  const nextCareer = {
    ...baseCareer,
    seenScoreKeys,
    scoreCounts,
    scorigamis: [...newScorigamis, ...baseCareer.scorigamis],
  };

  const roundGames = updatedMatchups.filter((m) => m.round === activeRound);

  // Update Fan Support, Owner Trust, Nemesis, Key Players stats & IR healing after playoff round
  let nextFanSupport = season.fanSupport ?? INITIAL_FAN_SUPPORT;
  let nextOwnerTrust = season.ownerTrust ?? INITIAL_OWNER_TRUST;
  let nextFanOwnerUpdate = season.lastFanOwnerUpdate ?? null;
  let nextNemesisList = season.nemesisList ?? [];
  let nextKeyPlayers = ensureSeasonKeyPlayers(season);

  const userPoGame = roundGames.find(
    (g) => g.homeTeamId === season.userTeamId || g.awayTeamId === season.userTeamId
  );
  if (userPoGame && userPoGame.played) {
    const userWon = userPoGame.winnerTeamId === season.userTeamId;
    const oppId =
      userPoGame.homeTeamId === season.userTeamId
        ? userPoGame.awayTeamId
        : userPoGame.homeTeamId;
    const narrative = getOpponentMatchupNarrative(season, oppId);

    const poRes = applyGameResultToFanOwner({
      fanSupport: nextFanSupport,
      ownerTrust: nextOwnerTrust,
      outcome: userWon ? 'WIN' : 'LOSS',
      isPlayoff: true,
      isSuperBowl: activeRound === 'SUPER_BOWL',
      rng,
    });

    if (userWon && narrative && narrative.rewardMultiplier > 1) {
      const extraFan = Math.max(0, poRes.fanDelta);
      const extraOwner = Math.max(0, poRes.ownerDelta);
      nextFanSupport = clampGauge(poRes.fanSupport + extraFan);
      nextOwnerTrust = clampGauge(poRes.ownerTrust + extraOwner);
      nextFanOwnerUpdate = {
        ...poRes,
        fanSupport: nextFanSupport,
        ownerTrust: nextOwnerTrust,
        fanDelta: poRes.fanDelta + extraFan,
        ownerDelta: poRes.ownerDelta + extraOwner,
        reasonSummary: `${narrative.badgeText} 플레이오프 승리 2배 보너스!`,
      };
    } else {
      nextFanSupport = poRes.fanSupport;
      nextOwnerTrust = poRes.ownerTrust;
      nextFanOwnerUpdate = poRes;
    }

    // Playoff eliminator automatically tagged as 🔥 NEMESIS!
    if (!userWon) {
      const oppTeam = getSeasonTeam(season, oppId);
      const roundLabel = getPlayoffRoundLabel(activeRound, season.seasonYear).ko;
      nextNemesisList = mergeNemesisRecords(nextNemesisList, [
        {
          teamId: oppId,
          seasonYear: season.seasonYear,
          reason: 'PLAYOFF_ELIMINATOR',
          detail: `${season.seasonYear} ${roundLabel}에서 우리 팀을 탈락시킨 숙적 (${oppTeam.abbr})`,
        },
      ]);
    }

    if (userPoGame.boxScore) {
      nextKeyPlayers = accumulateKeyPlayersFromGame(
        nextKeyPlayers,
        season.userTeamId,
        userPoGame.boxScore,
        rng
      );
    }
  }

  const irAdvance = advanceInjuriesAfterWeek(season.activeInjuries, rng);

  if (activeRound === 'WILD_CARD') {
    const byeCount = po.byeCountPerConf ?? eraRules.byeCountPerConf;
    const nextMatchups: PlayoffMatchup[] = [...updatedMatchups];
    for (const conf of CONFERENCES) {
      const byeSeeds: AdvancingTeamRef[] = po.seeds[conf]
        .slice(0, byeCount)
        .map((s) => ({
          teamId: s.standing.team.id,
          seed: s.seed,
        }));
      const wcWinners: AdvancingTeamRef[] = roundGames
        .filter((g) => g.conference === conf)
        .map((g) => ({
          teamId: g.winnerTeamId!,
          seed: g.winnerSeed!,
        }));

      const divGames = buildDivisionalMatchupsFromFour(
        conf,
        [...byeSeeds, ...wcWinners],
        eraRules.conferenceLabels[conf]
      );
      nextMatchups.push(...divGames);
    }

    return {
      ...season,
      fanSupport: nextFanSupport,
      ownerTrust: nextOwnerTrust,
      lastFanOwnerUpdate: nextFanOwnerUpdate,
      nemesisList: nextNemesisList,
      activeInjuries: irAdvance.nextInjuries,
      lastInjurySummary: irAdvance.summary,
      keyPlayers: nextKeyPlayers,
      career: nextCareer,
      postseason: {
        ...po,
        currentRound: 'DIVISIONAL',
        matchups: nextMatchups,
      },
    };
  }

  if (activeRound === 'DIVISIONAL') {
    const nextMatchups: PlayoffMatchup[] = [...updatedMatchups];
    for (const conf of CONFERENCES) {
      const divWinners: AdvancingTeamRef[] = roundGames
        .filter((g) => g.conference === conf)
        .map((g) => ({
          teamId: g.winnerTeamId!,
          seed: g.winnerSeed!,
        }));
      nextMatchups.push(
        buildConferenceChampionshipMatchup(
          conf,
          divWinners,
          eraRules.conferenceLabels[conf]
        )
      );
    }

    return {
      ...season,
      fanSupport: nextFanSupport,
      ownerTrust: nextOwnerTrust,
      lastFanOwnerUpdate: nextFanOwnerUpdate,
      nemesisList: nextNemesisList,
      activeInjuries: irAdvance.nextInjuries,
      lastInjurySummary: irAdvance.summary,
      keyPlayers: nextKeyPlayers,
      career: nextCareer,
      postseason: {
        ...po,
        currentRound: 'CONFERENCE',
        matchups: nextMatchups,
      },
    };
  }

  if (activeRound === 'CONFERENCE') {
    const afcGame = roundGames.find((g) => g.conference === 'AFC')!;
    const nfcGame = roundGames.find((g) => g.conference === 'NFC')!;
    const sbMatchup = buildSuperBowlMatchup(
      { teamId: afcGame.winnerTeamId!, seed: afcGame.winnerSeed! },
      { teamId: nfcGame.winnerTeamId!, seed: nfcGame.winnerSeed! },
      season.seasonYear
    );

    return {
      ...season,
      fanSupport: nextFanSupport,
      ownerTrust: nextOwnerTrust,
      lastFanOwnerUpdate: nextFanOwnerUpdate,
      nemesisList: nextNemesisList,
      activeInjuries: irAdvance.nextInjuries,
      lastInjurySummary: irAdvance.summary,
      keyPlayers: nextKeyPlayers,
      career: nextCareer,
      postseason: {
        ...po,
        currentRound: 'SUPER_BOWL',
        matchups: [...updatedMatchups, sbMatchup],
      },
    };
  }

  // SUPER_BOWL completed! Compute Coach of the Year + League MVP & append League Chronicle!
  const sbGame = roundGames[0];
  const championTeamId = sbGame.winnerTeamId!;
  const runnerUpTeamId =
    championTeamId === sbGame.homeTeamId ? sbGame.awayTeamId : sbGame.homeTeamId;
  const superBowlBoxScore = sbGame.boxScore!;
  const mvp = generateSuperBowlMvp(championTeamId, season, superBowlBoxScore, rng);

  const standings = computeStandings(season);
  const seasonAwards = computeSeasonAwards({
    season: { ...season, keyPlayers: nextKeyPlayers },
    standings,
    rng,
  });

  const completedPostseason: PostseasonState = {
    ...po,
    currentRound: 'COMPLETE',
    matchups: updatedMatchups,
    championTeamId,
    runnerUpTeamId,
    superBowlBoxScore,
    mvp,
    seasonAwards,
  };

  const chronicleEntry = buildLeagueChronicleEntry({
    season,
    postseason: completedPostseason,
    standings,
    awards: seasonAwards,
  });
  appendChronicleEntryToSharedArchive(chronicleEntry);

  const existingChronicle = (nextCareer.leagueChronicle ?? []).filter(
    (c) => c.id !== chronicleEntry.id
  );
  const prevCoyYears = nextCareer.coyAwardYears ?? [];
  const earnedNewCoy =
    seasonAwards.coy.isUser && !prevCoyYears.includes(season.seasonYear);
  const finalCareer = {
    ...nextCareer,
    coyAwardsCount: (nextCareer.coyAwardsCount ?? 0) + (earnedNewCoy ? 1 : 0),
    coyAwardYears: earnedNewCoy
      ? [season.seasonYear, ...prevCoyYears]
      : prevCoyYears,
    leagueChronicle: [chronicleEntry, ...existingChronicle],
  };

  return {
    ...season,
    fanSupport: nextFanSupport,
    ownerTrust: nextOwnerTrust,
    lastFanOwnerUpdate: nextFanOwnerUpdate,
    nemesisList: nextNemesisList,
    activeInjuries: irAdvance.nextInjuries,
    lastInjurySummary: irAdvance.summary,
    keyPlayers: nextKeyPlayers,
    career: finalCareer,
    postseason: completedPostseason,
  };
}
