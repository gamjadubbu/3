import { resolveTeamForYear } from '../data/nflHistory';
import type { DraftProspectCard, FreeAgentCard } from './franchiseMeta';
import type { RngFn } from './simulator';
import type { BoxScoreSnapshot } from './types';

// ============================================================================
// Franchise Key Players (핵심 스타 3인방) & Jersey Retirement (영구결번 헌정식)
// ============================================================================

export type KeyPlayerSlot = 'QB' | 'SKILL' | 'DEFENSE';

export interface KeyPlayerCareerStats {
  gamesPlayed: number;
  passYards: number;
  passTds: number;
  rushYards: number;
  recYards: number;
  skillTds: number;
  sacks: number;
  interceptions: number;
  tackles: number;
}

export interface FranchiseKeyPlayer {
  id: string;
  slot: KeyPlayerSlot;
  roleTitleKo: string; // '공격 사령관' | '에이스 스킬' | '수비 캡틴'
  name: string;
  position: 'QB' | 'RB' | 'WR' | 'DE' | 'LB' | 'CB';
  jerseyNumber: number;
  age: number;
  joinedYear: number;
  teamId: string;
  stats: KeyPlayerCareerStats;
}

export interface RetiredLegendRecord {
  id: string;
  playerName: string;
  position: FranchiseKeyPlayer['position'];
  slot: KeyPlayerSlot;
  jerseyNumber: number;
  teamId: string;
  teamAbbr: string;
  teamName: string;
  primaryColor: string;
  secondaryColor: string;
  retiredYear: number;
  retiredAge: number;
  seasonsPlayed: number;
  careerStatSummary: string;
  stats: KeyPlayerCareerStats;
}

export interface JerseyRetirementCeremonyEvent {
  legend: RetiredLegendRecord;
  successor: FranchiseKeyPlayer;
  headline: string;
  dialogue: string;
  fanSupportBonus: number; // +10%
}

interface TrioTemplate {
  qb: { name: string; number: number; age: number };
  skill: { name: string; pos: 'RB' | 'WR'; number: number; age: number };
  def: { name: string; pos: 'DE' | 'LB' | 'CB'; number: number; age: number };
}

export const FRANCHISE_LEGENDS_STORAGE_KEY = 'nfl_hc_sim_franchise_legends_v1';

export function createEmptyKeyPlayerStats(): KeyPlayerCareerStats {
  return {
    gamesPlayed: 0,
    passYards: 0,
    passTds: 0,
    rushYards: 0,
    recYards: 0,
    skillTds: 0,
    sacks: 0,
    interceptions: 0,
    tackles: 0,
  };
}

