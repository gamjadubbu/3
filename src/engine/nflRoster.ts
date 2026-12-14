import type { SeasonEraMode } from '../data/nflHistory';
import type {
  DraftProspectCard,
  FreeAgentCard,
  TradeDeadlineChoice,
} from './franchiseMeta';
import {
  createEmptyKeyPlayerStats,
  createInitialKeyPlayers,
  type FranchiseKeyPlayer,
  type JerseyRetirementCeremonyEvent,
} from './keyPlayers';
import type { OffseasonTurnoverReport } from './offseasonRebalance';
import type { RngFn } from './simulator';

export type NflPlayerOrigin = 'INITIAL' | 'DRAFT' | 'FREE_AGENCY' | 'TRADE';
export type NflDepartureReason =
  | 'TRADED'
  | 'FREE_AGENCY_EXIT'
  | 'RETIRED'
  | 'CAP_CUT';

export interface NflRosterPlayer {
  id: string;
  name: string;
  position: string;
  side: 'OFF' | 'DEF' | 'ST';
  jerseyNumber: number;
  age: number;
  origin: NflPlayerOrigin;
  acquiredYear: number;
  college?: string;
  archetype?: string;
  offenseDelta?: number;
  defenseDelta?: number;
  note: string;
  isKeyStarter?: boolean;
  keySlot?: 'QB' | 'SKILL' | 'DEFENSE';
  departedYear?: number;
  departureReason?: NflDepartureReason;
  departureNote?: string;
}

const SUPPORTING_OFF_NAMES = [
  'Trent Mitchell',
  'Garrett Holloway',
  'Marcus Vance',
  'Dalton Brooks',
  'Cole Ramirez',
  'Austin Mercer',
  'Bryce Thornton',
  'Devon Callahan',
  'Connor Hayes',
  'Jalen Foster',
  'Brandon Yates',
  'Kyle Whitfield',
];

const SUPPORTING_DEF_NAMES = [
  'Darius Grant',
  'Khalil Dawson',
  'Isaiah Mercer',
  'Terrell Sutton',
  'Quentin Brooks',
  'Myles Bennett',
  'Camden Pierce',
  'Jordan Hale',
  'Malik Crawford',
  'Xavier Patton',
  'Devin Ramsey',
  'Tyson Walker',
];

const TRADE_ACQUISITION_OFF: {
  name: string;
  position: 'WR' | 'RB' | 'TE' | 'OT';
  age: number;
  archetype: string;
}[] = [
  { name: 'Davante Sterling', position: 'WR', age: 29, archetype: '베테랑 #1 라우트 러너' },
  { name: 'Amari Calloway', position: 'WR', age: 28, archetype: '클러치 딥스렛 리시버' },
  { name: 'Alvin Mercer', position: 'RB', age: 27, archetype: '올라운드 듀얼 스렛 RB' },
  { name: 'Trenton Kincaid', position: 'OT', age: 29, archetype: '프로볼 블라인드사이드 태클' },
  { name: 'Dallas Vance', position: 'TE', age: 28, archetype: '레드존 미스매치 타이트엔드' },
];

const TRADE_ACQUISITION_DEF: {
  name: string;
  position: 'EDGE' | 'CB' | 'LB' | 'S';
  age: number;
  archetype: string;
}[] = [
  { name: 'Brian Thornton', position: 'EDGE', age: 27, archetype: '엘리트 스피드 패스러셔' },
  { name: 'Marshon Brooks', position: 'CB', age: 28, archetype: '셧다운 맨투맨 코너백' },
  { name: 'Haason Calhoun', position: 'EDGE', age: 29, archetype: '블리츠 스페셜리스트' },
  { name: 'Derwin Maddox', position: 'S', age: 28, archetype: '하이브리드 수비 리더' },
  { name: 'Roquan Holloway', position: 'LB', age: 27, archetype: '사이드라인-투-사이드 태클러' },
];

function stableHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

