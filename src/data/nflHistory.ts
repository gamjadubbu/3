import {
  NFL_TEAMS,
  getTeamById,
  type Conference,
  type Division,
  type NFLTeam,
} from './nflTeams';
import type { ActivePlayoffRound } from '../engine/playoffs';

export type SeasonEraMode = 'modern' | 'historical';

export interface HistoricalEraRules {
  seasonYear: number;
  eraName: string;
  eraSubtitle: string;
  gamesPerTeam: number;
  totalWeeks: number;
  playoffTeamsPerConf: number;
  byeCountPerConf: number;
  startingPlayoffRound: Exclude<ActivePlayoffRound, 'SUPER_BOWL'>;
  conferenceLabels: Record<Conference, string>;
  conferenceFullNames: Record<Conference, string>;
  divisionLabels: Record<Division, string>;
  twoPointConversionAllowed: boolean;
  /** Era offensive scoring pace multiplier (1960s-70s lower/run-heavy, modern higher) */
  scoringPaceFactor: number;
  /** Era pass vs run flavor note */
  ruleSummary: string;
}

export interface HistoricalTeamIdentity {
  fromYear: number;
  toYear?: number; // undefined = present
  city: string;
  nickname: string;
  abbr: string;
  stadiumName: string;
  conference: Conference;
  division: Division;
  stadiumType?: 'DOME' | 'OUTDOOR';
  climate?: 'DOME' | 'COLD' | 'TEMPERATE' | 'WARM';
  primaryColor?: string;
  secondaryColor?: string;
}

export interface FranchiseHistorySpec {
  debutYear: number;
  /** Inclusive years where the franchise was suspended/inactive (e.g. CLE 1996-1998) */
  inactiveYears?: [number, number];
  /** Authentic 1966 era starting ratings */
  ratings1966?: { offenseRating: number; defenseRating: number };
  /** Ordered chronologically; falls back to modern NFLTeam if no slice matches */
  identities?: HistoricalTeamIdentity[];
}

export interface HistoricalSeasonEvent {
  id: string;
  year: number;
  category: 'ERA' | 'EXPANSION' | 'RELOCATION' | 'MERGER' | 'RULES';
  title: string;
  detail: string;
  teamIds?: string[];
}

export const HISTORICAL_START_YEAR = 1966;
export const MODERN_START_YEAR = 2026;

/**
 * Complete 1966 -> Present NFL/AFL franchise evolution map keyed by canonical team ID.
 * Keeping canonical IDs stable preserves head-to-head records, career stats, and trophies across relocations.
 */