const MODERN_TRIO_ROSTERS: Record<string, TrioTemplate> = {
  KC: {
    qb: { name: 'Patrick Mahomes', number: 15, age: 30 },
    skill: { name: 'Rashee Rice', pos: 'WR', number: 4, age: 25 },
    def: { name: 'Chris Jones', pos: 'DE', number: 95, age: 31 },
  },
  BUF: {
    qb: { name: 'Josh Allen', number: 17, age: 29 },
    skill: { name: 'James Cook', pos: 'RB', number: 4, age: 26 },
    def: { name: 'Matt Milano', pos: 'LB', number: 58, age: 31 },
  },
  BAL: {
    qb: { name: 'Lamar Jackson', number: 8, age: 29 },
    skill: { name: 'Derrick Henry', pos: 'RB', number: 22, age: 32 },
    def: { name: 'Roquan Smith', pos: 'LB', number: 0, age: 28 },
  },
  CIN: {
    qb: { name: 'Joe Burrow', number: 9, age: 29 },
    skill: { name: "Ja'Marr Chase", pos: 'WR', number: 1, age: 26 },
    def: { name: 'Trey Hendrickson', pos: 'DE', number: 91, age: 31 },
  },
  HOU: {
    qb: { name: 'C.J. Stroud', number: 7, age: 24 },
    skill: { name: 'Nico Collins', pos: 'WR', number: 12, age: 26 },
    def: { name: 'Will Anderson Jr.', pos: 'DE', number: 51, age: 24 },
  },
  LAC: {
    qb: { name: 'Justin Herbert', number: 10, age: 28 },
    skill: { name: 'Ladd McConkey', pos: 'WR', number: 15, age: 24 },
    def: { name: 'Khalil Mack', pos: 'LB', number: 52, age: 34 },
  },
  MIA: {
    qb: { name: 'Tua Tagovailoa', number: 1, age: 28 },
    skill: { name: 'Tyreek Hill', pos: 'WR', number: 10, age: 32 },
    def: { name: 'Jalen Ramsey', pos: 'CB', number: 5, age: 31 },
  },
  DEN: {
    qb: { name: 'Bo Nix', number: 10, age: 26 },
    skill: { name: 'Courtland Sutton', pos: 'WR', number: 14, age: 30 },
    def: { name: 'Patrick Surtain II', pos: 'CB', number: 2, age: 25 },
  },
  PIT: {
    qb: { name: 'Russell Wilson', number: 3, age: 35 },
    skill: { name: 'George Pickens', pos: 'WR', number: 14, age: 25 },
    def: { name: 'T.J. Watt', pos: 'LB', number: 90, age: 31 },
  },
  JAX: {
    qb: { name: 'Trevor Lawrence', number: 16, age: 26 },
    skill: { name: 'Brian Thomas Jr.', pos: 'WR', number: 7, age: 23 },
    def: { name: 'Josh Hines-Allen', pos: 'DE', number: 41, age: 28 },
  },
  IND: {
    qb: { name: 'Anthony Richardson', number: 5, age: 23 },
    skill: { name: 'Jonathan Taylor', pos: 'RB', number: 28, age: 27 },
    def: { name: 'DeForest Buckner', pos: 'DE', number: 99, age: 32 },
  },
  CLE: {
    qb: { name: 'Deshaun Watson', number: 4, age: 30 },
    skill: { name: 'Nick Chubb', pos: 'RB', number: 24, age: 30 },
    def: { name: 'Myles Garrett', pos: 'DE', number: 95, age: 30 },
  },
  NYJ: {
    qb: { name: 'Aaron Rodgers', number: 8, age: 35 },
    skill: { name: 'Garrett Wilson', pos: 'WR', number: 5, age: 25 },
    def: { name: 'Sauce Gardner', pos: 'CB', number: 1, age: 25 },
  },
  NE: {
    qb: { name: 'Drake Maye', number: 10, age: 23 },
    skill: { name: 'Rhamondre Stevenson', pos: 'RB', number: 38, age: 28 },
    def: { name: 'Christian Gonzalez', pos: 'CB', number: 0, age: 23 },
  },
  LV: {
    qb: { name: 'Aidan O’Connell', number: 12, age: 27 },
    skill: { name: 'Jakobi Meyers', pos: 'WR', number: 16, age: 29 },
    def: { name: 'Maxx Crosby', pos: 'DE', number: 98, age: 28 },
  },
  TEN: {
    qb: { name: 'Will Levis', number: 8, age: 26 },
    skill: { name: 'Tony Pollard', pos: 'RB', number: 20, age: 28 },
    def: { name: 'Jeffery Simmons', pos: 'DE', number: 98, age: 28 },
  },
  PHI: {
    qb: { name: 'Jalen Hurts', number: 1, age: 27 },
    skill: { name: 'Saquon Barkley', pos: 'RB', number: 26, age: 29 },
    def: { name: 'Jalen Carter', pos: 'DE', number: 98, age: 24 },
  },
  DET: {
    qb: { name: 'Jared Goff', number: 16, age: 31 },
    skill: { name: 'Amon-Ra St. Brown', pos: 'WR', number: 14, age: 26 },
    def: { name: 'Aidan Hutchinson', pos: 'DE', number: 97, age: 25 },
  },
  SF: {
    qb: { name: 'Brock Purdy', number: 13, age: 26 },
    skill: { name: 'Christian McCaffrey', pos: 'RB', number: 23, age: 29 },
    def: { name: 'Nick Bosa', pos: 'DE', number: 97, age: 28 },
  },
  GB: {
    qb: { name: 'Jordan Love', number: 10, age: 27 },
    skill: { name: 'Josh Jacobs', pos: 'RB', number: 8, age: 28 },
    def: { name: 'Jaire Alexander', pos: 'CB', number: 23, age: 29 },
  },
  MIN: {
    qb: { name: 'J.J. McCarthy', number: 9, age: 23 },
    skill: { name: 'Justin Jefferson', pos: 'WR', number: 18, age: 26 },
    def: { name: 'Jonathan Greenard', pos: 'DE', number: 58, age: 28 },
  },
  WAS: {
    qb: { name: 'Jayden Daniels', number: 5, age: 25 },
    skill: { name: 'Terry McLaurin', pos: 'WR', number: 17, age: 30 },
    def: { name: 'Bobby Wagner', pos: 'LB', number: 54, age: 35 },
  },
  LAR: {
    qb: { name: 'Matthew Stafford', number: 9, age: 35 },
    skill: { name: 'Puka Nacua', pos: 'WR', number: 17, age: 24 },
    def: { name: 'Jared Verse', pos: 'DE', number: 8, age: 25 },
  },
  TB: {
    qb: { name: 'Baker Mayfield', number: 6, age: 30 },
    skill: { name: 'Mike Evans', pos: 'WR', number: 13, age: 32 },
    def: { name: 'Lavonte David', pos: 'LB', number: 54, age: 35 },
  },
  DAL: {
    qb: { name: 'Dak Prescott', number: 4, age: 32 },
    skill: { name: 'CeeDee Lamb', pos: 'WR', number: 88, age: 26 },
    def: { name: 'Micah Parsons', pos: 'LB', number: 11, age: 26 },
  },
  SEA: {
    qb: { name: 'Geno Smith', number: 7, age: 35 },
    skill: { name: 'Jaxon Smith-Njigba', pos: 'WR', number: 11, age: 24 },
    def: { name: 'Devon Witherspoon', pos: 'CB', number: 21, age: 25 },
  },
  ATL: {
    qb: { name: 'Michael Penix Jr.', number: 9, age: 25 },
    skill: { name: 'Bijan Robinson', pos: 'RB', number: 7, age: 24 },
    def: { name: 'A.J. Terrell', pos: 'CB', number: 24, age: 27 },
  },
  ARI: {
    qb: { name: 'Kyler Murray', number: 1, age: 28 },
    skill: { name: 'Marvin Harrison Jr.', pos: 'WR', number: 18, age: 23 },
    def: { name: 'Budda Baker', pos: 'CB', number: 3, age: 30 },
  },
  CHI: {
    qb: { name: 'Caleb Williams', number: 18, age: 24 },
    skill: { name: 'DJ Moore', pos: 'WR', number: 2, age: 28 },
    def: { name: 'Montez Sweat', pos: 'DE', number: 98, age: 29 },
  },
  NO: {
    qb: { name: 'Derek Carr', number: 4, age: 34 },
    skill: { name: 'Alvin Kamara', pos: 'RB', number: 41, age: 30 },
    def: { name: 'Demario Davis', pos: 'LB', number: 56, age: 35 },
  },
  NYG: {
    qb: { name: 'Jaxson Dart', number: 6, age: 23 },
    skill: { name: 'Malik Nabers', pos: 'WR', number: 1, age: 22 },
    def: { name: 'Dexter Lawrence', pos: 'DE', number: 97, age: 28 },
  },
  CAR: {
    qb: { name: 'Bryce Young', number: 9, age: 24 },
    skill: { name: 'Chuba Hubbard', pos: 'RB', number: 30, age: 26 },
    def: { name: 'Jaycee Horn', pos: 'CB', number: 8, age: 26 },
  },
};