export function inferNflSide(position: string): 'OFF' | 'DEF' | 'ST' {
  const p = position.toUpperCase();
  if (['K', 'P', 'LS'].includes(p)) return 'ST';
  if (['QB', 'RB', 'WR', 'TE', 'OL', 'OT', 'LT', 'RT', 'OG', 'C', 'FB'].includes(p)) {
    return 'OFF';
  }
  return 'DEF';
}

function pickNflJersey(position: string, seed: string, used: Set<number>): number {
  const h = stableHash(seed);
  const p = position.toUpperCase();
  let base = 20;
  let span = 25;
  if (p === 'QB' || p === 'K' || p === 'P') {
    base = 1;
    span = 19;
  } else if (p === 'WR' || p === 'TE') {
    base = 10;
    span = 18;
  } else if (p === 'RB') {
    base = 20;
    span = 18;
  } else if (['OL', 'OT', 'LT', 'RT', 'OG', 'C'].includes(p)) {
    base = 60;
    span = 19;
  } else if (['DE', 'EDGE', 'DT', 'DL'].includes(p)) {
    base = 90;
    span = 10;
  } else if (p === 'LB') {
    base = 50;
    span = 10;
  } else {
    base = 20;
    span = 19;
  }
  for (let offset = 0; offset < span + 30; offset += 1) {
    const candidate = base + ((h + offset) % span);
    if (!used.has(candidate)) {
      used.add(candidate);
      return candidate;
    }
  }
  return 49;
}

/**
 * Builds the starting NFL core roster (3 Franchise Key Players + 3 supporting starters)
 * so trades, FA exits, retirements, draft picks, and FA signings dynamically reshape the squad.
 */
export function buildInitialNflUserRoster(
  teamId: string,
  seasonYear: number,
  mode: SeasonEraMode = 'modern',
  existingKeyPlayers?: FranchiseKeyPlayer[]
): NflRosterPlayer[] {
  const keyPlayers =
    existingKeyPlayers && existingKeyPlayers.length === 3
      ? existingKeyPlayers
      : createInitialKeyPlayers(teamId, seasonYear, mode);

  const usedNumbers = new Set<number>(keyPlayers.map((k) => k.jerseyNumber));
  const usedNames = new Set<string>(keyPlayers.map((k) => k.name));

  const core: NflRosterPlayer[] = keyPlayers.map((kp) => ({
    id: `nfl-init-${kp.id}`,
    name: kp.name,
    position: kp.position,
    side: inferNflSide(kp.position),
    jerseyNumber: kp.jerseyNumber,
    age: kp.age,
    origin: 'INITIAL',
    acquiredYear: kp.joinedYear,
    archetype: kp.roleTitleKo,
    note: `${kp.roleTitleKo} · 프랜차이즈 핵심 주전`,
    isKeyStarter: true,
    keySlot: kp.slot,
  }));

  const pickSupporting = (pool: string[], seed: string): string => {
    const start = stableHash(seed) % pool.length;
    for (let i = 0; i < pool.length; i += 1) {
      const candidate = pool[(start + i) % pool.length];
      if (!usedNames.has(candidate)) {
        usedNames.add(candidate);
        return candidate;
      }
    }
    return `${teamId} Veteran`;
  };

  const supportingDefs: {
    pos: string;
    side: 'OFF' | 'DEF';
    age: number;
    archetype: string;
    note: string;
    pool: string[];
  }[] = [
    {
      pos: 'OT',
      side: 'OFF',
      age: 29,
      archetype: '주전 오펜시브 라인',
      note: '포켓 보호를 책임지는 베테랑 태클',
      pool: SUPPORTING_OFF_NAMES,
    },
    {
      pos: 'TE',
      side: 'OFF',
      age: 27,
      archetype: '주전 타이트엔드',
      note: '3rd 다운과 레드존을 책임지는 타깃',
      pool: SUPPORTING_OFF_NAMES,
    },
    {
      pos: 'CB',
      side: 'DEF',
      age: 28,
      archetype: '주전 세컨더리',
      note: '패스 커버리지를 이끄는 베테랑 수비수',
      pool: SUPPORTING_DEF_NAMES,
    },
  ];

  const supporting: NflRosterPlayer[] = supportingDefs.map((tpl, idx) => {
    const seed = `${teamId}-${seasonYear}-sup-${idx}-${tpl.pos}`;
    const name = pickSupporting(tpl.pool, seed);
    return {
      id: `nfl-sup-${teamId}-${seasonYear}-${idx}`,
      name,
      position: tpl.pos,
      side: tpl.side,
      jerseyNumber: pickNflJersey(tpl.pos, seed, usedNumbers),
      age: tpl.age,
      origin: 'INITIAL',
      acquiredYear: seasonYear,
      archetype: tpl.archetype,
      note: tpl.note,
    };
  });

  return [...core, ...supporting];
}

