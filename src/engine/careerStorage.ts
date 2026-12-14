import type { SeasonEraMode } from '../data/nflHistory';
import {
  DEFAULT_COACH_NAME,
  DEFAULT_COACH_START_AGE,
  createInitialCoachProfile,
  evaluateRetirementEnding,
  formatCoachDisplayTitle,
  type CoachProfile,
  type CoachTeamStint,
  type RetirementEndingGrade,
} from './coachChronicle';
import type { ScorigamiEntry } from './franchiseMeta';
import {
  DEFAULT_DIFFICULTY,
  type GameDifficulty,
} from './difficultyAndRecognition';
import {
  computeStandings,
  getSeasonTeam,
  type FranchiseSeasonState,
} from './season';

export type SaveSlotId = 1 | 2 | 3;
export const SAVE_SLOT_IDS: SaveSlotId[] = [1, 2, 3];

export const ACTIVE_CAREER_STORAGE_KEY = 'nfl_hc_sim_active_career_v1'; // legacy single-slot key
export const ACTIVE_SLOT_STORAGE_KEY = 'nfl_hc_sim_active_slot_v2';
export const SAVE_SLOT_STORAGE_KEYS: Record<SaveSlotId, string> = {
  1: 'nfl_hc_sim_slot_1',
  2: 'nfl_hc_sim_slot_2',
  3: 'nfl_hc_sim_slot_3',
};
export const LEGACY_ARCHIVE_STORAGE_KEY = 'nfl_hc_sim_legacy_archive_v1';
export const BACKUP_FORMAT_ID = 'NFL_HEAD_COACH_SIM_BACKUP';
export const STORAGE_SCHEMA_VERSION = 1;

export interface StorageLike {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export interface ActiveCareerSummary {
  coachName: string;
  coachDisplayTitle: string;
  currentAge: number;
  careerYear: number;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  teamPrimaryColor: string;
  teamSecondaryColor: string;
  seasonYear: number;
  mode: SeasonEraMode;
  difficulty: GameDifficulty;
  stageLabel: string;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  superBowlWins: number;
  savedAt: string;
}

export interface ActiveCareerSaveData {
  version: 1;
  savedAt: string;
  season: FranchiseSeasonState;
  summary: ActiveCareerSummary;
}

export type SaveSlotsMap = Record<SaveSlotId, ActiveCareerSaveData | null>;

export interface RetiredCoachRecord {
  id: string;
  coachName: string;
  coachDisplayTitle: string;
  startAge: number;
  retiredAge: number;
  careerYears: number;
  startYear: number;
  retiredYear: number;
  mode: SeasonEraMode;
  totalWins: number;
  totalLosses: number;
  totalTies: number;
  winPct: number;
  playoffAppearances: number;
  superBowlWins: number;
  scorigamiCount: number;
  grade: RetirementEndingGrade;
  endingTitle: string;
  endingBadge: string;
  accentColor: string;
  teamStints: CoachTeamStint[];
  retiredAt: string;
}

export interface LegacyHallOfFameArchive {
  version: 1;
  updatedAt: string;
  retiredCoaches: RetiredCoachRecord[];
  scorigamis: ScorigamiEntry[];
  seenScoreKeys: string[];
  scoreCounts: Record<string, number>;
}

export interface FullBackupPayload {
  format: typeof BACKUP_FORMAT_ID;
  version: 1;
  exportedAt: string;
  activeCareer: ActiveCareerSaveData | null;
  legacyArchive: LegacyHallOfFameArchive;
}

function getDefaultStorage(): StorageLike | null {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
  } catch {
    return null;
  }
  return null;
}

export function createEmptyLegacyArchive(): LegacyHallOfFameArchive {
  return {
    version: STORAGE_SCHEMA_VERSION,
    updatedAt: new Date().toISOString(),
    retiredCoaches: [],
    scorigamis: [],
    seenScoreKeys: [],
    scoreCounts: {},
  };
}

function resolveCoachProfile(season: FranchiseSeasonState): CoachProfile {
  return (
    season.career?.coachProfile ??
    createInitialCoachProfile(
      DEFAULT_COACH_NAME,
      DEFAULT_COACH_START_AGE,
      season.userTeamId,
      season.seasonYear,
      season.mode ?? 'modern'
    )
  );
}

