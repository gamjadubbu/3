import { getCfbTeamById, CFB_CONFERENCE_META } from '../data/cfbTeams';
import {
  SAVE_SLOT_IDS,
  deleteSaveSlot,
  type SaveSlotId,
  type StorageLike,
} from './careerStorage';
import { formatCoachDisplayTitle } from './coachChronicle';
import { DEFAULT_DIFFICULTY, type GameDifficulty } from './difficultyAndRecognition';
import {
  computeCfbStandings,
  formatApRank,
  type CfbDynastyState,
} from './cfbSeason';

export const CFB_SAVE_SLOT_KEYS: Record<SaveSlotId, string> = {
  1: 'cfb_dynasty_slot_1',
  2: 'cfb_dynasty_slot_2',
  3: 'cfb_dynasty_slot_3',
};

export interface CfbCareerSummary {
  coachName: string;
  coachDisplayTitle: string;
  currentAge: number;
  careerYear: number;
  teamId: string;
  teamName: string;
  teamAbbr: string;
  teamPrimaryColor: string;
  teamSecondaryColor: string;
  conferenceShort: string;
  apRank: number | null;
  apRankLabel: string;
  seasonYear: number;
  difficulty: GameDifficulty;
  stageLabel: string;
  totalWins: number;
  totalLosses: number;
  nationalChampionships: number;
  savedAt: string;
}

export interface CfbSavedSlotData {
  version: 1;
  savedAt: string;
  cfbSeason: CfbDynastyState;
  summary: CfbCareerSummary;
}

export type CfbSaveSlotsMap = Record<SaveSlotId, CfbSavedSlotData | null>;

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

function isValidCfbState(obj: unknown): obj is CfbDynastyState {
  if (!obj || typeof obj !== 'object') return false;
  const s = obj as Partial<CfbDynastyState>;
  return (
    s.mode === 'cfb' &&
    typeof s.userTeamId === 'string' &&
    typeof s.seasonYear === 'number' &&
    Array.isArray(s.weeks) &&
    s.weeks.length > 0 &&
    Boolean(s.career && typeof s.career === 'object')
  );
}

export function extractCfbCareerSummary(
  season: CfbDynastyState,
  savedAt: string = new Date().toISOString()
): CfbCareerSummary {
  const team = getCfbTeamById(season.userTeamId);
  const standings = computeCfbStandings(season);
  const currentRow = standings[season.userTeamId];
  const apRank = season.apRanks[season.userTeamId] ?? null;

  let stageLabel = `WK ${season.currentWeek}`;
  if (season.offseason) {
    stageLabel = 'RECRUITING';
  } else if (season.postseason) {
    const r = season.postseason.currentRound;
    stageLabel =
      r === 'CONF_CHAMP'
        ? 'CONF TITLE'
        : r === 'CFP_R1'
          ? 'CFP 1R / BOWL'
          : r === 'CFP_QF'
            ? 'CFP 8강'
            : r === 'CFP_SF'
              ? 'CFP 4강'
              : r === 'CFP_FINAL'
                ? 'NATTY FINAL'
                : 'SEASON END';
  } else if (season.currentWeek > season.totalWeeks) {
    stageLabel = 'POSTSEASON';
  }

  return {
    coachName: season.career.coachName,
    coachDisplayTitle: formatCoachDisplayTitle(season.career.coachName),
    currentAge: season.career.currentAge,
    careerYear: season.career.careerYear,
    teamId: team.id,
    teamName: team.name,
    teamAbbr: team.abbr,
    teamPrimaryColor: team.primaryColor,
    teamSecondaryColor: team.secondaryColor,
    conferenceShort: CFB_CONFERENCE_META[team.conference].short,
    apRank,
    apRankLabel: formatApRank(apRank),
    seasonYear: season.seasonYear,
    difficulty: season.difficulty ?? DEFAULT_DIFFICULTY,
    stageLabel,
    totalWins: season.career.totalWins || currentRow?.wins || 0,
    totalLosses: season.career.totalLosses || currentRow?.losses || 0,
    nationalChampionships: season.career.nationalChampionships,
    savedAt,
  };
}

export function loadCfbSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getDefaultStorage()
): CfbSavedSlotData | null {
  if (!storage) return null;
  try {
    const raw = storage.getItem(CFB_SAVE_SLOT_KEYS[slotId]);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<CfbSavedSlotData>;
    if (!parsed || !isValidCfbState(parsed.cfbSeason)) return null;
    const savedAt =
      typeof parsed.savedAt === 'string'
        ? parsed.savedAt
        : new Date().toISOString();
    return {
      version: 1,
      savedAt,
      cfbSeason: parsed.cfbSeason,
      summary: extractCfbCareerSummary(parsed.cfbSeason, savedAt),
    };
  } catch {
    return null;
  }
}

export function loadAllCfbSaveSlots(
  storage: StorageLike | null = getDefaultStorage()
): CfbSaveSlotsMap {
  return {
    1: loadCfbSaveSlot(1, storage),
    2: loadCfbSaveSlot(2, storage),
    3: loadCfbSaveSlot(3, storage),
  };
}

export function saveCfbCareerToSlot(
  slotId: SaveSlotId,
  cfbSeason: CfbDynastyState,
  storage: StorageLike | null = getDefaultStorage()
): CfbSavedSlotData | null {
  const savedAt = new Date().toISOString();
  const payload: CfbSavedSlotData = {
    version: 1,
    savedAt,
    cfbSeason,
    summary: extractCfbCareerSummary(cfbSeason, savedAt),
  };
  if (storage) {
    try {
      // Clear any NFL career occupying this same slot so each slot holds 1 clean career
      deleteSaveSlot(slotId, storage);
      storage.setItem(CFB_SAVE_SLOT_KEYS[slotId], JSON.stringify(payload));
    } catch {
      return null;
    }
  }
  return payload;
}

export function deleteCfbSaveSlot(
  slotId: SaveSlotId,
  storage: StorageLike | null = getDefaultStorage()
): void {
  if (!storage) return;
  try {
    storage.removeItem(CFB_SAVE_SLOT_KEYS[slotId]);
  } catch {
    // Ignore storage removal errors
  }
}

export function hasAnyEmptyCombinedSlot(
  nflSlots: Record<SaveSlotId, unknown>,
  cfbSlots: CfbSaveSlotsMap
): SaveSlotId | null {
  for (const id of SAVE_SLOT_IDS) {
    if (!nflSlots[id] && !cfbSlots[id]) return id;
  }
  return null;
}