export function ensureNflUserRoster(params: {
  userTeamId: string;
  seasonYear: number;
  mode?: SeasonEraMode;
  keyPlayers?: FranchiseKeyPlayer[];
  userRoster?: NflRosterPlayer[];
  departedPlayers?: NflRosterPlayer[];
}): { active: NflRosterPlayer[]; departed: NflRosterPlayer[] } {
  if (Array.isArray(params.userRoster) && params.userRoster.length > 0) {
    return {
      active: params.userRoster,
      departed: Array.isArray(params.departedPlayers)
        ? params.departedPlayers
        : [],
    };
  }
  return {
    active: buildInitialNflUserRoster(
      params.userTeamId,
      params.seasonYear,
      params.mode ?? 'modern',
      params.keyPlayers
    ),
    departed: Array.isArray(params.departedPlayers) ? params.departedPlayers : [],
  };
}

/**
 * Applies mid-season Trade Deadline roster transactions:
 * - BUYER: adds a named veteran star acquisition to active roster.
 * - SELLER: removes a veteran on the chosen side from active roster and logs them in departedPlayers as TRADED.
 */
export function applyTradeDeadlineToNflRoster(params: {
  activeRoster: NflRosterPlayer[];
  departedPlayers: NflRosterPlayer[];
  keyPlayers: FranchiseKeyPlayer[];
  choice: TradeDeadlineChoice;
  seasonYear: number;
  teamId: string;
}): {
  nextRoster: NflRosterPlayer[];
  nextDeparted: NflRosterPlayer[];
  nextKeyPlayers: FranchiseKeyPlayer[];
  acquiredPlayer?: NflRosterPlayer;
  tradedOutPlayer?: NflRosterPlayer;
} {
  const {
    activeRoster,
    departedPlayers,
    keyPlayers,
    choice,
    seasonYear,
    teamId,
  } = params;

  if (choice.type === 'PASS') {
    return {
      nextRoster: activeRoster,
      nextDeparted: departedPlayers,
      nextKeyPlayers: keyPlayers,
    };
  }

  const usedNumbers = new Set(activeRoster.map((p) => p.jerseyNumber));
  const existingNames = new Set([
    ...activeRoster.map((p) => p.name),
    ...departedPlayers.map((p) => p.name),
  ]);

  if (choice.type === 'BUYER') {
    const pool =
      choice.target === 'OFF' ? TRADE_ACQUISITION_OFF : TRADE_ACQUISITION_DEF;
    const h = stableHash(`${teamId}-${seasonYear}-${choice.target}`);
    const picked =
      pool.find((c) => !existingNames.has(c.name)) ?? pool[h % pool.length];

    const acquired: NflRosterPlayer = {
      id: `nfl-trade-${seasonYear}-${choice.target}-${h % 9999}`,
      name: picked.name,
      position: picked.position,
      side: choice.target,
      jerseyNumber: pickNflJersey(
        picked.position,
        `${teamId}-${seasonYear}-${picked.name}`,
        usedNumbers
      ),
      age: picked.age,
      origin: 'TRADE',
      acquiredYear: seasonYear,
      archetype: picked.archetype,
      offenseDelta: choice.target === 'OFF' ? 3 : 0,
      defenseDelta: choice.target === 'DEF' ? 3 : 0,
      note: `${seasonYear} 트레이드 데드라인 윈나우 영입 (${choice.target === 'OFF' ? 'OFF +3' : 'DEF +3'})`,
    };

    return {
      nextRoster: [acquired, ...activeRoster],
      nextDeparted: departedPlayers,
      nextKeyPlayers: keyPlayers,
      acquiredPlayer: acquired,
    };
  }

  // SELLER: trade away an active veteran matching target side (prefer non-QB supporting vet, then oldest matching player)
  const targetSide = choice.target;
  const sideCandidates = activeRoster.filter((p) => p.side === targetSide);
  const nonKeySide = sideCandidates
    .filter((p) => !p.isKeyStarter)
    .sort((a, b) => b.age - a.age);
  const fallbackSide = sideCandidates
    .filter((p) => p.keySlot !== 'QB')
    .sort((a, b) => b.age - a.age);
  const candidate =
    nonKeySide[0] ??
    fallbackSide[0] ??
    sideCandidates[0] ??
    activeRoster.find((p) => !p.isKeyStarter) ??
    activeRoster[activeRoster.length - 1];

  if (!candidate) {
    return {
      nextRoster: activeRoster,
      nextDeparted: departedPlayers,
      nextKeyPlayers: keyPlayers,
    };
  }

  const tradedOut: NflRosterPlayer = {
    ...candidate,
    departedYear: seasonYear,
    departureReason: 'TRADED',
    departureNote: `${seasonYear} 트레이드 데드라인 셀러 트레이드 이적 (1라운드 픽 확보)`,
  };

  const nextRoster = activeRoster.filter((p) => p.id !== candidate.id);
  const nextDeparted = [tradedOut, ...departedPlayers];

  // If a Key Player was traded away, promote an active teammate or next-gen starter so traded player never lingers in keyPlayers
  const nextKeyPlayers = keyPlayers.map((kp) => {
    if (kp.name !== candidate.name) return kp;
    const replacement = nextRoster.find(
      (r) =>
        (kp.slot === 'QB' && r.position === 'QB') ||
        (kp.slot === 'SKILL' && (r.position === 'WR' || r.position === 'RB')) ||
        (kp.slot === 'DEFENSE' && r.side === 'DEF')
    );
    if (replacement) {
      const mappedPos: FranchiseKeyPlayer['position'] =
        kp.slot === 'QB'
          ? 'QB'
          : kp.slot === 'SKILL'
            ? replacement.position === 'RB'
              ? 'RB'
              : 'WR'
            : replacement.position === 'CB'
              ? 'CB'
              : replacement.position === 'LB'
                ? 'LB'
                : 'DE';
      return {
        ...kp,
        id: `kp-rep-${replacement.id}`,
        name: replacement.name,
        position: mappedPos,
        jerseyNumber: replacement.jerseyNumber,
        age: replacement.age,
        joinedYear: replacement.acquiredYear,
        stats: createEmptyKeyPlayerStats(),
      };
    }
    return {
      ...kp,
      id: `kp-promoted-${seasonYear}-${kp.slot}`,
      name: `${teamId} Promoted ${kp.position}`,
      age: 24,
      joinedYear: seasonYear,
      stats: createEmptyKeyPlayerStats(),
    };
  });

  return {
    nextRoster,
    nextDeparted,
    nextKeyPlayers,
    tradedOutPlayer: tradedOut,
  };
}