/**
 * Computes live lifetime stats including the in-progress season if it hasn't been archived yet.
 */
function computeLiveLifetimeTotals(season: FranchiseSeasonState) {
  const career = season.career;
  const standings = computeStandings(season);
  const currentStanding = standings[season.userTeamId];
  const alreadyArchived = career.seasonHistory.some(
    (h) => h.seasonYear === season.seasonYear
  );

  const extraWins = alreadyArchived ? 0 : currentStanding?.wins ?? 0;
  const extraLosses = alreadyArchived ? 0 : currentStanding?.losses ?? 0;
  const extraTies = alreadyArchived ? 0 : currentStanding?.ties ?? 0;
  const extraSb =
    !alreadyArchived && season.postseason?.championTeamId === season.userTeamId
      ? 1
      : 0;
  const extraPlayoff =
    !alreadyArchived &&
    season.postseason &&
    (season.postseason.seeds.AFC.some(
      (s) => s.standing.team.id === season.userTeamId
    ) ||
      season.postseason.seeds.NFC.some(
        (s) => s.standing.team.id === season.userTeamId
      ))
      ? 1
      : 0;

  const totalWins = career.totalWins + extraWins;
  const totalLosses = career.totalLosses + extraLosses;
  const totalTies = career.totalTies + extraTies;
  const totalGames = totalWins + totalLosses + totalTies;
  const winPct =
    totalGames > 0 ? (totalWins + totalTies * 0.5) / totalGames : 0;

  return {
    extraWins,
    extraLosses,
    extraTies,
    extraSb,
    alreadyArchived,
    totalWins,
    totalLosses,
    totalTies,
    winPct,
    playoffAppearances: career.playoffAppearances + extraPlayoff,
    superBowlWins: career.superBowlWins + extraSb,
    scorigamiCount: career.scorigamis.length,
  };
}

export function extractCareerSummary(
  season: FranchiseSeasonState,
  savedAt: string = new Date().toISOString()
): ActiveCareerSummary {
  const profile = resolveCoachProfile(season);
  const team = getSeasonTeam(season, season.userTeamId);
  const totals = computeLiveLifetimeTotals(season);
  const totalWeeks = season.totalWeeks ?? season.weeks.length;

  let stageLabel = `WK ${season.currentWeek}`;
  if (season.offseason) {
    stageLabel = 'OFFSEASON';
  } else if (season.postseason) {
    stageLabel =
      season.postseason.currentRound === 'COMPLETE'
        ? 'SEASON COMPLETE'
        : 'PLAYOFFS';
  } else if (season.currentWeek > totalWeeks) {
    stageLabel = 'PLAYOFFS READY';
  }

  return {
    coachName: profile.coachName,
    coachDisplayTitle: formatCoachDisplayTitle(profile.coachName),
    currentAge: profile.currentAge,
    careerYear: profile.careerYear,
    teamId: team.id,
    teamName: team.name,
    teamAbbr: team.abbr,
    teamPrimaryColor: team.primaryColor,
    teamSecondaryColor: team.secondaryColor,
    seasonYear: season.seasonYear,
    mode: season.mode ?? 'modern',
    difficulty: season.difficulty ?? DEFAULT_DIFFICULTY,
    stageLabel,
    totalWins: totals.totalWins,
    totalLosses: totals.totalLosses,
    totalTies: totals.totalTies,
    superBowlWins: totals.superBowlWins,
    savedAt,
  };
}

