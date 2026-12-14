import { useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Copy,
  Download,
  HardDrive,
  RotateCcw,
  Save,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { FranchiseSeasonState } from '../../engine/season';
import {
  SAVE_SLOT_IDS,
  createBackupJsonString,
  extractCareerSummary,
  formatKoreanTimestamp,
  type LegacyHallOfFameArchive,
  type SaveSlotId,
  type SaveSlotsMap,
} from '../../engine/careerStorage';
import { DIFFICULTY_PROFILES } from '../../engine/difficultyAndRecognition';
import {
  MATCH_SPEED_OPTIONS,
  type MatchSpeedMultiplier,
} from '../../engine/matchSpeedAndSkip';

interface SaveBackupModalProps {
  activeSlot: SaveSlotId;
  saveSlots: SaveSlotsMap;
  season: FranchiseSeasonState;
  legacyArchive: LegacyHallOfFameArchive;
  lastSavedAt: string | null;
  matchSpeed?: MatchSpeedMultiplier;
  onChangeMatchSpeed?: (speed: MatchSpeedMultiplier) => void;
  onManualSave: () => void;
  onCopyToSlot: (targetSlotId: SaveSlotId) => void;
  onImportBackup: (
    rawJson: string,
    targetSlotId: SaveSlotId
  ) => { ok: boolean; message: string };
  onResetSave: (includeLegacy: boolean) => void;
  onClose: () => void;
}

export function SaveBackupModal({
  activeSlot,
  saveSlots,
  season,
  legacyArchive,
  lastSavedAt,
  matchSpeed = 1,
  onChangeMatchSpeed,
  onManualSave,
  onCopyToSlot,
  onImportBackup,
  onResetSave,
  onClose,
}: SaveBackupModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [feedback, setFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);
  const [confirmCopySlot, setConfirmCopySlot] = useState<SaveSlotId | null>(null);
  const [confirmResetMode, setConfirmResetMode] = useState<
    'none' | 'choose' | 'confirm_active' | 'confirm_all'
  >('none');

  const summary = extractCareerSummary(
    season,
    lastSavedAt ?? new Date().toISOString()
  );
  const diffMeta = DIFFICULTY_PROFILES[summary.difficulty];
  const savedTimeText = lastSavedAt
    ? formatKoreanTimestamp(lastSavedAt)
    : '저장 대기 중';

  const handleManualSaveClick = () => {
    onManualSave();
    setConfirmResetMode('none');
    setConfirmCopySlot(null);
    setFeedback({
      tone: 'success',
      text: `Slot ${activeSlot}에 현재 프랜차이즈 커리어와 공용 기록실 데이터를 안전하게 저장했습니다.`,
    });
  };

  const handleRequestCopyToSlot = (targetSlotId: SaveSlotId) => {
    setConfirmResetMode('none');
    const existingTarget = saveSlots[targetSlotId];
    if (existingTarget && targetSlotId !== activeSlot) {
      setConfirmCopySlot(targetSlotId);
      return;
    }
    onCopyToSlot(targetSlotId);
    setConfirmCopySlot(null);
    setFeedback({
      tone: 'success',
      text: `현재 커리어를 Slot ${targetSlotId}에 복사 저장했습니다. (계속 Slot ${activeSlot}에서 진행)`,
    });
  };

  const handleConfirmCopyOverwrite = (targetSlotId: SaveSlotId) => {
    onCopyToSlot(targetSlotId);
    setConfirmCopySlot(null);
    setFeedback({
      tone: 'success',
      text: `Slot ${targetSlotId}의 기존 데이터를 덮어쓰고 현재 커리어를 복사 저장했습니다.`,
    });
  };

  const handleExportJson = () => {
    try {
      const jsonString = createBackupJsonString(season, legacyArchive);
      const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
      const url = URL.createObjectURL(blob);
      const safeCoach = summary.coachName.replace(/[^a-zA-Z0-9가-힣_-]/g, '_');
      const filename = `nfl_coach_sim_slot${activeSlot}_${safeCoach}_${summary.seasonYear}_${summary.teamAbbr}.json`;

      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);

      setConfirmResetMode('none');
      setConfirmCopySlot(null);
      setFeedback({
        tone: 'success',
        text: `Slot ${activeSlot} 백업 파일(${filename})을 다운로드했습니다.`,
      });
    } catch {
      setFeedback({
        tone: 'error',
        text: '백업 파일 생성 중 오류가 발생했습니다.',
      });
    }
  };

  const handleTriggerImport = () => {
    setConfirmResetMode('none');
    setConfirmCopySlot(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackup(text, activeSlot);
      setFeedback({
        tone: result.ok ? 'success' : 'error',
        text: result.message,
      });
    };
    reader.onerror = () => {
      setFeedback({
        tone: 'error',
        text: '파일을 읽는 중 오류가 발생했습니다.',
      });
    };
    reader.readAsText(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="save-backup-modal-title"
      data-testid="save-backup-modal"
    >
      <div className="w-full max-w-2xl bg-[#091812] border-2 border-amber-500/45 rounded-xl shadow-2xl overflow-hidden text-slate-100 my-auto">
        {/* Header */}
        <div className="px-5 py-4 bg-gradient-to-r from-[#061A12] via-[#0B281B] to-[#061A12] border-b border-amber-500/25 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
              <HardDrive className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <h2
                id="save-backup-modal-title"
                className="font-display text-xl font-extrabold tracking-wide text-amber-300"
              >
                저장 &amp; 백업 관리 · SLOT {activeSlot}
              </h2>
              <p className="text-xs text-emerald-200/75">
                현재 Slot {activeSlot} 자동 저장 활성 · 다른 슬롯 복사 저장 및 .json 백업
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="닫기"
            data-testid="close-save-modal-btn"
            className="p-2 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[82vh] overflow-y-auto">
          {/* Active Career Snapshot Summary */}
          <div className="rounded-lg bg-[#06120D] border border-emerald-500/25 p-4 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3 min-w-0">
                <div
                  className="w-10 h-10 rounded-md flex items-center justify-center font-display text-base font-extrabold text-white border shrink-0"
                  style={{
                    backgroundColor: summary.teamPrimaryColor,
                    borderColor: summary.teamSecondaryColor,
                  }}
                >
                  {summary.teamAbbr}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white truncate">
                    <span
                      data-testid="active-slot-label"
                      className="text-amber-300 font-mono-num mr-1.5"
                    >
                      [SLOT {activeSlot}]
                    </span>
                    {summary.coachDisplayTitle} ({summary.currentAge}세) · {summary.teamName}
                  </div>
                  <div className="text-xs text-emerald-200/75 font-mono-num tabular-nums">
                    {summary.seasonYear} 시즌 · {summary.stageLabel} · {diffMeta.labelEn} · 통산 {summary.totalWins}승 {summary.totalLosses}패
                    {summary.totalTies > 0 ? ` ${summary.totalTies}무` : ''}
                    {summary.superBowlWins > 0 ? ` · SB ${summary.superBowlWins}회` : ''}
                  </div>
                </div>
              </div>
            </div>

            <div className="pt-2.5 border-t border-white/[0.08] flex flex-wrap items-center justify-between gap-2 text-xs text-slate-300 font-mono-num">
              <span data-testid="save-last-timestamp">
                Slot {activeSlot} 최근 저장: <strong className="text-amber-300">{savedTimeText}</strong>
              </span>
              <span className="text-emerald-300/90">
                공용 기록실: 은퇴 감독 {legacyArchive.retiredCoaches.length}명 · 스코리가미 {legacyArchive.scorigamis.length}건
              </span>
            </div>
          </div>

          {/* Game Settings: Match Playback Speed (x1 / x2 / x4) */}
          {onChangeMatchSpeed && (
            <div
              data-testid="settings-match-speed-box"
              className="rounded-lg bg-[#07150F] border border-emerald-500/25 p-3.5 flex flex-wrap items-center justify-between gap-3"
            >
              <div>
                <div className="text-xs font-bold text-emerald-200">
                  경기 진행 속도 설정 (클락 · 자동 진행 · 필드 애니메이션 동기화)
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  실시간 허들 클락과 OC/DC Sim-Cast 턴 간격을 배율에 맞춰 즉시 가속합니다
                </div>
              </div>
              <div
                className="inline-flex items-center rounded-md bg-[#040C09] border border-white/15 p-0.5 font-mono-num text-xs"
                role="group"
                aria-label="설정 경기 속도 선택"
              >
                <span className="px-2 text-[11px] font-bold text-slate-400">
                  속도:
                </span>
                {MATCH_SPEED_OPTIONS.map((spd) => {
                  const active = matchSpeed === spd;
                  return (
                    <button
                      key={`settings-spd-${spd}`}
                      type="button"
                      data-testid={`settings-speed-btn-${spd}`}
                      aria-pressed={active}
                      onClick={() => onChangeMatchSpeed(spd)}
                      className={`px-2.5 py-1 rounded font-extrabold transition-colors cursor-pointer ${
                        active
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      x{spd}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Inline Status / Feedback Banner */}
          {feedback && (
            <div
              role="status"
              data-testid="save-modal-feedback"
              className={`rounded-lg px-3.5 py-2.5 text-xs font-medium flex items-center gap-2 border ${
                feedback.tone === 'success'
                  ? 'bg-emerald-950/70 border-emerald-400/40 text-emerald-200'
                  : 'bg-rose-950/70 border-rose-400/40 text-rose-200'
              }`}
            >
              {feedback.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Save As Other Slot (Slot 1 / 2 / 3) */}
          <div
            data-testid="save-as-slot-section"
            className="rounded-lg bg-[#07150F] border border-amber-500/25 p-3.5 space-y-2.5"
          >
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-bold text-amber-300">
                다른 슬롯에 복사 저장 (Save As Slot 1 / 2 / 3)
              </span>
              <span className="text-[11px] text-slate-400">
                분기점 백업용으로 복제 가능
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              {SAVE_SLOT_IDS.map((slotId) => {
                const targetData = saveSlots[slotId];
                const isCurrent = slotId === activeSlot;
                const isConfirming = confirmCopySlot === slotId;

                return (
                  <div
                    key={slotId}
                    data-testid={`modal-slot-row-${slotId}`}
                    className={`rounded-lg border p-2.5 flex flex-col justify-between gap-2 ${
                      isCurrent
                        ? 'bg-amber-500/10 border-amber-400/50'
                        : 'bg-[#0B1F17] border-white/10'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="flex items-center justify-between text-[11px] font-mono-num">
                        <span className="font-bold text-amber-300">SLOT {slotId}</span>
                        <span className="text-slate-400">
                          {isCurrent ? '플레이 중' : targetData ? '저장됨' : '비어 있음'}
                        </span>
                      </div>
                      {targetData ? (
                        <div className="mt-1 text-[11px] text-slate-200 truncate font-mono-num">
                          {targetData.summary.coachName} · {targetData.summary.teamAbbr} · {targetData.summary.seasonYear} {targetData.summary.stageLabel}
                        </div>
                      ) : (
                        <div className="mt-1 text-[11px] text-emerald-300/65 font-mono-num">
                          EMPTY SLOT
                        </div>
                      )}
                    </div>

                    {isCurrent ? (
                      <button
                        type="button"
                        onClick={handleManualSaveClick}
                        className="w-full py-1.5 px-2.5 rounded bg-amber-400/20 hover:bg-amber-400/30 border border-amber-400/45 text-[11px] font-bold text-amber-200 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        현재 슬롯 덮어쓰기
                      </button>
                    ) : isConfirming ? (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          data-testid={`confirm-copy-slot-${slotId}`}
                          onClick={() => handleConfirmCopyOverwrite(slotId)}
                          className="flex-1 py-1.5 px-2 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-[11px] font-bold whitespace-nowrap cursor-pointer"
                        >
                          덮어쓰기 확정
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmCopySlot(null)}
                          className="py-1.5 px-2 rounded bg-white/10 hover:bg-white/15 text-slate-300 text-[11px] font-semibold cursor-pointer"
                        >
                          취소
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        data-testid={`copy-to-slot-btn-${slotId}`}
                        onClick={() => handleRequestCopyToSlot(slotId)}
                        className="w-full py-1.5 px-2.5 rounded bg-[#103022] hover:bg-[#174330] border border-emerald-400/35 text-[11px] font-bold text-emerald-100 inline-flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer transition-colors"
                      >
                        <Copy className="w-3 h-3 shrink-0" />
                        <span>Slot {slotId}에 복사 저장</span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Primary Save / Backup Action Buttons Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <button
              type="button"
              data-testid="manual-save-btn"
              onClick={handleManualSaveClick}
              className="min-h-[48px] px-4 py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Save className="w-4 h-4 shrink-0" />
              <span>Slot {activeSlot} 수동 저장</span>
            </button>

            <button
              type="button"
              data-testid="export-json-btn"
              onClick={handleExportJson}
              className="min-h-[48px] px-4 py-2.5 rounded-lg bg-[#0E2B1E] hover:bg-[#143B2A] border border-amber-400/40 text-amber-200 font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-4 h-4 shrink-0" />
              <span>.json 백업 내보내기</span>
            </button>

            <button
              type="button"
              data-testid="import-json-btn"
              onClick={handleTriggerImport}
              className="min-h-[48px] px-4 py-2.5 rounded-lg bg-[#10241D] hover:bg-[#163228] border border-emerald-400/35 text-emerald-100 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-4 h-4 shrink-0 text-emerald-300" />
              <span>백업 파일 불러오기 (Slot {activeSlot})</span>
            </button>

            <button
              type="button"
              data-testid="reset-save-btn"
              onClick={() => {
                setConfirmCopySlot(null);
                setConfirmResetMode((prev) => (prev === 'none' ? 'choose' : 'none'));
              }}
              className="min-h-[48px] px-4 py-2.5 rounded-lg bg-rose-950/50 hover:bg-rose-950/80 border border-rose-500/35 text-rose-200 font-semibold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Trash2 className="w-4 h-4 shrink-0 text-rose-400" />
              <span>세이브 데이터 초기화</span>
            </button>
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            data-testid="save-modal-file-input"
            onChange={handleFileChange}
            className="hidden"
          />

          {/* Inline 2-Step Reset Confirmation (No window.confirm) */}
          {confirmResetMode !== 'none' && (
            <div
              data-testid="reset-confirm-panel"
              className="rounded-lg bg-rose-950/40 border border-rose-500/40 p-4 space-y-3"
            >
              {confirmResetMode === 'choose' && (
                <>
                  <div className="flex items-start gap-2.5 text-xs text-rose-100">
                    <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0 mt-0.5" />
                    <div className="space-y-1">
                      <p className="font-bold text-rose-200">
                        초기화 범위를 선택해 주세요
                      </p>
                      <p className="text-rose-200/80 leading-relaxed">
                        &lsquo;Slot {activeSlot}만 초기화&rsquo;를 선택하면 다른 슬롯과 공용 명예의 전당·스코리가미 도감은 그대로 유지됩니다.
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      data-testid="reset-active-only-step1"
                      onClick={() => setConfirmResetMode('confirm_active')}
                      className="px-3 py-2 rounded-md bg-amber-500/20 hover:bg-amber-500/30 border border-amber-400/45 text-xs font-bold text-amber-200 cursor-pointer"
                    >
                      Slot {activeSlot}만 초기화
                    </button>
                    <button
                      type="button"
                      data-testid="reset-all-step1"
                      onClick={() => setConfirmResetMode('confirm_all')}
                      className="px-3 py-2 rounded-md bg-rose-600/30 hover:bg-rose-600/45 border border-rose-400/50 text-xs font-bold text-rose-100 cursor-pointer"
                    >
                      전체 슬롯 + 명예의 전당 초기화
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetMode('none')}
                      className="px-3 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      취소
                    </button>
                  </div>
                </>
              )}

              {confirmResetMode === 'confirm_active' && (
                <div className="space-y-3">
                  <p className="text-xs text-amber-100 font-semibold">
                    현재 진행 중인 Slot {activeSlot} 세이브를 삭제하고 타이틀 화면으로 돌아갑니다. (다른 슬롯과 공용 명예의 전당·스코리가미 도감은 보존됩니다.)
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="confirm-reset-active-btn"
                      onClick={() => onResetSave(false)}
                      className="px-3.5 py-2 rounded-md bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <RotateCcw className="w-3.5 h-3.5" />
                      <span>Slot {activeSlot} 초기화 확정</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetMode('none')}
                      className="px-3 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}

              {confirmResetMode === 'confirm_all' && (
                <div className="space-y-3">
                  <p className="text-xs text-rose-100 font-semibold">
                    Slot 1~3 전체 커리어, 명예의 전당 은퇴 감독 목록, 누적 스코리가미 도감을 모두 영구 삭제합니다. 계속할까요?
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      data-testid="confirm-reset-all-btn"
                      onClick={() => onResetSave(true)}
                      className="px-3.5 py-2 rounded-md bg-rose-500 hover:bg-rose-400 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>전체 데이터 완전 삭제</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmResetMode('none')}
                      className="px-3 py-2 rounded-md bg-white/5 hover:bg-white/10 text-xs font-semibold text-slate-300 cursor-pointer"
                    >
                      취소
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Auto-save Explanation Footer */}
          <p className="text-[11px] text-slate-400 leading-relaxed">
            플레이 중 자동 저장은 현재 활성화된 Slot {activeSlot}에만 덮어쓰기 됩니다. 다른 슬롯의 커리어는 영향을 받지 않으며, 명예의 전당과 스코리가미 도감은 3개 슬롯이 공용으로 누적합니다.
          </p>
        </div>
      </div>
    </div>
  );
}