/**
 * Applies Offseason roster lifecycle to NFL userRoster & departedPlayers:
 * 1. Removes retired Key Players & aged veterans (age >= 36) -> departedPlayers (RETIRED)
 * 2. Removes 1–2 departing FA / Cap Casualty veterans -> departedPlayers (FREE_AGENCY_EXIT / CAP_CUT)
 * 3. Ages remaining active players by +1
 * 4. Adds drafted rookies (DRAFT, age 22) and signed Free Agents (FREE_AGENCY)
 * 5. Syncs active Key Players so retired/traded players never remain and successors are listed.
 */
export function applyOffseasonToNflRoster(params: {
  prevRoster: NflRosterPlayer[];
  prevDeparted: NflRosterPlayer[];
  nextKeyPlayers: FranchiseKeyPlayer[];
  keyRetirements: JerseyRetirementCeremonyEvent[];
  turnoverReport?: OffseasonTurnoverReport;
  draftedCards: DraftProspectCard[];
  signedFaCards: FreeAgentCard[];
  completedYear: number;
  teamId: string;
  rng?: RngFn;
}): {
  nextRoster: NflRosterPlayer[];
  nextDeparted: NflRosterPlayer[];
} {
  const {
    prevRoster,
    prevDeparted,
    nextKeyPlayers,
    keyRetirements,
    turnoverReport,
    draftedCards,
    signedFaCards,
    completedYear,
    teamId,
    rng = Math.random,
  } = params;

  const nextYear = completedYear + 1;
  const retiredKeyNames = new Set(keyRetirements.map((r) => r.legend.playerName));
  const newlyDeparted: NflRosterPlayer[] = [];
  let survivors: NflRosterPlayer[] = [];

  // 1. Age every player +1 and retire anyone matching a Key Player retirement or turning 36+
  for (const player of prevRoster) {
    const nextAge = player.age + 1;
    if (retiredKeyNames.has(player.name) || nextAge >= 36) {
      newlyDeparted.push({
        ...player,
        departedYear: completedYear,
        departureReason: 'RETIRED',
        departureNote: retiredKeyNames.has(player.name)
          ? `${completedYear} 시즌 후 명예 은퇴 · 영구결번 헌정`
          : `${completedYear} 시즌 후 노장 은퇴 (${player.age}세)`,
      });
    } else {
      survivors.push({
        ...player,
        age: nextAge,
      });
    }
  }

  // 2. Realistic Offseason FA Exit / Cap Cut (remove 1 veteran who wasn't drafted last year, preferring non-key veterans)
  const capEvent = turnoverReport?.userEvents.find(
    (e) => e.category === 'CAP_DEPARTURE'
  );
  const removableCandidates = survivors
    .filter((p) => !p.isKeyStarter && p.acquiredYear <= completedYear)
    .sort((a, b) => b.age - a.age);

  if (removableCandidates.length > 0 && survivors.length >= 4) {
    const departingVet = removableCandidates[0];
    const reason: NflDepartureReason =
      capEvent && rng() < 0.6 ? 'CAP_CUT' : 'FREE_AGENCY_EXIT';
    newlyDeparted.push({
      ...departingVet,
      age: departingVet.age - 1, // age at departure
      departedYear: completedYear,
      departureReason: reason,
      departureNote:
        reason === 'CAP_CUT'
          ? `${completedYear} 오프시즌 샐러리캡 방출 · 타 구단 이적`
          : `${completedYear} 오프시즌 계약 만료 FA 이적`,
    });
    survivors = survivors.filter((p) => p.id !== departingVet.id);
  }

  const usedNumbers = new Set<number>(survivors.map((p) => p.jerseyNumber));
  const activeNames = new Set<string>(survivors.map((p) => p.name));

  // 3. Add newly Drafted Rookies (age 22)
  const incomingDraft: NflRosterPlayer[] = draftedCards.map((card) => {
    const jersey = pickNflJersey(
      card.position,
      `${teamId}-${nextYear}-${card.name}`,
      usedNumbers
    );
    activeNames.add(card.name);
    return {
      id: card.id,
      name: card.name,
      position: card.position,
      side: inferNflSide(card.position),
      jerseyNumber: jersey,
      age: 22,
      origin: 'DRAFT',
      acquiredYear: nextYear,
      college: card.college,
      archetype: card.archetype,
      offenseDelta: card.offenseDelta,
      defenseDelta: card.defenseDelta,
      note: `${nextYear} 1라운드 드래프트 지명 (${card.college}) · ${card.tagline}`,
    };
  });

  // 4. Add newly Signed Free Agents
  const incomingFa: NflRosterPlayer[] = signedFaCards.map((fa) => {
    const jersey = pickNflJersey(
      fa.position,
      `${teamId}-${nextYear}-${fa.name}`,
      usedNumbers
    );
    activeNames.add(fa.name);
    return {
      id: fa.id,
      name: fa.name,
      position: fa.position,
      side: inferNflSide(fa.position),
      jerseyNumber: jersey,
      age: fa.age,
      origin: 'FREE_AGENCY',
      acquiredYear: nextYear,
      archetype: fa.archetype,
      offenseDelta: fa.offenseDelta,
      defenseDelta: fa.defenseDelta,
      note: `${nextYear} FA 영입 (${fa.cost} PT) · ${fa.tagline}`,
    };
  });

  // 5. Ensure all active Key Players (including newly promoted successors) exist on active roster
  const syncedRoster: NflRosterPlayer[] = [
    ...incomingDraft,
    ...incomingFa,
    ...survivors,
  ];

  const keyPlayerNames = new Set(nextKeyPlayers.map((k) => k.name));
  for (const kp of nextKeyPlayers) {
    const existing = syncedRoster.find((r) => r.name === kp.name);
    if (existing) {
      existing.isKeyStarter = true;
      existing.keySlot = kp.slot;
      existing.age = kp.age;
      existing.jerseyNumber = kp.jerseyNumber;
    } else {
      syncedRoster.unshift({
        id: `nfl-kp-${kp.id}`,
        name: kp.name,
        position: kp.position,
        side: inferNflSide(kp.position),
        jerseyNumber: kp.jerseyNumber,
        age: kp.age,
        origin: kp.joinedYear === nextYear ? 'DRAFT' : 'INITIAL',
        acquiredYear: kp.joinedYear,
        archetype: kp.roleTitleKo,
        note: `${kp.roleTitleKo} · 차세대 프랜차이즈 스타`,
        isKeyStarter: true,
        keySlot: kp.slot,
      });
    }
  }

  // Clear stale isKeyStarter flag if someone is no longer in keyPlayers
  for (const p of syncedRoster) {
    if (p.isKeyStarter && !keyPlayerNames.has(p.name)) {
      p.isKeyStarter = false;
      p.keySlot = undefined;
    }
  }

  // Keep roster tidy (cap around 16 active featured players, keeping all key starters & newest signings)
  const trimmedRoster = syncedRoster.slice(0, 16);

  return {
    nextRoster: trimmedRoster,
    nextDeparted: [...newlyDeparted, ...prevDeparted].slice(0, 40),
  };
}