export function buildRetiredCoachRecord(
  season: FranchiseSeasonState,
  retiredAt: string = new Date().toISOString()
): RetiredCoachRecord {
  const profile = resolveCoachProfile(season);
  const totals = computeLiveLifetimeTotals(season);

  const mergedStints: CoachTeamStint[] = profile.teamStints.map((stint, idx) => {
    if (idx !== profile.teamStints.length - 1 || totals.alreadyArchived) {
      return { ...stint };
    }
    return {
      ...stint,
      toYear: season.seasonYear,
      wins: stint.wins + totals.extraWins,
      losses: stint.losses + totals.extraLosses,
      ties: stint.ties + totals.extraTies,
      superBowlWins: stint.superBowlWins + totals.extraSb,
    };
  });

  const firstStint = mergedStints[0];
  const startYear = firstStint?.fromYear ?? season.seasonYear;
  const firstTeamId = firstStint?.teamId ?? season.userTeamId;
  const mode = season.mode ?? 'modern';

  const ending = evaluateRetirementEnding({
    coachName: profile.coachName,
    startAge: profile.startAge,
    currentAge: profile.currentAge,
    superBowlWins: totals.superBowlWins,
    totalWins: totals.totalWins,
    totalLosses: totals.totalLosses,
    totalTies: totals.totalTies,
    playoffAppearances: totals.playoffAppearances,
    scorigamiCount: totals.scorigamiCount,
  });

  const deterministicId = `coach-${mode}-${startYear}-${firstTeamId}-${profile.startAge}-${profile.coachName}`;

  return {
    id: deterministicId,
    coachName: profile.coachName,
    coachDisplayTitle: formatCoachDisplayTitle(profile.coachName),
    startAge: profile.startAge,
    retiredAge: profile.currentAge,
    careerYears: profile.careerYear,
    startYear,
    retiredYear: season.seasonYear,
    mode,
    totalWins: totals.totalWins,
    totalLosses: totals.totalLosses,
    totalTies: totals.totalTies,
    winPct: totals.winPct,
    playoffAppearances: totals.playoffAppearances,
    superBowlWins: totals.superBowlWins,
    scorigamiCount: totals.scorigamiCount,
    grade: ending.grade,
    endingTitle: ending.title,
    endingBadge: ending.badgeText,
    accentColor: ending.accentColor,
    teamStints: mergedStints,
    retiredAt,
  };
}

export function mergeScorigamisIntoArchive(
  archive: LegacyHallOfFameArchive,
  scorigamis: ScorigamiEntry[],
  scoreCounts: Record<string, number>
): LegacyHallOfFameArchive {
  const existingByKey = new Map<string, ScorigamiEntry>();
  for (const entry of archive.scorigamis) {
    existingByKey.set(entry.scoreKey, entry);
  }
  const nextScorigamis = [...archive.scorigamis];
  const seenSet = new Set<string>(archive.seenScoreKeys);

  for (const entry of scorigamis) {
    seenSet.add(entry.scoreKey);
    if (!existingByKey.has(entry.scoreKey)) {
      existingByKey.set(entry.scoreKey, entry);
      nextScorigamis.unshift(entry);
    }
  }

  const nextCounts: Record<string, number> = { ...archive.scoreCounts };
  for (const [key, count] of Object.entries(scoreCounts)) {
    seenSet.add(key);
    nextCounts[key] = Math.max(nextCounts[key] ?? 0, count);
  }

  return {
    ...archive,
    updatedAt: new Date().toISOString(),
    scorigamis: nextScorigamis,
    seenScoreKeys: Array.from(seenSet),
    scoreCounts: nextCounts,
  };
}

export function loadLegacyArchive(
  storage: StorageLike | null = getDefaultStorage()
): LegacyHallOfFameArchive {
  if (!storage) return createEmptyLegacyArchive();
  try {
    const raw = storage.getItem(LEGACY_ARCHIVE_STORAGE_KEY);
    if (!raw) return createEmptyLegacyArchive();
    const parsed = JSON.parse(raw) as Partial<LegacyHallOfFameArchive>;
    if (!parsed || typeof parsed !== 'object') {
      return createEmptyLegacyArchive();
    }
    return {
      version: STORAGE_SCHEMA_VERSION,
      updatedAt:
        typeof parsed.updatedAt === 'string'
          ? parsed.updatedAt
          : new Date().toISOString(),
      retiredCoaches: Array.isArray(parsed.retiredCoaches)
        ? parsed.retiredCoaches
        : [],
      scorigamis: Array.isArray(parsed.scorigamis) ? parsed.scorigamis : [],
      seenScoreKeys: Array.isArray(parsed.seenScoreKeys)
        ? parsed.seenScoreKeys
        : [],
      scoreCounts:
        parsed.scoreCounts && typeof parsed.scoreCounts === 'object'
          ? parsed.scoreCounts
          : {},
    };
  } catch {
    return createEmptyLegacyArchive();
  }
}