// Authentic 1966+ Historical Dynasty Trio Legends (grouped by franchise & era cutoff)
const HISTORICAL_TRIO_LEGENDS: Record<
  string,
  Array<{ untilYear: number; trio: TrioTemplate }>
> = {
  GB: [
    {
      untilYear: 1973,
      trio: {
        qb: { name: 'Bart Starr', number: 15, age: 32 },
        skill: { name: 'Jim Taylor', pos: 'RB', number: 31, age: 30 },
        def: { name: 'Ray Nitschke', pos: 'LB', number: 66, age: 29 },
      },
    },
    {
      untilYear: 1991,
      trio: {
        qb: { name: 'Lynn Dickey', number: 12, age: 28 },
        skill: { name: 'James Lofton', pos: 'WR', number: 80, age: 24 },
        def: { name: 'Willie Buchanon', pos: 'CB', number: 28, age: 26 },
      },
    },
    {
      untilYear: 2007,
      trio: {
        qb: { name: 'Brett Favre', number: 4, age: 25 },
        skill: { name: 'Sterling Sharpe', pos: 'WR', number: 84, age: 28 },
        def: { name: 'Reggie White', pos: 'DE', number: 92, age: 32 },
      },
    },
    {
      untilYear: 2022,
      trio: {
        qb: { name: 'Aaron Rodgers', number: 12, age: 27 },
        skill: { name: 'Davante Adams', pos: 'WR', number: 17, age: 26 },
        def: { name: 'Charles Woodson', pos: 'CB', number: 21, age: 33 },
      },
    },
  ],
  KC: [
    {
      untilYear: 1977,
      trio: {
        qb: { name: 'Len Dawson', number: 16, age: 31 },
        skill: { name: 'Otis Taylor', pos: 'WR', number: 89, age: 24 },
        def: { name: 'Bobby Bell', pos: 'LB', number: 78, age: 26 },
      },
    },
    {
      untilYear: 1999,
      trio: {
        qb: { name: 'Joe Montana', number: 19, age: 34 },
        skill: { name: 'Marcus Allen', pos: 'RB', number: 32, age: 32 },
        def: { name: 'Derrick Thomas', pos: 'LB', number: 58, age: 25 },
      },
    },
  ],
  DAL: [
    {
      untilYear: 1979,
      trio: {
        qb: { name: 'Roger Staubach', number: 12, age: 28 },
        skill: { name: 'Tony Dorsett', pos: 'RB', number: 33, age: 24 },
        def: { name: 'Bob Lilly', pos: 'DE', number: 74, age: 29 },
      },
    },
    {
      untilYear: 2000,
      trio: {
        qb: { name: 'Troy Aikman', number: 8, age: 26 },
        skill: { name: 'Emmitt Smith', pos: 'RB', number: 22, age: 24 },
        def: { name: 'Deion Sanders', pos: 'CB', number: 21, age: 28 },
      },
    },
  ],
  PIT: [
    {
      untilYear: 1984,
      trio: {
        qb: { name: 'Terry Bradshaw', number: 12, age: 25 },
        skill: { name: 'Franco Harris', pos: 'RB', number: 32, age: 24 },
        def: { name: 'Joe Greene', pos: 'DE', number: 75, age: 27 },
      },
    },
    {
      untilYear: 2020,
      trio: {
        qb: { name: 'Ben Roethlisberger', number: 7, age: 26 },
        skill: { name: 'Hines Ward', pos: 'WR', number: 86, age: 30 },
        def: { name: 'James Harrison', pos: 'LB', number: 92, age: 30 },
      },
    },
  ],
  SF: [
    {
      untilYear: 1978,
      trio: {
        qb: { name: 'John Brodie', number: 12, age: 31 },
        skill: { name: 'Gene Washington', pos: 'WR', number: 18, age: 24 },
        def: { name: 'Jimmy Johnson', pos: 'CB', number: 37, age: 28 },
      },
    },
    {
      untilYear: 1999,
      trio: {
        qb: { name: 'Joe Montana', number: 16, age: 28 },
        skill: { name: 'Jerry Rice', pos: 'WR', number: 80, age: 25 },
        def: { name: 'Ronnie Lott', pos: 'CB', number: 42, age: 27 },
      },
    },
  ],
  MIA: [
    {
      untilYear: 1980,
      trio: {
        qb: { name: 'Bob Griese', number: 12, age: 26 },
        skill: { name: 'Larry Csonka', pos: 'RB', number: 39, age: 26 },
        def: { name: 'Nick Buoniconti', pos: 'LB', number: 85, age: 31 },
      },
    },
    {
      untilYear: 1999,
      trio: {
        qb: { name: 'Dan Marino', number: 13, age: 25 },
        skill: { name: 'Mark Duper', pos: 'WR', number: 85, age: 27 },
        def: { name: 'Zach Thomas', pos: 'LB', number: 54, age: 24 },
      },
    },
  ],
  LV: [
    {
      untilYear: 1982,
      trio: {
        qb: { name: 'Ken Stabler', number: 12, age: 29 },
        skill: { name: 'Fred Biletnikoff', pos: 'WR', number: 25, age: 27 },
        def: { name: 'Willie Brown', pos: 'CB', number: 24, age: 29 },
      },
    },
    {
      untilYear: 2005,
      trio: {
        qb: { name: 'Rich Gannon', number: 12, age: 34 },
        skill: { name: 'Tim Brown', pos: 'WR', number: 81, age: 31 },
        def: { name: 'Howie Long', pos: 'DE', number: 75, age: 29 },
      },
    },
  ],
  CHI: [
    {
      untilYear: 1974,
      trio: {
        qb: { name: 'Billy Wade', number: 9, age: 33 },
        skill: { name: 'Gale Sayers', pos: 'RB', number: 40, age: 23 },
        def: { name: 'Dick Butkus', pos: 'LB', number: 51, age: 24 },
      },
    },
    {
      untilYear: 1995,
      trio: {
        qb: { name: 'Jim McMahon', number: 9, age: 26 },
        skill: { name: 'Walter Payton', pos: 'RB', number: 34, age: 30 },
        def: { name: 'Mike Singletary', pos: 'LB', number: 50, age: 27 },
      },
    },
  ],
  NYJ: [
    {
      untilYear: 1977,
      trio: {
        qb: { name: 'Joe Namath', number: 12, age: 24 },
        skill: { name: 'Don Maynard', pos: 'WR', number: 13, age: 31 },
        def: { name: 'Gerry Philbin', pos: 'DE', number: 81, age: 26 },
      },
    },
  ],
  NE: [
    {
      untilYear: 1988,
      trio: {
        qb: { name: 'Steve Grogan', number: 14, age: 25 },
        skill: { name: 'Stanley Morgan', pos: 'WR', number: 86, age: 25 },
        def: { name: 'Andre Tippett', pos: 'LB', number: 56, age: 26 },
      },
    },
    {
      untilYear: 2019,
      trio: {
        qb: { name: 'Tom Brady', number: 12, age: 28 },
        skill: { name: 'Randy Moss', pos: 'WR', number: 81, age: 30 },
        def: { name: 'Ty Law', pos: 'CB', number: 24, age: 29 },
      },
    },
  ],
  IND: [
    {
      untilYear: 1975,
      trio: {
        qb: { name: 'Johnny Unitas', number: 19, age: 33 },
        skill: { name: 'Raymond Berry', pos: 'WR', number: 82, age: 32 },
        def: { name: 'Mike Curtis', pos: 'LB', number: 32, age: 25 },
      },
    },
    {
      untilYear: 2011,
      trio: {
        qb: { name: 'Peyton Manning', number: 18, age: 29 },
        skill: { name: 'Marvin Harrison', pos: 'WR', number: 88, age: 31 },
        def: { name: 'Dwight Freeney', pos: 'DE', number: 93, age: 26 },
      },
    },
  ],
  DEN: [
    {
      untilYear: 1982,
      trio: {
        qb: { name: 'Craig Morton', number: 7, age: 32 },
        skill: { name: 'Floyd Little', pos: 'RB', number: 44, age: 26 },
        def: { name: 'Randy Gradishar', pos: 'LB', number: 53, age: 25 },
      },
    },
    {
      untilYear: 1999,
      trio: {
        qb: { name: 'John Elway', number: 7, age: 30 },
        skill: { name: 'Terrell Davis', pos: 'RB', number: 30, age: 25 },
        def: { name: 'Steve Atwater', pos: 'CB', number: 27, age: 28 },
      },
    },
  ],
  MIN: [
    {
      untilYear: 1980,
      trio: {
        qb: { name: 'Fran Tarkenton', number: 10, age: 28 },
        skill: { name: 'Chuck Foreman', pos: 'RB', number: 44, age: 25 },
        def: { name: 'Alan Page', pos: 'DE', number: 88, age: 25 },
      },
    },
  ],
  NYG: [
    {
      untilYear: 1979,
      trio: {
        qb: { name: 'Fran Tarkenton', number: 10, age: 28 },
        skill: { name: 'Homer Jones', pos: 'WR', number: 45, age: 26 },
        def: { name: 'Spider Lockhart', pos: 'CB', number: 43, age: 25 },
      },
    },
    {
      untilYear: 1995,
      trio: {
        qb: { name: 'Phil Simms', number: 11, age: 30 },
        skill: { name: 'Joe Morris', pos: 'RB', number: 20, age: 26 },
        def: { name: 'Lawrence Taylor', pos: 'LB', number: 56, age: 27 },
      },
    },
  ],
  PHI: [
    {
      untilYear: 1985,
      trio: {
        qb: { name: 'Ron Jaworski', number: 7, age: 28 },
        skill: { name: 'Harold Carmichael', pos: 'WR', number: 17, age: 28 },
        def: { name: 'Chuck Bednarik', pos: 'LB', number: 60, age: 31 },
      },
    },
    {
      untilYear: 2009,
      trio: {
        qb: { name: 'Donovan McNabb', number: 5, age: 28 },
        skill: { name: 'Brian Westbrook', pos: 'RB', number: 36, age: 26 },
        def: { name: 'Brian Dawkins', pos: 'CB', number: 20, age: 30 },
      },
    },
  ],
  BUF: [
    {
      untilYear: 1978,
      trio: {
        qb: { name: 'Jack Kemp', number: 15, age: 31 },
        skill: { name: 'O.J. Simpson', pos: 'RB', number: 32, age: 25 },
        def: { name: 'Butch Byrd', pos: 'CB', number: 42, age: 26 },
      },
    },
    {
      untilYear: 1998,
      trio: {
        qb: { name: 'Jim Kelly', number: 12, age: 30 },
        skill: { name: 'Thurman Thomas', pos: 'RB', number: 34, age: 25 },
        def: { name: 'Bruce Smith', pos: 'DE', number: 78, age: 28 },
      },
    },
  ],
};