export const FRANCHISE_HISTORY: Record<string, FranchiseHistorySpec> = {
  // === ORIGINAL 1966 AFL FRANCHISES (9 TEAMS) ===
  BUF: {
    debutYear: 1966,
    ratings1966: { offenseRating: 86, defenseRating: 89 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Buffalo',
        nickname: 'Bills',
        abbr: 'BUF',
        stadiumName: 'War Memorial Stadium',
        conference: 'AFC',
        division: 'East',
      },
      {
        fromYear: 1970,
        toYear: 2001,
        city: 'Buffalo',
        nickname: 'Bills',
        abbr: 'BUF',
        stadiumName: 'Rich Stadium',
        conference: 'AFC',
        division: 'East',
      },
    ],
  },
  MIA: {
    debutYear: 1966,
    ratings1966: { offenseRating: 75, defenseRating: 74 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1986,
        city: 'Miami',
        nickname: 'Dolphins',
        abbr: 'MIA',
        stadiumName: 'Orange Bowl',
        conference: 'AFC',
        division: 'East',
      },
      {
        fromYear: 1987,
        toYear: 2001,
        city: 'Miami',
        nickname: 'Dolphins',
        abbr: 'MIA',
        stadiumName: 'Joe Robbie Stadium',
        conference: 'AFC',
        division: 'East',
      },
    ],
  },
  NE: {
    debutYear: 1966,
    ratings1966: { offenseRating: 83, defenseRating: 80 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1970,
        city: 'Boston',
        nickname: 'Patriots',
        abbr: 'BOS',
        stadiumName: 'Fenway Park',
        conference: 'AFC',
        division: 'East',
        primaryColor: '#B91C1C',
        secondaryColor: '#F8FAFC',
      },
      {
        fromYear: 1971,
        toYear: 2001,
        city: 'New England',
        nickname: 'Patriots',
        abbr: 'NE',
        stadiumName: 'Foxboro Stadium',
        conference: 'AFC',
        division: 'East',
      },
    ],
  },
  NYJ: {
    debutYear: 1966,
    ratings1966: { offenseRating: 85, defenseRating: 81 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1983,
        city: 'New York',
        nickname: 'Jets',
        abbr: 'NYJ',
        stadiumName: 'Shea Stadium',
        conference: 'AFC',
        division: 'East',
      },
      {
        fromYear: 1984,
        toYear: 2001,
        city: 'New York',
        nickname: 'Jets',
        abbr: 'NYJ',
        stadiumName: 'Giants Stadium',
        conference: 'AFC',
        division: 'East',
      },
    ],
  },
  TEN: {
    debutYear: 1966,
    ratings1966: { offenseRating: 80, defenseRating: 78 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Houston',
        nickname: 'Oilers',
        abbr: 'HOU',
        stadiumName: 'Rice Stadium',
        conference: 'AFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
        primaryColor: '#0284C7',
        secondaryColor: '#EF4444',
      },
      {
        fromYear: 1970,
        toYear: 1996,
        city: 'Houston',
        nickname: 'Oilers',
        abbr: 'HOU',
        stadiumName: 'Houston Astrodome',
        conference: 'AFC',
        division: 'North', // AFC Central
        stadiumType: 'DOME',
        climate: 'DOME',
        primaryColor: '#0284C7',
        secondaryColor: '#EF4444',
      },
      {
        fromYear: 1997,
        toYear: 1998,
        city: 'Tennessee',
        nickname: 'Oilers',
        abbr: 'TEN',
        stadiumName: 'Liberty Bowl',
        conference: 'AFC',
        division: 'North', // AFC Central
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
        primaryColor: '#0284C7',
        secondaryColor: '#EF4444',
      },
      {
        fromYear: 1999,
        toYear: 2001,
        city: 'Tennessee',
        nickname: 'Titans',
        abbr: 'TEN',
        stadiumName: 'Adelphia Coliseum',
        conference: 'AFC',
        division: 'North', // AFC Central
      },
    ],
  },
  KC: {
    debutYear: 1966,
    ratings1966: { offenseRating: 91, defenseRating: 89 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1971,
        city: 'Kansas City',
        nickname: 'Chiefs',
        abbr: 'KC',
        stadiumName: 'Municipal Stadium',
        conference: 'AFC',
        division: 'West',
      },
      {
        fromYear: 1972,
        toYear: 2001,
        city: 'Kansas City',
        nickname: 'Chiefs',
        abbr: 'KC',
        stadiumName: 'Arrowhead Stadium',
        conference: 'AFC',
        division: 'West',
      },
    ],
  },
  LV: {
    debutYear: 1966,
    ratings1966: { offenseRating: 87, defenseRating: 86 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1981,
        city: 'Oakland',
        nickname: 'Raiders',
        abbr: 'OAK',
        stadiumName: 'Oakland Coliseum',
        conference: 'AFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
      },
      {
        fromYear: 1982,
        toYear: 1994,
        city: 'Los Angeles',
        nickname: 'Raiders',
        abbr: 'LA',
        stadiumName: 'LA Memorial Coliseum',
        conference: 'AFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1995,
        toYear: 2019,
        city: 'Oakland',
        nickname: 'Raiders',
        abbr: 'OAK',
        stadiumName: 'Oakland Coliseum',
        conference: 'AFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
      },
    ],
  },
  LAC: {
    debutYear: 1966,
    ratings1966: { offenseRating: 85, defenseRating: 83 },
    identities: [
      {
        fromYear: 1966,
        toYear: 2016,
        city: 'San Diego',
        nickname: 'Chargers',
        abbr: 'SD',
        stadiumName: 'Jack Murphy Stadium',
        conference: 'AFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
    ],
  },
  DEN: {
    debutYear: 1966,
    ratings1966: { offenseRating: 78, defenseRating: 77 },
    identities: [
      {
        fromYear: 1966,
        toYear: 2000,
        city: 'Denver',
        nickname: 'Broncos',
        abbr: 'DEN',
        stadiumName: 'Mile High Stadium',
        conference: 'AFC',
        division: 'West',
      },
    ],
  },

  // === ORIGINAL 1966 NFL FRANCHISES (15 TEAMS) ===
  GB: {
    debutYear: 1966,
    ratings1966: { offenseRating: 93, defenseRating: 94 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Green Bay',
        nickname: 'Packers',
        abbr: 'GB',
        stadiumName: 'Lambeau Field',
        conference: 'NFC',
        division: 'West',
      },
      {
        fromYear: 1970,
        toYear: 2001,
        city: 'Green Bay',
        nickname: 'Packers',
        abbr: 'GB',
        stadiumName: 'Lambeau Field',
        conference: 'NFC',
        division: 'North', // NFC Central
      },
    ],
  },
  DAL: {
    debutYear: 1966,
    ratings1966: { offenseRating: 91, defenseRating: 88 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1970,
        city: 'Dallas',
        nickname: 'Cowboys',
        abbr: 'DAL',
        stadiumName: 'Cotton Bowl',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1971,
        toYear: 2008,
        city: 'Dallas',
        nickname: 'Cowboys',
        abbr: 'DAL',
        stadiumName: 'Texas Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
    ],
  },
  CLE: {
    debutYear: 1966,
    inactiveYears: [1996, 1998],
    ratings1966: { offenseRating: 88, defenseRating: 85 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Cleveland',
        nickname: 'Browns',
        abbr: 'CLE',
        stadiumName: 'Cleveland Municipal Stadium',
        conference: 'NFC', // Pre-merger NFL!
        division: 'East',
      },
      {
        fromYear: 1970,
        toYear: 1995,
        city: 'Cleveland',
        nickname: 'Browns',
        abbr: 'CLE',
        stadiumName: 'Cleveland Municipal Stadium',
        conference: 'AFC', // Moved to AFC in 1970 merger
        division: 'North', // AFC Central
      },
      {
        fromYear: 1999,
        toYear: 2001,
        city: 'Cleveland',
        nickname: 'Browns',
        abbr: 'CLE',
        stadiumName: 'Cleveland Browns Stadium',
        conference: 'AFC',
        division: 'North',
      },
    ],
  },
  PIT: {
    debutYear: 1966,
    ratings1966: { offenseRating: 78, defenseRating: 80 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Pittsburgh',
        nickname: 'Steelers',
        abbr: 'PIT',
        stadiumName: 'Pitt Stadium',
        conference: 'NFC', // Pre-merger NFL!
        division: 'East',
      },
      {
        fromYear: 1970,
        toYear: 2000,
        city: 'Pittsburgh',
        nickname: 'Steelers',
        abbr: 'PIT',
        stadiumName: 'Three Rivers Stadium',
        conference: 'AFC', // Moved to AFC in 1970 merger
        division: 'North', // AFC Central
      },
    ],
  },
  IND: {
    debutYear: 1966,
    ratings1966: { offenseRating: 90, defenseRating: 88 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Baltimore',
        nickname: 'Colts',
        abbr: 'BAL',
        stadiumName: 'Memorial Stadium',
        conference: 'NFC', // Pre-merger NFL Western!
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
      },
      {
        fromYear: 1970,
        toYear: 1983,
        city: 'Baltimore',
        nickname: 'Colts',
        abbr: 'BAL',
        stadiumName: 'Memorial Stadium',
        conference: 'AFC', // Moved to AFC East in 1970 merger
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
      },
      {
        fromYear: 1984,
        toYear: 2001,
        city: 'Indianapolis',
        nickname: 'Colts',
        abbr: 'IND',
        stadiumName: 'Hoosier Dome',
        conference: 'AFC',
        division: 'East',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  PHI: {
    debutYear: 1966,
    ratings1966: { offenseRating: 82, defenseRating: 80 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1970,
        city: 'Philadelphia',
        nickname: 'Eagles',
        abbr: 'PHI',
        stadiumName: 'Franklin Field',
        conference: 'NFC',
        division: 'East',
      },
      {
        fromYear: 1971,
        toYear: 2002,
        city: 'Philadelphia',
        nickname: 'Eagles',
        abbr: 'PHI',
        stadiumName: 'Veterans Stadium',
        conference: 'NFC',
        division: 'East',
      },
    ],
  },
  ARI: {
    debutYear: 1966,
    ratings1966: { offenseRating: 84, defenseRating: 82 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1987,
        city: 'St. Louis',
        nickname: 'Cardinals',
        abbr: 'STL',
        stadiumName: 'Busch Memorial Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'TEMPERATE',
      },
      {
        fromYear: 1988,
        toYear: 1993,
        city: 'Phoenix',
        nickname: 'Cardinals',
        abbr: 'PHX',
        stadiumName: 'Sun Devil Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1994,
        toYear: 2001,
        city: 'Arizona',
        nickname: 'Cardinals',
        abbr: 'ARI',
        stadiumName: 'Sun Devil Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
    ],
  },
  WAS: {
    debutYear: 1966,
    ratings1966: { offenseRating: 84, defenseRating: 79 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1996,
        city: 'Washington',
        nickname: 'Redskins',
        abbr: 'WAS',
        stadiumName: 'RFK Stadium',
        conference: 'NFC',
        division: 'East',
      },
      {
        fromYear: 1997,
        toYear: 2019,
        city: 'Washington',
        nickname: 'Redskins',
        abbr: 'WAS',
        stadiumName: 'FedExField',
        conference: 'NFC',
        division: 'East',
      },
      {
        fromYear: 2020,
        toYear: 2021,
        city: 'Washington',
        nickname: 'Football Team',
        abbr: 'WFT',
        stadiumName: 'FedExField',
        conference: 'NFC',
        division: 'East',
      },
    ],
  },
  NYG: {
    debutYear: 1966,
    ratings1966: { offenseRating: 77, defenseRating: 76 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1975,
        city: 'New York',
        nickname: 'Giants',
        abbr: 'NYG',
        stadiumName: 'Yankee Stadium',
        conference: 'NFC',
        division: 'East',
      },
      {
        fromYear: 1976,
        toYear: 2009,
        city: 'New York',
        nickname: 'Giants',
        abbr: 'NYG',
        stadiumName: 'Giants Stadium',
        conference: 'NFC',
        division: 'East',
      },
    ],
  },
  ATL: {
    debutYear: 1966,
    ratings1966: { offenseRating: 74, defenseRating: 75 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Atlanta',
        nickname: 'Falcons',
        abbr: 'ATL',
        stadiumName: 'Atlanta Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1970,
        toYear: 1991,
        city: 'Atlanta',
        nickname: 'Falcons',
        abbr: 'ATL',
        stadiumName: 'Atlanta-Fulton Stadium',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1992,
        toYear: 2001,
        city: 'Atlanta',
        nickname: 'Falcons',
        abbr: 'ATL',
        stadiumName: 'Georgia Dome',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  LAR: {
    debutYear: 1966,
    ratings1966: { offenseRating: 85, defenseRating: 90 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1994,
        city: 'Los Angeles',
        nickname: 'Rams',
        abbr: 'LA',
        stadiumName: 'LA Memorial Coliseum',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1995,
        toYear: 2015,
        city: 'St. Louis',
        nickname: 'Rams',
        abbr: 'STL',
        stadiumName: 'Edward Jones Dome',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  SF: {
    debutYear: 1966,
    ratings1966: { offenseRating: 84, defenseRating: 81 },
    identities: [
      {
        fromYear: 1966,
        toYear: 2013,
        city: 'San Francisco',
        nickname: '49ers',
        abbr: 'SF',
        stadiumName: 'Candlestick Park',
        conference: 'NFC',
        division: 'West',
      },
    ],
  },
  CHI: {
    debutYear: 1966,
    ratings1966: { offenseRating: 83, defenseRating: 85 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Chicago',
        nickname: 'Bears',
        abbr: 'CHI',
        stadiumName: 'Wrigley Field',
        conference: 'NFC',
        division: 'West',
      },
      {
        fromYear: 1970,
        toYear: 2001,
        city: 'Chicago',
        nickname: 'Bears',
        abbr: 'CHI',
        stadiumName: 'Soldier Field',
        conference: 'NFC',
        division: 'North',
      },
    ],
  },
  DET: {
    debutYear: 1966,
    ratings1966: { offenseRating: 80, defenseRating: 83 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Detroit',
        nickname: 'Lions',
        abbr: 'DET',
        stadiumName: 'Tiger Stadium',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'COLD',
      },
      {
        fromYear: 1970,
        toYear: 1974,
        city: 'Detroit',
        nickname: 'Lions',
        abbr: 'DET',
        stadiumName: 'Tiger Stadium',
        conference: 'NFC',
        division: 'North',
        stadiumType: 'OUTDOOR',
        climate: 'COLD',
      },
      {
        fromYear: 1975,
        toYear: 2001,
        city: 'Detroit',
        nickname: 'Lions',
        abbr: 'DET',
        stadiumName: 'Pontiac Silverdome',
        conference: 'NFC',
        division: 'North',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  MIN: {
    debutYear: 1966,
    ratings1966: { offenseRating: 82, defenseRating: 83 },
    identities: [
      {
        fromYear: 1966,
        toYear: 1969,
        city: 'Minnesota',
        nickname: 'Vikings',
        abbr: 'MIN',
        stadiumName: 'Metropolitan Stadium',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'OUTDOOR',
        climate: 'COLD',
      },
      {
        fromYear: 1970,
        toYear: 1981,
        city: 'Minnesota',
        nickname: 'Vikings',
        abbr: 'MIN',
        stadiumName: 'Metropolitan Stadium',
        conference: 'NFC',
        division: 'North',
        stadiumType: 'OUTDOOR',
        climate: 'COLD',
      },
      {
        fromYear: 1982,
        toYear: 2001,
        city: 'Minnesota',
        nickname: 'Vikings',
        abbr: 'MIN',
        stadiumName: 'Metrodome',
        conference: 'NFC',
        division: 'North',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },

  // === EXPANSION FRANCHISES (1967 -> 2002) ===
  NO: {
    debutYear: 1967,
    identities: [
      {
        fromYear: 1967,
        toYear: 1969,
        city: 'New Orleans',
        nickname: 'Saints',
        abbr: 'NO',
        stadiumName: 'Tulane Stadium',
        conference: 'NFC',
        division: 'East',
        stadiumType: 'OUTDOOR',
        climate: 'WARM',
      },
      {
        fromYear: 1970,
        toYear: 2001,
        city: 'New Orleans',
        nickname: 'Saints',
        abbr: 'NO',
        stadiumName: 'Louisiana Superdome',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  CIN: {
    debutYear: 1968,
    identities: [
      {
        fromYear: 1968,
        toYear: 1969,
        city: 'Cincinnati',
        nickname: 'Bengals',
        abbr: 'CIN',
        stadiumName: 'Nippert Stadium',
        conference: 'AFC',
        division: 'West',
      },
      {
        fromYear: 1970,
        toYear: 2001,
        city: 'Cincinnati',
        nickname: 'Bengals',
        abbr: 'CIN',
        stadiumName: 'Riverfront Stadium',
        conference: 'AFC',
        division: 'North',
      },
    ],
  },
  SEA: {
    debutYear: 1976,
    identities: [
      {
        fromYear: 1976,
        toYear: 1976,
        city: 'Seattle',
        nickname: 'Seahawks',
        abbr: 'SEA',
        stadiumName: 'Kingdome',
        conference: 'NFC',
        division: 'West',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
      {
        fromYear: 1977,
        toYear: 2001,
        city: 'Seattle',
        nickname: 'Seahawks',
        abbr: 'SEA',
        stadiumName: 'Kingdome',
        conference: 'AFC',
        division: 'West',
        stadiumType: 'DOME',
        climate: 'DOME',
      },
    ],
  },
  TB: {
    debutYear: 1976,
    identities: [
      {
        fromYear: 1976,
        toYear: 1976,
        city: 'Tampa Bay',
        nickname: 'Buccaneers',
        abbr: 'TB',
        stadiumName: 'Tampa Stadium',
        conference: 'AFC',
        division: 'West',
      },
      {
        fromYear: 1977,
        toYear: 2001,
        city: 'Tampa Bay',
        nickname: 'Buccaneers',
        abbr: 'TB',
        stadiumName: 'Tampa Stadium',
        conference: 'NFC',
        division: 'North', // NFC Central
      },
    ],
  },
  CAR: {
    debutYear: 1995,
    identities: [
      {
        fromYear: 1995,
        toYear: 2001,
        city: 'Carolina',
        nickname: 'Panthers',
        abbr: 'CAR',
        stadiumName: 'Ericsson Stadium',
        conference: 'NFC',
        division: 'West',
      },
    ],
  },
  JAX: {
    debutYear: 1995,
    identities: [
      {
        fromYear: 1995,
        toYear: 2001,
        city: 'Jacksonville',
        nickname: 'Jaguars',
        abbr: 'JAX',
        stadiumName: 'Alltel Stadium',
        conference: 'AFC',
        division: 'North', // AFC Central
      },
    ],
  },
  BAL: {
    debutYear: 1996,
    identities: [
      {
        fromYear: 1996,
        toYear: 2001,
        city: 'Baltimore',
        nickname: 'Ravens',
        abbr: 'BAL',
        stadiumName: 'Memorial Stadium',
        conference: 'AFC',
        division: 'North', // AFC Central
      },
    ],
  },
  HOU: {
    debutYear: 2002,
  },
};

/** Historical franchise legends for authentic era Super Bowl MVPs */
export const ERA_FRANCHISE_LEGENDS: Record<
  string,
  { untilYear: number; name: string; position: 'QB' | 'RB' | 'WR'; number: number }[]
> = {
  GB: [
    { untilYear: 1971, name: 'Bart Starr', position: 'QB', number: 15 },
    { untilYear: 2007, name: 'Brett Favre', position: 'QB', number: 4 },
    { untilYear: 2022, name: 'Aaron Rodgers', position: 'QB', number: 12 },
  ],
  KC: [
    { untilYear: 1975, name: 'Len Dawson', position: 'QB', number: 16 },
    { untilYear: 2005, name: 'Priest Holmes', position: 'RB', number: 31 },
  ],
  DAL: [
    { untilYear: 1979, name: 'Roger Staubach', position: 'QB', number: 12 },
    { untilYear: 2000, name: 'Troy Aikman', position: 'QB', number: 8 },
  ],
  IND: [
    { untilYear: 1973, name: 'Johnny Unitas', position: 'QB', number: 19 },
    { untilYear: 2011, name: 'Peyton Manning', position: 'QB', number: 18 },
  ],
  MIA: [
    { untilYear: 1980, name: 'Bob Griese', position: 'QB', number: 12 },
    { untilYear: 1999, name: 'Dan Marino', position: 'QB', number: 13 },
  ],
  PIT: [
    { untilYear: 1983, name: 'Terry Bradshaw', position: 'QB', number: 12 },
    { untilYear: 2021, name: 'Ben Roethlisberger', position: 'QB', number: 7 },
  ],
  SF: [
    { untilYear: 1992, name: 'Joe Montana', position: 'QB', number: 16 },
    { untilYear: 1999, name: 'Steve Young', position: 'QB', number: 8 },
  ],
  NE: [
    { untilYear: 1985, name: 'Steve Grogan', position: 'QB', number: 14 },
    { untilYear: 2019, name: 'Tom Brady', position: 'QB', number: 12 },
  ],
  NYJ: [{ untilYear: 1976, name: 'Joe Namath', position: 'QB', number: 12 }],
  LV: [
    { untilYear: 1979, name: 'Ken Stabler', position: 'QB', number: 12 },
    { untilYear: 1992, name: 'Marcus Allen', position: 'RB', number: 32 },
  ],
  DEN: [{ untilYear: 1998, name: 'John Elway', position: 'QB', number: 7 }],
  BUF: [
    { untilYear: 1977, name: 'O.J. Simpson', position: 'RB', number: 32 },
    { untilYear: 1996, name: 'Jim Kelly', position: 'QB', number: 12 },
  ],
  MIN: [
    { untilYear: 1978, name: 'Fran Tarkenton', position: 'QB', number: 10 },
    { untilYear: 2004, name: 'Randy Moss', position: 'WR', number: 84 },
  ],
  CHI: [{ untilYear: 1987, name: 'Walter Payton', position: 'RB', number: 34 }],
  DET: [{ untilYear: 1998, name: 'Barry Sanders', position: 'RB', number: 20 }],
  LAR: [{ untilYear: 2003, name: 'Kurt Warner', position: 'QB', number: 13 }],
  NO: [{ untilYear: 2020, name: 'Drew Brees', position: 'QB', number: 9 }],
  NYG: [{ untilYear: 2019, name: 'Eli Manning', position: 'QB', number: 10 }],
  WAS: [{ untilYear: 1985, name: 'John Riggins', position: 'RB', number: 44 }],
  LAC: [{ untilYear: 1987, name: 'Dan Fouts', position: 'QB', number: 14 }],
  TEN: [{ untilYear: 1984, name: 'Earl Campbell', position: 'RB', number: 34 }],
};

export function isTeamActiveInYear(
  teamId: string,
  year: number,
  mode: SeasonEraMode = 'modern',
  userTeamId?: string
): boolean {
  if (mode === 'modern') return true;
  const spec = FRANCHISE_HISTORY[teamId];
  if (!spec) return true;
  if (year < spec.debutYear) return false;
  if (spec.inactiveYears) {
    const [from, to] = spec.inactiveYears;
    if (year >= from && year <= to) {
      // Alternate-history safeguard: never deactivate the user's own team mid-dynasty
      if (userTeamId && userTeamId === teamId) return true;
      return false;
    }
  }
  return true;
}

export function resolveTeamForYear(
  teamId: string,
  year: number,
  mode: SeasonEraMode = 'modern'
): NFLTeam {
  const base = getTeamById(teamId);
  if (mode === 'modern') return base;

  const spec = FRANCHISE_HISTORY[teamId];
  if (!spec) return base;

  const match = spec.identities?.find(
    (id) => year >= id.fromYear && (id.toYear === undefined || year <= id.toYear)
  );

  if (!match) return base;

  return {
    ...base,
    city: match.city,
    nickname: match.nickname,
    name: `${match.city} ${match.nickname}`,
    abbr: match.abbr,
    stadiumName: match.stadiumName,
    conference: match.conference,
    division: match.division,
    stadiumType: match.stadiumType ?? base.stadiumType,
    climate: match.climate ?? base.climate,
    primaryColor: match.primaryColor ?? base.primaryColor,
    secondaryColor: match.secondaryColor ?? base.secondaryColor,
  };
}

export function getActiveTeamsForYear(
  year: number,
  mode: SeasonEraMode = 'modern',
  userTeamId?: string
): NFLTeam[] {
  return NFL_TEAMS.filter((t) =>
    isTeamActiveInYear(t.id, year, mode, userTeamId)
  ).map((t) => resolveTeamForYear(t.id, year, mode));
}

export function createHistorical1966Ratings(): Record<
  string,
  { offenseRating: number; defenseRating: number }
> {
  const map: Record<string, { offenseRating: number; defenseRating: number }> =
    {};
  for (const team of NFL_TEAMS) {
    const hist = FRANCHISE_HISTORY[team.id]?.ratings1966;
    if (hist) {
      map[team.id] = { ...hist };
    } else {
      // Expansion franchises start as realistic expansion squads (76-78)
      map[team.id] = { offenseRating: 76, defenseRating: 77 };
    }
  }
  return map;
}

export function getEraRulesForYear(
  seasonYear: number,
  mode: SeasonEraMode = 'modern',
  activeTeamCount?: number
): HistoricalEraRules {
  if (mode === 'modern') {
    return {
      seasonYear,
      eraName: 'MODERN NFL ERA',
      eraSubtitle: '32개 구단 · 17경기 · 14팀 플레이오프',
      gamesPerTeam: 17,
      totalWeeks: 18,
      playoffTeamsPerConf: 7,
      byeCountPerConf: 1,
      startingPlayoffRound: 'WILD_CARD',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'North',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: true,
      scoringPaceFactor: 1.0,
      ruleSummary: '17경기 정규시즌 · 14팀 포스트시즌 · 2포인트 컨버전 허용',
    };
  }

  const count = activeTeamCount ?? getActiveTeamsForYear(seasonYear, 'historical').length;
  const isOddTeamCount = count % 2 === 1;

  // 1966–1969: Pre-Merger AFL vs NFL Era (Super Bowl I–IV)
  if (seasonYear <= 1969) {
    return {
      seasonYear,
      eraName: 'AFL–NFL 대결 시대',
      eraSubtitle: `${count}개 구단 · 14경기 · 양대 리그 챔피언 슈퍼볼 결승`,
      gamesPerTeam: 14,
      totalWeeks: isOddTeamCount ? 15 : 14,
      playoffTeamsPerConf: 2,
      byeCountPerConf: 0,
      startingPlayoffRound: 'CONFERENCE',
      conferenceLabels: { AFC: 'AFL', NFC: 'NFL' },
      conferenceFullNames: {
        AFC: 'AFL · American Football League',
        NFC: 'NFL · National Football League',
      },
      divisionLabels: {
        East: 'Eastern',
        North: 'Central',
        South: 'South',
        West: 'Western',
      },
      twoPointConversionAllowed: true, // AFL had 2PC prior to merger
      scoringPaceFactor: 0.91,
      ruleSummary: '14경기 정규시즌 · AFL/NFL 양대 리그 4팀 결선 · 클래식 러싱 중심 시대',
    };
  }

  // 1970–1977: Post-Merger 8-Team Playoff Era (Super Bowl V–XII)
  if (seasonYear <= 1977) {
    return {
      seasonYear,
      eraName: '합병 직후 클래식 시대',
      eraSubtitle: `${count}개 구단 · 14경기 · 8팀 플레이오프 (디비저널 시작)`,
      gamesPerTeam: 14,
      totalWeeks: isOddTeamCount ? 15 : 14,
      playoffTeamsPerConf: 4,
      byeCountPerConf: 0,
      startingPlayoffRound: 'DIVISIONAL',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'Central',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: false, // 2PC abolished in NFL until 1994!
      scoringPaceFactor: 0.88,
      ruleSummary: '14경기 정규시즌 · 8팀 플레이오프 · 2포인트 컨버전 미도입(XP 전용)',
    };
  }

  // 1978–1989: 16-Game & 10-Team Playoff Era (Super Bowl XIII–XXIV)
  if (seasonYear <= 1989) {
    return {
      seasonYear,
      eraName: '16경기 확대 · 웨스트코스트 시대',
      eraSubtitle: `${count}개 구단 · 16경기 · 10팀 플레이오프 (#1~#3 부전승)`,
      gamesPerTeam: 16,
      totalWeeks: 17,
      playoffTeamsPerConf: 5,
      byeCountPerConf: 3,
      startingPlayoffRound: 'WILD_CARD',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'Central',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: false,
      scoringPaceFactor: 0.95,
      ruleSummary: '16경기 정규시즌 · 10팀 플레이오프(WC #4v#5) · 2포인트 컨버전 미도입',
    };
  }

  // 1990–2001: 12-Team Playoff & Expansion Era (Super Bowl XXV–XXXVI)
  if (seasonYear <= 2001) {
    const hasTwoPt = seasonYear >= 1994;
    return {
      seasonYear,
      eraName: hasTwoPt ? '샐러리캡 & 2PT 도입 시대' : '12팀 플레이오프 개막 시대',
      eraSubtitle: `${count}개 구단 · 16경기 · 12팀 플레이오프 (#1~#2 부전승)`,
      gamesPerTeam: 16,
      totalWeeks: 17,
      playoffTeamsPerConf: 6,
      byeCountPerConf: 2,
      startingPlayoffRound: 'WILD_CARD',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'Central',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: hasTwoPt,
      scoringPaceFactor: hasTwoPt ? 0.97 : 0.95,
      ruleSummary: hasTwoPt
        ? '16경기 · 12팀 플레이오프 · 2포인트 컨버전 공식 허용'
        : '16경기 · 12팀 플레이오프(#1~#2 부전승) · XP 전용',
    };
  }

  // 2002–2019: Modern 32-Team 8-Division Era (Super Bowl XXXVII–LIV)
  if (seasonYear <= 2019) {
    return {
      seasonYear,
      eraName: '32팀 8개 지구 황금 패싱 시대',
      eraSubtitle: '32개 구단 · 16경기 · 12팀 플레이오프 (#1~#2 부전승)',
      gamesPerTeam: 16,
      totalWeeks: 17,
      playoffTeamsPerConf: 6,
      byeCountPerConf: 2,
      startingPlayoffRound: 'WILD_CARD',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'North',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: true,
      scoringPaceFactor: 1.0,
      ruleSummary: '32개 구단 8지구 체제 · 16경기 · 12팀 플레이오프',
    };
  }

  // 2020: 14-Team Playoff Debut (16 games)
  if (seasonYear === 2020) {
    return {
      seasonYear,
      eraName: '14팀 플레이오프 확대 원년',
      eraSubtitle: '32개 구단 · 16경기 · 14팀 플레이오프 (#1 단독 부전승)',
      gamesPerTeam: 16,
      totalWeeks: 17,
      playoffTeamsPerConf: 7,
      byeCountPerConf: 1,
      startingPlayoffRound: 'WILD_CARD',
      conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
      conferenceFullNames: {
        AFC: 'AFC · American Football Conference',
        NFC: 'NFC · National Football Conference',
      },
      divisionLabels: {
        East: 'East',
        North: 'North',
        South: 'South',
        West: 'West',
      },
      twoPointConversionAllowed: true,
      scoringPaceFactor: 1.02,
      ruleSummary: '16경기 · 컨퍼런스당 7팀 진출(총 14팀) · 1번 시드 단독 부전승',
    };
  }

  // 2021+: Modern 17-Game / 14-Team Playoff Era
  return {
    seasonYear,
    eraName: '현대 17경기 NFL 시대',
    eraSubtitle: '32개 구단 · 17경기 · 14팀 플레이오프',
    gamesPerTeam: 17,
    totalWeeks: 18,
    playoffTeamsPerConf: 7,
    byeCountPerConf: 1,
    startingPlayoffRound: 'WILD_CARD',
    conferenceLabels: { AFC: 'AFC', NFC: 'NFC' },
    conferenceFullNames: {
      AFC: 'AFC · American Football Conference',
      NFC: 'NFC · National Football Conference',
    },
    divisionLabels: {
      East: 'East',
      North: 'North',
      South: 'South',
      West: 'West',
    },
    twoPointConversionAllowed: true,
    scoringPaceFactor: 1.0,
    ruleSummary: '17경기 정규시즌 · 14팀 포스트시즌 · 현대 규정 완비',
  };
}

/**
 * Historical NFL Chronicle events surfaced at the start of milestone years.
 */
export function getHistoricalEventsForYear(
  year: number,
  userTeamId?: string
): HistoricalSeasonEvent[] {
  const events: HistoricalSeasonEvent[] = [];

  if (year === 1966) {
    events.push(
      {
        id: 'evt-1966-sb1',
        year: 1966,
        category: 'ERA',
        title: '역사적인 슈퍼볼 I (Super Bowl I) 원년 개막!',
        detail:
          'NFL(15팀)과 신흥 리그 AFL(9팀)이 사상 처음으로 통합 결승전(Super Bowl I) 개최에 합의했습니다. 총 24개 구단이 14경기 정규시즌과 양대 리그 챔피언십을 거쳐 초대 왕좌를 놓고 격돌합니다.',
      },
      {
        id: 'evt-1966-exp',
        year: 1966,
        category: 'EXPANSION',
        title: '신생 구단 데뷔: Miami Dolphins & Atlanta Falcons',
        detail:
          '마이애미 돌핀스(AFL)와 애틀랜타 팰컨스(NFL)가 창단 첫 시즌을 치르며 리그가 24개 팀 체제로 출범합니다.',
        teamIds: ['MIA', 'ATL'],
      }
    );
  }

  if (year === 1967) {
    events.push({
      id: 'evt-1967-no',
      year: 1967,
      category: 'EXPANSION',
      title: '신생 구단 창단: New Orleans Saints 합류 (25팀 체제)',
      detail:
        '뉴올리언스 세인츠가 NFL 16번째 구단으로 합류했습니다. 홀수 구단(25팀) 편성에 따라 정규시즌은 15주(팀당 14경기 + 1 Bye)로 운영됩니다.',
      teamIds: ['NO'],
    });
  }

  if (year === 1968) {
    events.push({
      id: 'evt-1968-cin',
      year: 1968,
      category: 'EXPANSION',
      title: '신생 구단 창단: Cincinnati Bengals 합류 (26팀 체제)',
      detail:
        '전설적 명장 폴 브라운이 이끄는 신시내티 벵골스가 AFL 10번째 구단으로 데뷔하며 리그가 26개 구단으로 확장되었습니다.',
      teamIds: ['CIN'],
    });
  }

  if (year === 1970) {
    events.push(
      {
        id: 'evt-1970-merger',
        year: 1970,
        category: 'MERGER',
        title: '역사적 NFL–AFL 완전 합병! AFC & NFC 출범',
        detail:
          '두 리그가 공식 합병해 AFC(13팀)·NFC(13팀) 양대 컨퍼런스, 각 3개 지구(East·Central·West)로 재편되었습니다. Cleveland Browns, Pittsburgh Steelers, Baltimore Colts가 균형을 맞추기 위해 AFC로 이동했습니다.',
        teamIds: ['CLE', 'PIT', 'IND'],
      },
      {
        id: 'evt-1970-rules',
        year: 1970,
        category: 'RULES',
        title: '8팀 플레이오프 도입 & 2포인트 컨버전 일시 폐지',
        detail:
          '컨퍼런스당 4개 팀(지구 우승 3팀 + 와일드카드 1팀)이 디비저널 라운드부터 경쟁하며, 통합 규정에 따라 2포인트 컨버전이 폐지(1994년 부활 전까지 XP 전용)되었습니다.',
      }
    );
  }

  if (year === 1971) {
    events.push({
      id: 'evt-1971-ne',
      year: 1971,
      category: 'RELOCATION',
      title: '구단명 변경: Boston Patriots → New England Patriots',
      detail:
        '폭스버러 신구장 개장과 함께 보스턴 패트리어츠가 뉴잉글랜드 패트리어츠(NE)로 새 출발합니다.',
      teamIds: ['NE'],
    });
  }

  if (year === 1976) {
    events.push({
      id: 'evt-1976-exp',
      year: 1976,
      category: 'EXPANSION',
      title: '2개 구단 동시 창단: Seattle Seahawks & Tampa Bay Buccaneers (28팀)',
      detail:
        '시애틀 시호크스(NFC West)와 탬파베이 버커니어스(AFC West)가 합류하며 리그가 28개 팀 규모로 커졌습니다.',
      teamIds: ['SEA', 'TB'],
    });
  }

  if (year === 1977) {
    events.push({
      id: 'evt-1977-swap',
      year: 1977,
      category: 'MERGER',
      title: '컨퍼런스 맞교환: Seahawks(AFC West) ↔ Buccaneers(NFC Central)',
      detail:
        '창단 2년 차를 맞은 시애틀과 탬파베이가 예정된 컨퍼런스 스왑을 완료했습니다.',
      teamIds: ['SEA', 'TB'],
    });
  }

  if (year === 1978) {
    events.push({
      id: 'evt-1978-rules',
      year: 1978,
      category: 'RULES',
      title: '정규시즌 16경기 확대 & 10팀 플레이오프 출범!',
      detail:
        '정규시즌이 14경기에서 16경기로 확대되고, 컨퍼런스당 5개 팀(#4 vs #5 와일드카드 단판전 신설)이 격돌하는 10팀 플레이오프 시대가 열렸습니다.',
    });
  }

  if (year === 1982) {
    events.push({
      id: 'evt-1982-la-raiders',
      year: 1982,
      category: 'RELOCATION',
      title: '연고지 이전: Oakland Raiders → Los Angeles Raiders',
      detail:
        '오클랜드 레이더스가 로스앤젤레스 메모리얼 콜리세움으로 연고지를 이전했습니다.',
      teamIds: ['LV'],
    });
  }

  if (year === 1984) {
    events.push({
      id: 'evt-1984-ind',
      year: 1984,
      category: 'RELOCATION',
      title: '연고지 이전: Baltimore Colts → Indianapolis Colts',
      detail:
        '볼티모어 콜츠가 인디애나폴리스 후지어 돔으로 연고지를 옮겨 인디애나폴리스 콜츠(IND)로 재탄생했습니다.',
      teamIds: ['IND'],
    });
  }

  if (year === 1988) {
    events.push({
      id: 'evt-1988-phx',
      year: 1988,
      category: 'RELOCATION',
      title: '연고지 이전: St. Louis Cardinals → Phoenix Cardinals',
      detail:
        '세인트루이스 카디널스가 애리조나주 피닉스로 연고지를 이전했습니다.',
      teamIds: ['ARI'],
    });
  }

  if (year === 1990) {
    events.push({
      id: 'evt-1990-po12',
      year: 1990,
      category: 'RULES',
      title: '12팀 플레이오프 확대 개편 (#1·#2 시드 부전승)',
      detail:
        '포스트시즌 진출 팀이 12팀(컨퍼런스당 6팀)으로 확대되어 와일드카드 라운드(#3v#6, #4v#5)가 더욱 치열해졌습니다.',
    });
  }

  if (year === 1994) {
    events.push(
      {
        id: 'evt-1994-2pt',
        year: 1994,
        category: 'RULES',
        title: '규정 혁신: NFL 2포인트 컨버전(2PT) 공식 도입!',
        detail:
          '24년 만에 2포인트 컨버전 규정이 공식 도입되어 4쿼터 막판 극적인 역전 전략이 가능해졌습니다.',
      },
      {
        id: 'evt-1994-ari',
        year: 1994,
        category: 'RELOCATION',
        title: '구단명 변경: Phoenix Cardinals → Arizona Cardinals',
        detail: '피닉스 카디널스가 애리조나 카디널스(ARI)로 구단명을 변경했습니다.',
        teamIds: ['ARI'],
      }
    );
  }

  if (year === 1995) {
    events.push(
      {
        id: 'evt-1995-exp',
        year: 1995,
        category: 'EXPANSION',
        title: '신생 구단 창단: Carolina Panthers & Jacksonville Jaguars (30팀)',
        detail:
          '캐롤라이나 팬서스(NFC West)와 잭슨빌 재규어스(AFC Central)가 데뷔하며 NFL이 30개 팀 시대에 돌입했습니다.',
        teamIds: ['CAR', 'JAX'],
      },
      {
        id: 'evt-1995-reloc',
        year: 1995,
        category: 'RELOCATION',
        title: '대규모 연고지 이동: St. Louis Rams 출범 & Oakland Raiders 복귀',
        detail:
          'LA 램스가 세인트루이스로 이전하고, LA 레이더스는 13년 만에 오클랜드로 복귀했습니다.',
        teamIds: ['LAR', 'LV'],
      }
    );
  }

  if (year === 1996) {
    const isUserBrowns = userTeamId === 'CLE';
    events.push({
      id: 'evt-1996-bal',
      year: 1996,
      category: 'EXPANSION',
      title: 'Baltimore Ravens 창단 & 클리블랜드 격변',
      detail: isUserBrowns
        ? '볼티모어 레이븐스(BAL)가 AFC Central에 합류했습니다. 실제 역사에서는 브라운스가 3년간 휴면했으나, 감독님의 구단 지휘를 위해 대체 역사로 클리블랜드가 계속 참가합니다!'
        : '볼티모어 레이븐스(BAL)가 창단해 AFC Central에 합류했으며, 클리블랜드 브라운스는 1999년 재창단 전까지 3시즌간 활동을 중단합니다.',
      teamIds: ['BAL', 'CLE'],
    });
  }

  if (year === 1997) {
    events.push({
      id: 'evt-1997-ten',
      year: 1997,
      category: 'RELOCATION',
      title: '연고지 이전: Houston Oilers → Tennessee Oilers',
      detail:
        '휴스턴 오일러스가 테네시주로 연고지를 이전하며 테네시 오일러스로 재편되었습니다.',
      teamIds: ['TEN'],
    });
  }

  if (year === 1999) {
    events.push(
      {
        id: 'evt-1999-cle',
        year: 1999,
        category: 'EXPANSION',
        title: 'Cleveland Browns 화려한 복귀! (31팀 체제)',
        detail:
          '클리블랜드 브라운스가 신구장과 함께 NFL에 공식 복귀하며 31개 구단 체제가 되었습니다.',
        teamIds: ['CLE'],
      },
      {
        id: 'evt-1999-titans',
        year: 1999,
        category: 'RELOCATION',
        title: '구단명 변경: Tennessee Oilers → Tennessee Titans',
        detail: '테네시 오일러스가 테네시 타이탄스(TEN)로 리브랜딩했습니다.',
        teamIds: ['TEN'],
      }
    );
  }

  if (year === 2002) {
    events.push(
      {
        id: 'evt-2002-hou',
        year: 2002,
        category: 'EXPANSION',
        title: 'Houston Texans 창단 — 현대 NFL 32개 구단 완성!',
        detail:
          '휴스턴 텍산스(HOU)가 32번째 구단으로 합류하며 NFL의 현대 32팀 체제가 완성되었습니다.',
        teamIds: ['HOU'],
      },
      {
        id: 'evt-2002-realign',
        year: 2002,
        category: 'MERGER',
        title: '대규모 8개 지구(East·North·South·West) 재편 완료',
        detail:
          'AFC·NFC 각 4개 지구(지구당 4팀) 체제가 출범했습니다. Seattle Seahawks가 NFC West로 복귀하고, AFC/NFC South 지구가 신설되었습니다.',
        teamIds: ['SEA', 'HOU', 'IND', 'TEN', 'JAX', 'TB', 'CAR', 'NO', 'ATL'],
      }
    );
  }

  if (year === 2016) {
    events.push({
      id: 'evt-2016-lar',
      year: 2016,
      category: 'RELOCATION',
      title: '연고지 복귀: St. Louis Rams → Los Angeles Rams',
      detail: '세인트루이스 램스가 21년 만에 로스앤젤레스로 복귀했습니다.',
      teamIds: ['LAR'],
    });
  }

  if (year === 2017) {
    events.push({
      id: 'evt-2017-lac',
      year: 2017,
      category: 'RELOCATION',
      title: '연고지 이전: San Diego Chargers → Los Angeles Chargers',
      detail: '샌디에이고 차저스가 로스앤젤레스로 연고지를 옮겼습니다.',
      teamIds: ['LAC'],
    });
  }

  if (year === 2020) {
    events.push(
      {
        id: 'evt-2020-lv',
        year: 2020,
        category: 'RELOCATION',
        title: '연고지 이전: Oakland Raiders → Las Vegas Raiders',
        detail:
          '오클랜드 레이더스가 라스베이거스 얼리전트 스타디움으로 이전하고, 워싱턴은 Washington Football Team으로 리브랜딩했습니다.',
        teamIds: ['LV', 'WAS'],
      },
      {
        id: 'evt-2020-po14',
        year: 2020,
        category: 'RULES',
        title: '현대 14팀 플레이오프 확대 (#1 시드 단독 부전승)',
        detail:
          '컨퍼런스당 7팀(총 14팀)이 진출하는 현대 플레이오프 제도가 시작되었습니다.',
      }
    );
  }

  if (year === 2021) {
    events.push({
      id: 'evt-2021-17g',
      year: 2021,
      category: 'RULES',
      title: '정규시즌 17경기 / 18주 체제 도입!',
      detail: '43년 만에 정규시즌이 팀당 17경기(18주 일정)로 확대되었습니다.',
    });
  }

  if (year === 2022) {
    events.push({
      id: 'evt-2022-was',
      year: 2022,
      category: 'RELOCATION',
      title: '구단명 변경: Washington Football Team → Washington Commanders',
      detail: '워싱턴이 커맨더스(WAS)로 새 시대를 열었습니다.',
      teamIds: ['WAS'],
    });
  }

  return events;
}

export const HISTORICAL_MILESTONE_YEARS = [
  1966, 1967, 1968, 1970, 1971, 1976, 1977, 1978, 1982, 1984, 1988, 1990, 1994,
  1995, 1996, 1997, 1999, 2002, 2016, 2017, 2020, 2021, 2022,
] as const;