export function saveLegacyArchive(
  archive: LegacyHallOfFameArchive,
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    storage.setItem(LEGACY_ARCHIVE_STORAGE_KEY, JSON.stringify(archive));
    return true;
  } catch {
    return false;
  }
}

export function syncSeasonScorigamisToArchive(
  season: FranchiseSeasonState,
  storage: StorageLike | null = getDefaultStorage()
): LegacyHallOfFameArchive {
  const current = loadLegacyArchive(storage);
  const merged = mergeScorigamisIntoArchive(
    current,
    season.career?.scorigamis ?? [],
    season.career?.scoreCounts ?? {}
  );
  saveLegacyArchive(merged, storage);
  return merged;
}

function isValidSaveSlotId(val: unknown): val is SaveSlotId {
  return val === 1 || val === 2 || val === 3;
}

function isValidSeasonShape(obj: unknown): obj is FranchiseSeasonState {
  if (!obj || typeof obj !== 'object') return false;
  const s = obj as Partial<FranchiseSeasonState>;
  return (
    typeof s.userTeamId === 'string' &&
    s.userTeamId.length > 0 &&
    typeof s.seasonYear === 'number' &&
    typeof s.currentWeek === 'number' &&
    Array.isArray(s.weeks) &&
    s.weeks.length > 0 &&
    Boolean(s.career && typeof s.career === 'object') &&
    Boolean(s.teamRatings && typeof s.teamRatings === 'object')
  );
}

function parseSavedCareerRaw(raw: string | null): ActiveCareerSaveData | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ActiveCareerSaveData>;
    if (!parsed || !isValidSeasonShape(parsed.season)) {
      return null;
    }
    const savedAt =
      typeof parsed.savedAt === 'string'
        ? parsed.savedAt
        : new Date().toISOString();
    return {
      version: STORAGE_SCHEMA_VERSION,
      savedAt,
      season: parsed.season,
      summary: extractCareerSummary(parsed.season, savedAt),
    };
  } catch {
    return null;
  }
}

/**
 * Automatically migrates a legacy single-slot career (`nfl_hc_sim_active_career_v1`)
 * safely into Slot 1 (`nfl_hc_sim_slot_1`) so existing players never lose progress.
 */
export function migrateLegacySingleSaveIfNeeded(
  storage: StorageLike | null = getDefaultStorage()
): boolean {
  if (!storage) return false;
  try {
    const legacyRaw = storage.getItem(ACTIVE_CAREER_STORAGE_KEY);
    if (!legacyRaw) return false;

    const existingSlot1Raw = storage.getItem(SAVE_SLOT_STORAGE_KEYS[1]);
    const existingSlot1 = parseSavedCareerRaw(existingSlot1Raw);
    const parsedLegacy = parseSavedCareerRaw(legacyRaw);

    if (!existingSlot1 && parsedLegacy) {
      storage.setItem(SAVE_SLOT_STORAGE_KEYS[1], JSON.stringify(parsedLegacy));
      const existingActiveSlot = storage.getItem(ACTIVE_SLOT_STORAGE_KEY);
      if (!existingActiveSlot) {
        storage.setItem(ACTIVE_SLOT_STORAGE_KEY, '1');
      }
      syncSeasonScorigamisToArchive(parsedLegacy.season, storage);
      storage.removeItem(ACTIVE_CAREER_STORAGE_KEY);
      return true;
    }

    // Slot 1 already populated or legacy data corrupt — remove legacy key to prevent re-triggering
    storage.removeItem(ACTIVE_CAREER_STORAGE_KEY);
    return false;
  } catch {
    return false;
  }
}