const HISTORICAL_GENERIC_QB = [
  'Johnny Starr',
  'Sonny Jurgensen',
  'Roman Gabriel',
  'Ken Anderson',
  'Dan Fouts',
  'Warren Moon',
];
const HISTORICAL_GENERIC_SKILL = [
  'Lance Alworth',
  'Charley Taylor',
  'Earl Campbell',
  'Steve Largent',
  'Eric Dickerson',
  'Barry Sanders',
];
const HISTORICAL_GENERIC_DEF = [
  'Deacon Jones',
  'Jack Lambert',
  'Mel Blount',
  'Jack Youngblood',
  'Lee Roy Selmon',
  'Junior Seau',
];

const NEXT_GEN_QB_NAMES = [
  'Caleb Vance',
  'Trevor Cole',
  'Jaxon Mercer',
  'Lucas Sterling',
  'Devin Holloway',
  'Marcus Kane',
];
const NEXT_GEN_SKILL_NAMES = [
  'Tyrell Brooks',
  'Darius Vance',
  'Malik Carter',
  'Jaylen Pierce',
  'Treyvon Bell',
  'Isaiah Cross',
];
const NEXT_GEN_DEF_NAMES = [
  'Dante Thorne',
  'Khalil Vance',
  'Quentin Graves',
  'Micah Steele',
  'Jalen Reid',
  'Caleb Maddox',
];

