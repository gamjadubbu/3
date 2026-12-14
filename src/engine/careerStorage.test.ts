import test from 'node:test';
import assert from 'node:assert/strict';
import {
  archiveRetiredCoach,
  clearActiveCareer,
  createBackupJsonString,
  loadActiveCareer,
  loadLegacyArchive,
  parseAndValidateBackupJson,
  resetSaveStorage,
  restoreBackupToStorage,
  saveActiveCareer,
  type StorageLike,
} from './careerStorage';
import { createFranchiseSeason, resolveSeasonWeek } from './season';

function createMemoryStorage(): StorageLike {
  const map = new Map<string, string>();
  return {
    getItem: (k) => (map.has(k) ? map.get(k)! : null),
    setItem: (k, v) => {
      map.set(k, v);
    },
    removeItem: (k) => {
      map.delete(k);
    },
  };
}

function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 0x100000000;
  };
}

test('Auto-save persists active career and merges Scorigamis into permanent legacy archive', () => {
  const storage = createMemoryStorage();
  const rng = createSeededRng(9001);

  let season = createFranchiseSeason('KC', rng, {
    mode: 'modern',
    coachName: '정명장',
    coachStartAge: 25,
  });
  season = resolveSeasonWeek(season, undefined, rng);
  season = resolveSeasonWeek(season, undefined, rng);

  const saved = saveActiveCareer(season, storage);
  assert.ok(saved);
  assert.equal(saved.summary.coachName, '정명장');
  assert.equal(saved.summary.currentAge, 25);
  assert.equal(saved.summary.teamAbbr, 'KC');
  assert.equal(saved.summary.stageLabel, 'WK 3');

  const loaded = loadActiveCareer(storage);
  assert.ok(loaded);
  assert.equal(loaded.season.currentWeek, 3);
  assert.equal(loaded.summary.coachName, '정명장');

  // Scorigamis from WK 1 & WK 2 should be synced into legacy archive
  const archive = loadLegacyArchive(storage);
  assert.ok(
    archive.scorigamis.length > 0,
    'Legacy archive should permanently accumulate Scorigamis'
  );
  const firstArchiveCount = archive.scorigamis.length;

  // Archiving a retired coach and clearing active career keeps Hall of Fame & Scorigami archive intact!
  const afterRetire = archiveRetiredCoach(season, storage);
  assert.equal(afterRetire.retiredCoaches.length, 1);
  assert.equal(afterRetire.retiredCoaches[0].coachName, '정명장');

  clearActiveCareer(storage);
  assert.equal(loadActiveCareer(storage), null);

  const persistedLegacy = loadLegacyArchive(storage);
  assert.equal(persistedLegacy.retiredCoaches.length, 1);
  assert.ok(persistedLegacy.scorigamis.length >= firstArchiveCount);
});

test('JSON backup export and import restores both active career and Hall of Fame / Scorigami archive', () => {
  const storageA = createMemoryStorage();
  const storageB = createMemoryStorage();
  const rng = createSeededRng(4242);

  let season1 = createFranchiseSeason('GB', rng, {
    mode: 'historical',
    startYear: 1966,
    coachName: '최전설',
    coachStartAge: 27,
  });
  season1 = resolveSeasonWeek(season1, undefined, rng);
  archiveRetiredCoach(season1, storageA);

  let season2 = createFranchiseSeason('SF', rng, {
    mode: 'modern',
    coachName: '한신예',
    coachStartAge: 24,
  });
  season2 = resolveSeasonWeek(season2, undefined, rng);
  saveActiveCareer(season2, storageA);

  const archiveA = loadLegacyArchive(storageA);
  const jsonText = createBackupJsonString(season2, archiveA);

  // Invalid JSON rejected gracefully
  const badRes = parseAndValidateBackupJson('{ invalid json');
  assert.equal(badRes.ok, false);

  const wrongShape = parseAndValidateBackupJson('{"hello":"world"}');
  assert.equal(wrongShape.ok, false);

  // Valid JSON restores cleanly into fresh storageB
  const parsed = parseAndValidateBackupJson(jsonText);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;

  const restored = restoreBackupToStorage(parsed, storageB);
  assert.ok(restored.activeCareer);
  assert.equal(restored.activeCareer.summary.coachName, '한신예');
  assert.equal(restored.activeCareer.summary.teamAbbr, 'SF');
  assert.equal(restored.legacyArchive.retiredCoaches.length, 1);
  assert.equal(restored.legacyArchive.retiredCoaches[0].coachName, '최전설');
  assert.ok(restored.legacyArchive.scorigamis.length > 0);

  // Resetting active career only keeps legacy archive intact
  resetSaveStorage({ includeLegacy: false }, storageB);
  assert.equal(loadActiveCareer(storageB), null);
  assert.equal(loadLegacyArchive(storageB).retiredCoaches.length, 1);

  // Full reset clears everything
  resetSaveStorage({ includeLegacy: true }, storageB);
  assert.equal(loadLegacyArchive(storageB).retiredCoaches.length, 0);
});