export function loadActiveSlotId(
  storage: StorageLike | null = getDefaultStorage()
): SaveSlotId {
  if (!storage) return 1;
  migrateLegacySingleSaveIfNeeded(storage);
  try {
    const raw = storage.getItem(ACTIVE_SLOT_STORAGE_KEY);
    const num = Number(raw);
    if (isValidSaveSlotId(num)) return num;
  } catch {
    // ignore storage errors
  }
  return 1;
}

export function saveActiveSlotId(
  slotId: SaveSlotId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.setItem(ACTIVE_SLOT_STORAGE_KEY, String(slotId));
  } catch {
    // ignore storage errors
  }
}

export function loadSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getDefaultStorage()
): ActiveCareerSaveData | null {
  if (!storage) return null;
  migrateLegacySingleSaveIfNeeded(storage);
  try {
    const raw = storage.getItem(SAVE_SLOT_STORAGE_KEYS[slotId]);
    return parseSavedCareerRaw(raw);
  } catch {
    return null;
  }
}

export function loadAllSaveSlots(
  storage: StorageLike | null = getDefaultStorage()
): SaveSlotsMap {
  migrateLegacySingleSaveIfNeeded(storage);
  return {
    1: loadSaveSlot(1, storage),
    2: loadSaveSlot(2, storage),
    3: loadSaveSlot(3, storage),
  };
}

export function findFirstEmptySlot(slots: SaveSlotsMap): SaveSlotId | null {
  for (const id of SAVE_SLOT_IDS) {
    if (!slots[id]) return id;
  }
  return null;
}

export function saveCareerToSlot(
  slotId: SaveSlotId,
  season: FranchiseSeasonState,
  storage: StorageLike | null = getDefaultStorage()
): ActiveCareerSaveData | null {
  const savedAt = new Date().toISOString();
  const payload: ActiveCareerSaveData = {
    version: STORAGE_SCHEMA_VERSION,
    savedAt,
    season,
    summary: extractCareerSummary(season, savedAt),
  };
  if (storage) {
    migrateLegacySingleSaveIfNeeded(storage);
    try {
      storage.setItem(SAVE_SLOT_STORAGE_KEYS[slotId], JSON.stringify(payload));
    } catch {
      return null;
    }
    // Always sync Scorigami progress into the shared cross-slot archive
    syncSeasonScorigamisToArchive(season, storage);
  }
  return payload;
}

export function copyCareerToSlot(
  targetSlotId: SaveSlotId,
  season: FranchiseSeasonState,
  storage: StorageLike | null = getDefaultStorage()
): ActiveCareerSaveData | null {
  // Deep clone via JSON roundtrip so copied slot has zero shared references
  const clonedSeason = JSON.parse(JSON.stringify(season)) as FranchiseSeasonState;
  return saveCareerToSlot(targetSlotId, clonedSeason, storage);
}

export function deleteSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  migrateLegacySingleSaveIfNeeded(storage);
  try {
    storage.removeItem(SAVE_SLOT_STORAGE_KEYS[slotId]);
  } catch {
    // Ignore storage removal errors in restricted frames
  }
}

export function saveActiveCareer(
  season: FranchiseSeasonState,
  storage: StorageLike | null = getDefaultStorage(),
  slotId?: SaveSlotId
): ActiveCareerSaveData | null {
  const targetSlot = slotId ?? loadActiveSlotId(storage);
  if (slotId !== undefined) {
    saveActiveSlotId(slotId, storage);
  }
  return saveCareerToSlot(targetSlot, season, storage);
}

export function loadActiveCareer(
  storage: StorageLike | null = getDefaultStorage(),
  slotId?: SaveSlotId
): ActiveCareerSaveData | null {
  const targetSlot = slotId ?? loadActiveSlotId(storage);
  return loadSaveSlot(targetSlot, storage);
}

export function clearActiveCareer(
  storage: StorageLike | null = getDefaultStorage(),
  slotId?: SaveSlotId
): void {
  const targetSlot = slotId ?? loadActiveSlotId(storage);
  deleteSaveSlot(targetSlot, storage);
}