/**
 * Picks the best active offensive star from the user's live NFL roster for MVP awards,
 * guaranteeing retired or traded-away players never win MVP.
 */
export function pickActiveNflUserMvpStar(
  activeRoster: NflRosterPlayer[]
): { name: string; position: 'QB' | 'RB' | 'WR'; number: number } | null {
  if (!activeRoster || activeRoster.length === 0) return null;
  const skillCandidates = activeRoster.filter((p) =>
    ['QB', 'RB', 'WR'].includes(p.position.toUpperCase())
  );
  if (skillCandidates.length === 0) return null;

  const scored = skillCandidates
    .map((p) => {
      const pos = p.position.toUpperCase();
      const posWeight = pos === 'QB' ? 40 : pos === 'WR' ? 30 : 28;
      const keyWeight = p.isKeyStarter ? 15 : 0;
      const impactWeight = (p.offenseDelta ?? 0) * 4;
      const originWeight = p.origin === 'TRADE' || p.origin === 'FREE_AGENCY' ? 4 : p.origin === 'DRAFT' ? 3 : 0;
      return {
        player: p,
        score: posWeight + keyWeight + impactWeight + originWeight,
      };
    })
    .sort((a, b) => b.score - a.score);

  const best = scored[0].player;
  const pos = best.position.toUpperCase() as 'QB' | 'RB' | 'WR';
  return {
    name: best.name,
    position: pos,
    number: best.jerseyNumber,
  };
}