test('Legacy single-save data automatically migrates into Slot 1 without data loss', async () => {
  const {
    ACTIVE_CAREER_STORAGE_KEY,
    SAVE_SLOT_STORAGE_KEYS,
    extractCareerSummary,
    loadActiveSlotId,
    loadAllSaveSlots,
    STORAGE_SCHEMA_VERSION,
  } = await import('./careerStorage');

  const storage = createMemoryStorage();
  const rng = createSeededRng(7070);
  let legacySeason = createFranchiseSeason('BUF', rng, {
    mode: 'modern',
    coachName: '구버전감독',
    coachStartAge: 26,
    difficulty: 'ALL_PRO',
  });
  legacySeason = resolveSeasonWeek(legacySeason, undefined, rng);

  const savedAt = '2026-10-01T12:00:00.000Z';
  const legacyPayload = {
    version: STORAGE_SCHEMA_VERSION,
    savedAt,
    season: legacySeason,
    summary: extractCareerSummary(legacySeason, savedAt),
  };
  storage.setItem(ACTIVE_CAREER_STORAGE_KEY, JSON.stringify(legacyPayload));

  // Loading slots automatically migrates legacy data into Slot 1
  const slots = loadAllSaveSlots(storage);
  assert.ok(slots[1], 'Legacy save should be migrated to Slot 1');
  assert.equal(slots[1].summary.coachName, '구버전감독');
  assert.equal(slots[1].summary.teamAbbr, 'BUF');
  assert.equal(slots[1].summary.difficulty, 'ALL_PRO');
  assert.equal(slots[2], null);
  assert.equal(slots[3], null);
  assert.equal(loadActiveSlotId(storage), 1);

  // Legacy key removed and Slot 1 key populated
  assert.equal(storage.getItem(ACTIVE_CAREER_STORAGE_KEY), null);
  assert.ok(storage.getItem(SAVE_SLOT_STORAGE_KEYS[1]));
});

test('3 independent save slots isolate careers, support Save As copy, and share Hall of Fame / Scorigami archive', async () => {
  const {
    copyCareerToSlot,
    deleteSaveSlot,
    findFirstEmptySlot,
    loadActiveSlotId,
    loadAllSaveSlots,
    loadSaveSlot,
    saveActiveSlotId,
    saveCareerToSlot,
  } = await import('./careerStorage');

  const storage = createMemoryStorage();
  const rng = createSeededRng(8181);

  // Slot 1: Modern KC (All-Pro)
  let s1 = createFranchiseSeason('KC', rng, {
    mode: 'modern',
    coachName: '슬롯일감독',
    coachStartAge: 25,
    difficulty: 'ALL_PRO',
  });
  s1 = resolveSeasonWeek(s1, undefined, rng);
  saveActiveSlotId(1, storage);
  saveCareerToSlot(1, s1, storage);

  // Slot 2: 1966 Historical GB (Hall of Fame)
  let s2 = createFranchiseSeason('GB', rng, {
    mode: 'historical',
    startYear: 1966,
    coachName: '슬롯이감독',
    coachStartAge: 28,
    difficulty: 'HALL_OF_FAME',
  });
  s2 = resolveSeasonWeek(s2, undefined, rng);
  s2 = resolveSeasonWeek(s2, undefined, rng);
  saveActiveSlotId(2, storage);
  saveCareerToSlot(2, s2, storage);

  // Verify activeSlot is 2, Slot 3 is first empty slot, and Slot 1 is untouched
  assert.equal(loadActiveSlotId(storage), 2);
  let slots = loadAllSaveSlots(storage);
  assert.equal(findFirstEmptySlot(slots), 3);
  assert.equal(slots[1]?.summary.coachName, '슬롯일감독');
  assert.equal(slots[1]?.summary.teamAbbr, 'KC');
  assert.equal(slots[1]?.summary.difficulty, 'ALL_PRO');
  assert.equal(slots[2]?.summary.coachName, '슬롯이감독');
  assert.equal(slots[2]?.summary.teamAbbr, 'GB');
  assert.equal(slots[2]?.summary.difficulty, 'HALL_OF_FAME');
  assert.equal(slots[3], null);

  // Copy Slot 2 -> Slot 3 (Save As)
  copyCareerToSlot(3, s2, storage);
  slots = loadAllSaveSlots(storage);
  assert.equal(findFirstEmptySlot(slots), null);
  assert.equal(slots[3]?.summary.coachName, '슬롯이감독');
  assert.equal(slots[3]?.summary.teamAbbr, 'GB');

  // Auto-saving active slot (Slot 2) after another week does NOT overwrite Slot 1 or Slot 3
  const s2Next = resolveSeasonWeek(s2, undefined, rng);
  saveActiveCareer(s2Next, storage);
  assert.equal(loadSaveSlot(2, storage)?.season.currentWeek, 4);
  assert.equal(loadSaveSlot(3, storage)?.season.currentWeek, 3);
  assert.equal(loadSaveSlot(1, storage)?.season.currentWeek, 2);

  // Retire coach from Slot 1 -> shared archive stores it; deleting Slot 1 preserves archive & other slots
  archiveRetiredCoach(s1, storage);
  deleteSaveSlot(1, storage);
  assert.equal(loadSaveSlot(1, storage), null);
  assert.ok(loadSaveSlot(2, storage));
  assert.ok(loadSaveSlot(3, storage));

  const sharedArchive = loadLegacyArchive(storage);
  assert.equal(sharedArchive.retiredCoaches.length, 1);
  assert.equal(sharedArchive.retiredCoaches[0].coachName, '슬롯일감독');
  assert.ok(sharedArchive.scorigamis.length > 0);

  // Restoring JSON backup into Slot 1 does NOT disturb Slot 2 or Slot 3
  const backupJson = createBackupJsonString(s1, sharedArchive);
  const parsed = parseAndValidateBackupJson(backupJson);
  assert.equal(parsed.ok, true);
  if (!parsed.ok) return;
  const restored = restoreBackupToStorage(parsed, storage, 1);
  assert.equal(restored.slotId, 1);
  assert.equal(loadSaveSlot(1, storage)?.summary.coachName, '슬롯일감독');
  assert.equal(loadSaveSlot(2, storage)?.summary.coachName, '슬롯이감독');
});