export function archiveRetiredCoach(
  season: FranchiseSeasonState,
  storage: StorageLike | null = getDefaultStorage()
): LegacyHallOfFameArchive {
  const current = loadLegacyArchive(storage);
  const record = buildRetiredCoachRecord(season);

  const filtered = current.retiredCoaches.filter((c) => c.id !== record.id);
  const nextCoaches = [record, ...filtered].sort((a, b) => {
    if (b.superBowlWins !== a.superBowlWins) {
      return b.superBowlWins - a.superBowlWins;
    }
    if (b.winPct !== a.winPct) return b.winPct - a.winPct;
    return b.totalWins - a.totalWins;
  });

  const withScorigamis = mergeScorigamisIntoArchive(
    {
      ...current,
      retiredCoaches: nextCoaches,
      updatedAt: new Date().toISOString(),
    },
    season.career?.scorigamis ?? [],
    season.career?.scoreCounts ?? {}
  );

  saveLegacyArchive(withScorigamis, storage);
  return withScorigamis;
}

export function resetSaveStorage(
  options: { includeLegacy?: boolean; slotId?: SaveSlotId; clearAllSlots?: boolean } = {},
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (options.clearAllSlots || options.includeLegacy) {
    for (const id of SAVE_SLOT_IDS) {
      deleteSaveSlot(id, storage);
    }
    if (storage) {
      try {
        storage.removeItem(ACTIVE_CAREER_STORAGE_KEY);
      } catch {
        // Ignore
      }
    }
  } else {
    const targetSlot = options.slotId ?? loadActiveSlotId(storage);
    deleteSaveSlot(targetSlot, storage);
  }

  if (options.includeLegacy && storage) {
    try {
      storage.removeItem(LEGACY_ARCHIVE_STORAGE_KEY);
    } catch {
      // Ignore storage removal errors
    }
  }
}

export function createBackupJsonString(
  currentSeason: FranchiseSeasonState | null,
  legacyArchive: LegacyHallOfFameArchive
): string {
  const exportedAt = new Date().toISOString();
  const activeCareer: ActiveCareerSaveData | null = currentSeason
    ? {
        version: STORAGE_SCHEMA_VERSION,
        savedAt: exportedAt,
        season: currentSeason,
        summary: extractCareerSummary(currentSeason, exportedAt),
      }
    : null;

  const syncedLegacy = currentSeason
    ? mergeScorigamisIntoArchive(
        legacyArchive,
        currentSeason.career?.scorigamis ?? [],
        currentSeason.career?.scoreCounts ?? {}
      )
    : legacyArchive;

  const bundle: FullBackupPayload = {
    format: BACKUP_FORMAT_ID,
    version: STORAGE_SCHEMA_VERSION,
    exportedAt,
    activeCareer,
    legacyArchive: syncedLegacy,
  };

  return JSON.stringify(bundle, null, 2);
}

export type BackupParseResult =
  | {
      ok: true;
      activeCareer: ActiveCareerSaveData | null;
      legacyArchive: LegacyHallOfFameArchive | null;
    }
  | {
      ok: false;
      error: string;
    };