function deterministicIdx(seed: string, len: number): number {
  let h = 0;
  for (let i = 0; i < seed.length; i += 1) {
    h = (h * 33 + seed.charCodeAt(i)) >>> 0;
  }
  return h % len;
}

/**
 * Generates the initial Franchise Key Players Trio (QB, Ace Skill RB/WR, Defense Captain DE/LB/CB)
 * using real era legends in Historical mode and real modern franchise stars in Modern mode.
 */
export function createInitialKeyPlayers(
  teamId: string,
  seasonYear: number,
  mode: 'modern' | 'historical'
): FranchiseKeyPlayer[] {
  let trio: TrioTemplate | null = null;

  if (mode === 'historical') {
    const eraList = HISTORICAL_TRIO_LEGENDS[teamId];
    if (eraList) {
      const found = eraList.find((e) => seasonYear <= e.untilYear);
      if (found) trio = found.trio;
    }
    if (!trio && seasonYear < 2015) {
      const i = deterministicIdx(`${teamId}-${Math.floor(seasonYear / 10)}`, 6);
      trio = {
        qb: { name: HISTORICAL_GENERIC_QB[i], number: 12, age: 27 },
        skill: {
          name: HISTORICAL_GENERIC_SKILL[i],
          pos: i % 2 === 0 ? 'RB' : 'WR',
          number: i % 2 === 0 ? 32 : 84,
          age: 25,
        },
        def: {
          name: HISTORICAL_GENERIC_DEF[i],
          pos: i % 3 === 0 ? 'DE' : i % 3 === 1 ? 'LB' : 'CB',
          number: i % 3 === 0 ? 75 : i % 3 === 1 ? 55 : 24,
          age: 26,
        },
      };
    }
  }

  if (!trio) {
    trio = MODERN_TRIO_ROSTERS[teamId] ?? {
      qb: { name: 'Franchise QB', number: 12, age: 26 },
      skill: { name: 'Ace Playmaker', pos: 'WR', number: 11, age: 24 },
      def: { name: 'Defensive Captain', pos: 'DE', number: 99, age: 27 },
    };
  }

  return [
    {
      id: `kp-${teamId}-qb-${seasonYear}`,
      slot: 'QB',
      roleTitleKo: '공격 사령관',
      name: trio.qb.name,
      position: 'QB',
      jerseyNumber: trio.qb.number,
      age: trio.qb.age,
      joinedYear: seasonYear,
      teamId,
      stats: createEmptyKeyPlayerStats(),
    },
    {
      id: `kp-${teamId}-skill-${seasonYear}`,
      slot: 'SKILL',
      roleTitleKo: '에이스 스킬',
      name: trio.skill.name,
      position: trio.skill.pos,
      jerseyNumber: trio.skill.number,
      age: trio.skill.age,
      joinedYear: seasonYear,
      teamId,
      stats: createEmptyKeyPlayerStats(),
    },
    {
      id: `kp-${teamId}-def-${seasonYear}`,
      slot: 'DEFENSE',
      roleTitleKo: '수비 캡틴',
      name: trio.def.name,
      position: trio.def.pos,
      jerseyNumber: trio.def.number,
      age: trio.def.age,
      joinedYear: seasonYear,
      teamId,
      stats: createEmptyKeyPlayerStats(),
    },
  ];
}

/**
 * Accumulates realistic game statistics from a completed regular-season or playoff BoxScoreSnapshot
 * onto the team's 3 Franchise Key Players.
 */
export function accumulateKeyPlayersFromGame(
  keyPlayers: FranchiseKeyPlayer[],
  userTeamId: string,
  boxScore: BoxScoreSnapshot | null | undefined,
  rng: RngFn = Math.random
): FranchiseKeyPlayer[] {
  if (!boxScore || keyPlayers.length === 0) return keyPlayers;
  const userIsHome = boxScore.homeTeam.id === userTeamId;
  const userIsAway = boxScore.awayTeam.id === userTeamId;
  if (!userIsHome && !userIsAway) return keyPlayers;

  const myStats = userIsHome ? boxScore.stats.home : boxScore.stats.away;
  const oppStats = userIsHome ? boxScore.stats.away : boxScore.stats.home;
  const myScore = userIsHome ? boxScore.homeScore : boxScore.awayScore;

  const estTotalTds = Math.max(0, Math.round(myScore / 8.5));
  const passRatio =
    myStats.totalYards > 0 ? myStats.passingYards / myStats.totalYards : 0.62;
  const qbTds = Math.max(
    0,
    Math.min(estTotalTds, Math.round(estTotalTds * passRatio + (rng() > 0.6 ? 1 : 0)))
  );
  const qbPassYards = Math.max(0, Math.round(myStats.passingYards));

  return keyPlayers.map((p) => {
    const s = p.stats;
    if (p.slot === 'QB') {
      return {
        ...p,
        stats: {
          ...s,
          gamesPlayed: s.gamesPlayed + 1,
          passYards: s.passYards + qbPassYards,
          passTds: s.passTds + qbTds,
        },
      };
    }
    if (p.slot === 'SKILL') {
      if (p.position === 'RB') {
        const rbRush = Math.max(
          18,
          Math.round(myStats.rushingYards * (0.64 + rng() * 0.16))
        );
        const rbRec = Math.round(14 + rng() * 26);
        const rbTd =
          estTotalTds > 0 && rng() < 0.58
            ? 1 + (rbRush >= 115 && rng() < 0.4 ? 1 : 0)
            : 0;
        return {
          ...p,
          stats: {
            ...s,
            gamesPlayed: s.gamesPlayed + 1,
            rushYards: s.rushYards + rbRush,
            recYards: s.recYards + rbRec,
            skillTds: s.skillTds + rbTd,
          },
        };
      }
      // WR
      const wrRec = Math.max(
        24,
        Math.round(myStats.passingYards * (0.34 + rng() * 0.14))
      );
      const wrTd =
        qbTds > 0 && rng() < 0.55
          ? 1 + (wrRec >= 120 && rng() < 0.35 ? 1 : 0)
          : 0;
      return {
        ...p,
        stats: {
          ...s,
          gamesPlayed: s.gamesPlayed + 1,
          recYards: s.recYards + wrRec,
          skillTds: s.skillTds + wrTd,
        },
      };
    }

    // DEFENSE captain (DE / LB / CB)
    const teamSacks = myStats.sacks;
    const oppTurnovers = oppStats.turnovers;
    const addedSacks =
      p.position === 'DE'
        ? Math.min(3, Math.round(teamSacks * 0.45 + (rng() < 0.45 ? 1 : 0)))
        : p.position === 'LB'
          ? Math.min(2, Math.round(teamSacks * 0.25 + (rng() < 0.28 ? 1 : 0)))
          : rng() < 0.08
            ? 1
            : 0;
    const addedInts =
      p.position === 'CB'
        ? oppTurnovers > 0 && rng() < 0.52
          ? 1
          : rng() < 0.14
            ? 1
            : 0
        : p.position === 'LB'
          ? oppTurnovers > 0 && rng() < 0.24
            ? 1
            : 0
          : 0;
    const addedTackles =
      p.position === 'LB'
        ? 6 + Math.floor(rng() * 6)
        : p.position === 'CB'
          ? 3 + Math.floor(rng() * 4)
          : 3 + Math.floor(rng() * 5);

    return {
      ...p,
      stats: {
        ...s,
        gamesPlayed: s.gamesPlayed + 1,
        sacks: s.sacks + addedSacks,
        interceptions: s.interceptions + addedInts,
        tackles: s.tackles + addedTackles,
      },
    };
  });
}