export function parseAndValidateBackupJson(rawText: string): BackupParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    return {
      ok: false,
      error: '올바른 JSON 형식이 아닙니다. 내보내기한 세이브 백업 파일을 선택해 주세요.',
    };
  }

  if (!parsed || typeof parsed !== 'object') {
    return {
      ok: false,
      error: '세이브 데이터 구조가 올바르지 않습니다.',
    };
  }

  const obj = parsed as Record<string, unknown>;

  // Standard FullBackupPayload format
  if (obj.format === BACKUP_FORMAT_ID) {
    let activeCareer: ActiveCareerSaveData | null = null;
    if (obj.activeCareer && typeof obj.activeCareer === 'object') {
      const ac = obj.activeCareer as Partial<ActiveCareerSaveData>;
      if (!isValidSeasonShape(ac.season)) {
        return {
          ok: false,
          error: '백업 파일 내부의 시즌 데이터가 손상되었습니다.',
        };
      }
      const savedAt =
        typeof ac.savedAt === 'string' ? ac.savedAt : new Date().toISOString();
      activeCareer = {
        version: STORAGE_SCHEMA_VERSION,
        savedAt,
        season: ac.season,
        summary: extractCareerSummary(ac.season, savedAt),
      };
    }

    let legacyArchive: LegacyHallOfFameArchive | null = null;
    if (obj.legacyArchive && typeof obj.legacyArchive === 'object') {
      const la = obj.legacyArchive as Partial<LegacyHallOfFameArchive>;
      legacyArchive = {
        version: STORAGE_SCHEMA_VERSION,
        updatedAt:
          typeof la.updatedAt === 'string'
            ? la.updatedAt
            : new Date().toISOString(),
        retiredCoaches: Array.isArray(la.retiredCoaches)
          ? la.retiredCoaches
          : [],
        scorigamis: Array.isArray(la.scorigamis) ? la.scorigamis : [],
        seenScoreKeys: Array.isArray(la.seenScoreKeys) ? la.seenScoreKeys : [],
        scoreCounts:
          la.scoreCounts && typeof la.scoreCounts === 'object'
            ? la.scoreCounts
            : {},
      };
    }

    if (!activeCareer && !legacyArchive) {
      return {
        ok: false,
        error: '복원할 커리어 또는 기록실 데이터가 포함되어 있지 않습니다.',
      };
    }

    return { ok: true, activeCareer, legacyArchive };
  }

  // Also tolerate a raw FranchiseSeasonState JSON
  if (isValidSeasonShape(obj)) {
    const savedAt = new Date().toISOString();
    return {
      ok: true,
      activeCareer: {
        version: STORAGE_SCHEMA_VERSION,
        savedAt,
        season: obj,
        summary: extractCareerSummary(obj, savedAt),
      },
      legacyArchive: null,
    };
  }

  return {
    ok: false,
    error: 'NFL Head Coach Sim 세이브 백업 파일이 아닙니다.',
  };
}

export function restoreBackupToStorage(
  parsed: Extract<BackupParseResult, { ok: true }>,
  storage: StorageLike | null = getDefaultStorage(),
  targetSlotId?: SaveSlotId
): {
  slotId: SaveSlotId;
  activeCareer: ActiveCareerSaveData | null;
  legacyArchive: LegacyHallOfFameArchive;
} {
  let mergedLegacy = loadLegacyArchive(storage);
  const resolvedSlot = targetSlotId ?? loadActiveSlotId(storage);

  if (parsed.legacyArchive) {
    // Merge retired coaches by ID + merge Scorigamis into shared archive
    const coachMap = new Map<string, RetiredCoachRecord>();
    for (const c of mergedLegacy.retiredCoaches) coachMap.set(c.id, c);
    for (const c of parsed.legacyArchive.retiredCoaches) coachMap.set(c.id, c);

    const combinedCoaches = Array.from(coachMap.values()).sort((a, b) => {
      if (b.superBowlWins !== a.superBowlWins) {
        return b.superBowlWins - a.superBowlWins;
      }
      if (b.winPct !== a.winPct) return b.winPct - a.winPct;
      return b.totalWins - a.totalWins;
    });

    mergedLegacy = mergeScorigamisIntoArchive(
      {
        ...mergedLegacy,
        retiredCoaches: combinedCoaches,
      },
      parsed.legacyArchive.scorigamis,
      parsed.legacyArchive.scoreCounts
    );
    saveLegacyArchive(mergedLegacy, storage);
  }

  let restoredActive: ActiveCareerSaveData | null = null;
  if (parsed.activeCareer) {
    saveActiveSlotId(resolvedSlot, storage);
    restoredActive = saveCareerToSlot(
      resolvedSlot,
      parsed.activeCareer.season,
      storage
    );
    mergedLegacy = loadLegacyArchive(storage);
  }

  return {
    slotId: resolvedSlot,
    activeCareer: restoredActive,
    legacyArchive: mergedLegacy,
  };
}

export function formatKoreanTimestamp(isoString: string): string {
  try {
    const d = new Date(isoString);
    if (Number.isNaN(d.getTime())) return '';
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    const hh = String(d.getHours()).padStart(2, '0');
    const min = String(d.getMinutes()).padStart(2, '0');
    return `${yyyy}.${mm}.${dd} ${hh}:${min}`;
  } catch {
    return '';
  }
}