export function formatKeyPlayerPrimaryStat(p: FranchiseKeyPlayer): string {
  const s = p.stats;
  if (p.slot === 'QB') {
    return `${s.passYards.toLocaleString()} PASS YDS · ${s.passTds} TD`;
  }
  if (p.slot === 'SKILL') {
    const totalYds = p.position === 'RB' ? s.rushYards : s.recYards;
    const unit = p.position === 'RB' ? 'RUSH YDS' : 'REC YDS';
    return `${totalYds.toLocaleString()} ${unit} · ${s.skillTds} TD`;
  }
  return `${s.sacks} SACK · ${s.interceptions} INT · ${s.tackles} TKL`;
}

/**
 * Evaluates offseason aging (+1) on the 3 Key Players.
 * Any star surpassing age 35 (age >= 35 turning 36+) retires with a
 * 🏆 Jersey Retirement Ceremony Event (+10% Fan Support, archived to Legends Hall)
 * and is replaced by a fresh successor star for the upcoming season.
 */
export function evaluateOffseasonKeyPlayerRetirements(params: {
  keyPlayers: FranchiseKeyPlayer[];
  teamId: string;
  seasonYear: number;
  mode: 'modern' | 'historical';
  draftedCards?: DraftProspectCard[];
  signedFaCards?: FreeAgentCard[];
  rng?: RngFn;
}): {
  nextKeyPlayers: FranchiseKeyPlayer[];
  retirements: JerseyRetirementCeremonyEvent[];
} {
  const {
    keyPlayers,
    teamId,
    seasonYear,
    mode,
    draftedCards = [],
    signedFaCards = [],
    rng = Math.random,
  } = params;
  const team = resolveTeamForYear(teamId, seasonYear, mode);
  const nextSeasonYear = seasonYear + 1;
  const retirements: JerseyRetirementCeremonyEvent[] = [];

  const nextKeyPlayers: FranchiseKeyPlayer[] = keyPlayers.map((player) => {
    const nextAge = player.age + 1;
    // Retire when player surpasses 35 (i.e. nextAge > 35 -> age 35+ at end of season)
    if (nextAge <= 35) {
      return {
        ...player,
        age: nextAge,
      };
    }

    const seasonsPlayed = Math.max(1, seasonYear - player.joinedYear + 1);
    const statSummary = formatKeyPlayerPrimaryStat(player);
    const legend: RetiredLegendRecord = {
      id: `legend-${teamId}-${player.jerseyNumber}-${seasonYear}-${player.slot}`,
      playerName: player.name,
      position: player.position,
      slot: player.slot,
      jerseyNumber: player.jerseyNumber,
      teamId,
      teamAbbr: team.abbr,
      teamName: team.name,
      primaryColor: team.primaryColor,
      secondaryColor: team.secondaryColor,
      retiredYear: seasonYear,
      retiredAge: player.age,
      seasonsPlayed,
      careerStatSummary: statSummary,
      stats: { ...player.stats },
    };

    // Prefer a freshly drafted/signed player matching the slot if available
    const pickMatchingNewcomer = (): { name: string; pos: FranchiseKeyPlayer['position']; age: number } | null => {
      const allDraft = draftedCards;
      const allFa = signedFaCards;
      if (player.slot === 'QB') {
        const d = allDraft.find((c) => c.position === 'QB');
        if (d) return { name: d.name, pos: 'QB', age: 22 };
        const f = allFa.find((c) => c.position === 'QB');
        if (f) return { name: f.name, pos: 'QB', age: Math.min(30, f.age) };
      } else if (player.slot === 'SKILL') {
        const d = allDraft.find((c) => c.position === 'RB' || c.position === 'WR');
        if (d) return { name: d.name, pos: d.position as 'RB' | 'WR', age: 22 };
        const f = allFa.find((c) => c.position === 'RB' || c.position === 'WR');
        if (f) return { name: f.name, pos: f.position as 'RB' | 'WR', age: Math.min(29, f.age) };
      } else {
        const d = allDraft.find((c) =>
          ['DE', 'EDGE', 'DL', 'LB', 'CB'].includes(c.position)
        );
        if (d) {
          const pos: 'DE' | 'LB' | 'CB' =
            d.position === 'CB' ? 'CB' : d.position === 'LB' ? 'LB' : 'DE';
          return { name: d.name, pos, age: 22 };
        }
        const f = allFa.find((c) =>
          ['DE', 'EDGE', 'DL', 'LB', 'CB'].includes(c.position)
        );
        if (f) {
          const pos: 'DE' | 'LB' | 'CB' =
            f.position === 'CB' ? 'CB' : f.position === 'LB' ? 'LB' : 'DE';
          return { name: f.name, pos, age: Math.min(30, f.age) };
        }
      }
      return null;
    };

    const newcomer = pickMatchingNewcomer();
    const fallbackNum =
      player.slot === 'QB'
        ? 10 + Math.floor(rng() * 8)
        : player.slot === 'SKILL'
          ? 1 + Math.floor(rng() * 19)
          : 50 + Math.floor(rng() * 48);
    // Avoid reusing the retired jersey number!
    const safeNumber =
      fallbackNum === player.jerseyNumber ? fallbackNum + 1 : fallbackNum;

    let successor: FranchiseKeyPlayer;
    if (newcomer) {
      successor = {
        id: `kp-${teamId}-${player.slot}-${nextSeasonYear}`,
        slot: player.slot,
        roleTitleKo: player.roleTitleKo,
        name: newcomer.name,
        position: newcomer.pos,
        jerseyNumber: safeNumber,
        age: newcomer.age,
        joinedYear: nextSeasonYear,
        teamId,
        stats: createEmptyKeyPlayerStats(),
      };
    } else {
      const idx = Math.floor(rng() * 6);
      const name =
        player.slot === 'QB'
          ? NEXT_GEN_QB_NAMES[idx]
          : player.slot === 'SKILL'
            ? NEXT_GEN_SKILL_NAMES[idx]
            : NEXT_GEN_DEF_NAMES[idx];
      successor = {
        id: `kp-${teamId}-${player.slot}-${nextSeasonYear}`,
        slot: player.slot,
        roleTitleKo: player.roleTitleKo,
        name,
        position: player.position,
        jerseyNumber: safeNumber,
        age: 22 + Math.floor(rng() * 3),
        joinedYear: nextSeasonYear,
        teamId,
        stats: createEmptyKeyPlayerStats(),
      };
    }

    retirements.push({
      legend,
      successor,
      headline: `🏆 ${team.abbr} #${player.jerseyNumber} ${player.name} 등번호 영구결번 헌정식`,
      dialogue: `"${team.name}의 살아있는 전설 #${player.jerseyNumber} ${player.name}(${player.position}, ${player.age}세)가 통산 ${statSummary}의 위대한 발자취를 남기고 명예롭게 은퇴합니다. 구단은 그의 등번호 #${player.jerseyNumber}번을 영구결번으로 헌정하며, 홈 팬들의 뜨거운 기립박수가 쏟아지고 있습니다! (팬 민심 +10%)"`,
      fanSupportBonus: 10,
    });

    return successor;
  });

  return { nextKeyPlayers, retirements };
}

export function loadSharedFranchiseLegends(): RetiredLegendRecord[] {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(FRANCHISE_LEGENDS_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as RetiredLegendRecord[]) : [];
  } catch {
    return [];
  }
}

export function appendLegendsToSharedArchive(
  additions: RetiredLegendRecord[]
): RetiredLegendRecord[] {
  if (additions.length === 0) return loadSharedFranchiseLegends();
  const current = loadSharedFranchiseLegends();
  const byId = new Map<string, RetiredLegendRecord>();
  for (const l of current) byId.set(l.id, l);
  for (const l of additions) byId.set(l.id, l);
  const next = Array.from(byId.values())
    .sort((a, b) => b.retiredYear - a.retiredYear)
    .slice(0, 60);
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(
        FRANCHISE_LEGENDS_STORAGE_KEY,
        JSON.stringify(next)
      );
    }
  } catch {
    // Ignore storage quota errors cleanly
  }
  return next;
}

export function mergeFranchiseLegends(
  careerLegends?: RetiredLegendRecord[],
  sharedLegends?: RetiredLegendRecord[]
): RetiredLegendRecord[] {
  const byId = new Map<string, RetiredLegendRecord>();
  for (const l of sharedLegends ?? []) byId.set(l.id, l);
  for (const l of careerLegends ?? []) byId.set(l.id, l);
  return Array.from(byId.values()).sort((a, b) => b.retiredYear - a.retiredYear);
}
