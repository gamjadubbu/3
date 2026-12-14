import { useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  CheckCircle2,
  ChevronRight,
  FolderUp,
  Play,
  Plus,
  PlusCircle,
  Trash2,
  Trophy,
} from 'lucide-react';
import {
  SAVE_SLOT_IDS,
  findFirstEmptySlot,
  formatKoreanTimestamp,
  type LegacyHallOfFameArchive,
  type SaveSlotId,
  type SaveSlotsMap,
} from '../engine/careerStorage';
import {
  hasAnyEmptyCombinedSlot,
  type CfbSaveSlotsMap,
} from '../engine/cfbStorage';
import { DIFFICULTY_PROFILES } from '../engine/difficultyAndRecognition';
import { HallOfFameModal } from './season/HallOfFameModal';

interface TitleScreenProps {
  saveSlots: SaveSlotsMap;
  cfbSlots?: CfbSaveSlotsMap;
  activeSlot: SaveSlotId;
  legacyArchive: LegacyHallOfFameArchive;
  onLoadSlot: (slotId: SaveSlotId) => void;
  onStartNewCareerInSlot: (slotId: SaveSlotId) => void;
  onDeleteSlot: (slotId: SaveSlotId) => void;
  onImportBackup: (
    rawJson: string,
    targetSlotId: SaveSlotId
  ) => { ok: boolean; message: string };
}

export function TitleScreen({
  saveSlots,
  cfbSlots,
  activeSlot,
  legacyArchive,
  onLoadSlot,
  onStartNewCareerInSlot,
  onDeleteSlot,
  onImportBackup,
}: TitleScreenProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [showHallOfFame, setShowHallOfFame] = useState(false);
  const [confirmDeleteSlot, setConfirmDeleteSlot] = useState<SaveSlotId | null>(null);
  const [importTargetSlot, setImportTargetSlot] = useState<SaveSlotId>(
    () =>
      (cfbSlots
        ? hasAnyEmptyCombinedSlot(saveSlots, cfbSlots)
        : findFirstEmptySlot(saveSlots)) ?? activeSlot
  );
  const [importFeedback, setImportFeedback] = useState<{
    tone: 'success' | 'error';
    text: string;
  } | null>(null);

  const defaultNewSlot: SaveSlotId =
    (cfbSlots
      ? hasAnyEmptyCombinedSlot(saveSlots, cfbSlots)
      : findFirstEmptySlot(saveSlots)) ?? activeSlot;
  const activeCareerSeason = saveSlots[activeSlot]?.season ?? null;

  const handleTriggerFileUpload = () => {
    setImportFeedback(null);
    fileInputRef.current?.click();
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      const result = onImportBackup(rawText, importTargetSlot);
      setImportFeedback({
        tone: result.ok ? 'success' : 'error',
        text: result.message,
      });
    };
    reader.onerror = () => {
      setImportFeedback({
        tone: 'error',
        text: '백업 파일을 읽지 못했습니다. 다시 시도해 주세요.',
      });
    };
    reader.readAsText(file);
  };

  const totalScorigamis = legacyArchive.scorigamis.length;
  const totalRetired = legacyArchive.retiredCoaches.length;

  return (
    <div
      data-testid="main-title-screen"
      className="relative min-h-screen w-full overflow-hidden bg-[#04150E] text-slate-100 flex flex-col justify-between"
    >
      {/* Stadium Turf & Gold Yard-Line Architectural Backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(ellipse 80% 60% at 50% 18%, rgba(16, 72, 46, 0.62) 0%, rgba(5, 24, 16, 0.94) 62%, #03100A 100%)',
        }}
      />
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-[0.14]"
        preserveAspectRatio="none"
        viewBox="0 0 1440 900"
      >
        {[120, 240, 360, 480, 600, 720, 840].map((y) => (
          <line
            key={y}
            x1="0"
            y1={y}
            x2="1440"
            y2={y}
            stroke="#D4AF37"
            strokeWidth={y === 480 ? '1.6' : '0.8'}
            strokeDasharray={y === 480 ? undefined : '4 8'}
          />
        ))}
        <line x1="120" y1="0" x2="120" y2="900" stroke="#D4AF37" strokeWidth="1" />
        <line x1="1320" y1="0" x2="1320" y2="900" stroke="#D4AF37" strokeWidth="1" />
        <polygon points="0,0 440,0 740,900 180,900" fill="rgba(212,175,55,0.06)" />
        <polygon points="1440,0 1000,0 700,900 1260,900" fill="rgba(212,175,55,0.06)" />
      </svg>

      {/* Top Gold Trim Line */}
      <div className="relative z-10 h-1 w-full bg-gradient-to-r from-transparent via-amber-400/80 to-transparent" />

      {/* Center Grand Title & 3-Slot Franchise Command Deck */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-7 sm:py-9">
        <div className="w-full max-w-5xl flex flex-col items-center">
          {/* Iconic Vector Shield & Football Crest */}
          <div className="mb-5 flex flex-col items-center">
            <svg
              viewBox="0 0 88 88"
              className="w-16 h-16 sm:w-20 sm:h-20 drop-shadow-[0_8px_28px_rgba(212,175,55,0.28)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="nflGoldGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#FDE68A" />
                  <stop offset="50%" stopColor="#D4AF37" />
                  <stop offset="100%" stopColor="#926C15" />
                </linearGradient>
                <linearGradient id="nflGreenShield" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#0E3B27" />
                  <stop offset="100%" stopColor="#05170F" />
                </linearGradient>
              </defs>
              <path
                d="M44 5L76 16V43C76 62.6 62.4 77.2 44 83C25.6 77.2 12 62.6 12 43V16L44 5Z"
                fill="url(#nflGreenShield)"
                stroke="url(#nflGoldGrad)"
                strokeWidth="3.2"
              />
              <path
                d="M44 11L70 20V42.5C70 59 58.8 71.3 44 76.4C29.2 71.3 18 59 18 42.5V20L44 11Z"
                fill="none"
                stroke="#D4AF37"
                strokeOpacity="0.45"
                strokeWidth="1.2"
              />
              <g fill="#FDE68A">
                <circle cx="32" cy="23" r="1.8" />
                <circle cx="40" cy="20" r="2.2" />
                <circle cx="48" cy="20" r="2.2" />
                <circle cx="56" cy="23" r="1.8" />
              </g>
              <ellipse
                cx="44"
                cy="47"
                rx="18"
                ry="11"
                transform="rotate(-26 44 47)"
                fill="#854D0E"
                stroke="#FDE68A"
                strokeWidth="1.8"
              />
              <path
                d="M36.5 51.2L51.5 42.8M39.5 45.7L42.3 50.6M43.2 43.7L46 48.6M46.9 41.6L49.7 46.5"
                stroke="#FFFFFF"
                strokeWidth="2"
                strokeLinecap="round"
              />
            </svg>

            <div className="mt-2.5 text-center">
              <p className="text-[11px] sm:text-xs font-mono-num font-bold tracking-[0.24em] text-amber-300/90 uppercase">
                1966 HISTORICAL DYNASTY · 32-TEAM FRANCHISE EDITION
              </p>
              <h1 className="mt-1 font-display text-4xl sm:text-5xl font-black tracking-wide text-white leading-[1.05]">
                NFL HEAD COACH{' '}
                <span className="text-transparent bg-clip-text bg-gradient-to-b from-amber-200 via-amber-400 to-amber-500">
                  SIM
                </span>
              </h1>
              <p className="mt-1.5 text-xs sm:text-sm text-emerald-100/75 font-medium">
                20대 천재 코치의 첫 부임부터 슈퍼볼 왕조 건설과 명예의 전당 헌액까지
              </p>
            </div>
          </div>

          {/* Import / Slot Feedback Banner */}
          {importFeedback && (
            <div
              role="status"
              data-testid="title-import-feedback"
              className={`w-full mb-4 rounded-lg px-4 py-3 text-xs sm:text-sm font-medium flex items-center gap-2.5 border ${
                importFeedback.tone === 'success'
                  ? 'bg-emerald-950/85 border-emerald-400/50 text-emerald-100'
                  : 'bg-rose-950/85 border-rose-400/50 text-rose-100'
              }`}
            >
              {importFeedback.tone === 'success' ? (
                <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              ) : (
                <AlertTriangle className="w-4 h-4 text-rose-400 shrink-0" />
              )}
              <span>{importFeedback.text}</span>
            </div>
          )}

          {/* 3 Independent Save Slot Cards (Slot 1 ~ Slot 3) */}
          <section
            aria-label="세이브 슬롯 선택"
            className="w-full"
          >
            <div className="flex items-center justify-between mb-2.5 px-0.5">
              <h2 className="text-xs sm:text-sm font-bold text-amber-300 tracking-wide">
                이어하기 / 세이브 슬롯 선택
              </h2>
              <span className="text-[11px] font-mono-num text-emerald-200/70">
                독립 슬롯 3개 · 명예의 전당 &amp; 스코리가미 공용 아카이브
              </span>
            </div>

            <div
              data-testid="save-slots-grid"
              className="grid grid-cols-1 md:grid-cols-3 gap-4"
            >
              {SAVE_SLOT_IDS.map((slotId) => {
                const slotData = saveSlots[slotId];
                const summary = slotData?.summary ?? null;
                const cfbSlotData = !summary ? cfbSlots?.[slotId] ?? null : null;
                const cfbSummary = cfbSlotData?.summary ?? null;
                const isLastActive = slotId === activeSlot;
                const isConfirmingDelete = confirmDeleteSlot === slotId;

                if (!summary && cfbSummary) {
                  const diffMeta = DIFFICULTY_PROFILES[cfbSummary.difficulty];
                  return (
                    <div
                      key={slotId}
                      data-testid={`save-slot-card-${slotId}`}
                      className={`min-h-[218px] rounded-xl border p-4 sm:p-5 flex flex-col justify-between transition-all ${
                        isLastActive
                          ? 'bg-gradient-to-b from-[#0C2F27] to-[#081F1A] border-emerald-400/80 shadow-[0_8px_26px_rgba(52,211,153,0.14)]'
                          : 'bg-[#081F1A]/95 border-emerald-400/30 hover:border-emerald-300/60'
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                          <span className="text-xs font-mono-num font-bold text-emerald-300 tracking-wide">
                            SLOT {slotId}
                          </span>
                          <span className="text-[11px] font-mono-num text-emerald-200/85 font-semibold">
                            🎓 CFB 다이너스티
                          </span>
                        </div>

                        <div className="mt-3 flex items-center gap-3 min-w-0">
                          <div
                            className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-sm font-extrabold text-white border-2 shrink-0"
                            style={{
                              backgroundColor: cfbSummary.teamPrimaryColor,
                              borderColor: cfbSummary.teamSecondaryColor,
                            }}
                          >
                            {cfbSummary.teamAbbr}
                          </div>
                          <div className="min-w-0">
                            <div className="text-sm font-bold text-white truncate">
                              {cfbSummary.coachDisplayTitle} ({cfbSummary.currentAge}세)
                            </div>
                            <div className="text-xs text-emerald-200/85 truncate">
                              <span className="font-mono-num font-bold text-amber-300 mr-1">
                                {cfbSummary.apRankLabel}
                              </span>
                              {cfbSummary.teamName} · {cfbSummary.conferenceShort}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 space-y-1 text-xs font-mono-num tabular-nums text-emerald-100/85">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-emerald-200/65">진행</span>
                            <span className="font-semibold text-white">
                              {cfbSummary.seasonYear} 시즌 · {cfbSummary.stageLabel}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-emerald-200/65">난이도</span>
                            <span className="font-semibold text-amber-200">
                              {diffMeta.labelEn} ({diffMeta.labelKo})
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-emerald-200/65">통산 전적</span>
                            <span className="font-semibold text-white">
                              {cfbSummary.totalWins}승 {cfbSummary.totalLosses}패
                              {cfbSummary.nationalChampionships > 0 && (
                                <span className="text-amber-300 ml-1.5">
                                  NC {cfbSummary.nationalChampionships}
                                </span>
                              )}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                            <span>마지막 저장</span>
                            <span>{formatKoreanTimestamp(cfbSummary.savedAt)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-white/[0.08]">
                        {isConfirmingDelete ? (
                          <div
                            data-testid={`slot-delete-confirm-box-${slotId}`}
                            className="space-y-2"
                          >
                            <p className="text-[11px] font-semibold text-rose-200 text-center">
                              Slot {slotId} CFB 다이너스티를 삭제할까요?
                            </p>
                            <div className="grid grid-cols-2 gap-2">
                              <button
                                type="button"
                                data-testid={`slot-delete-confirm-${slotId}`}
                                onClick={() => {
                                  onDeleteSlot(slotId);
                                  setConfirmDeleteSlot(null);
                                }}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                              >
                                삭제 확정
                              </button>
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteSlot(null)}
                                className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                              >
                                취소
                              </button>
                            </div>
                          </div>
                        ) : (
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              data-testid={`slot-load-btn-${slotId}`}
                              onClick={() => onLoadSlot(slotId)}
                              className="flex-1 min-h-[40px] px-3.5 py-2 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                            >
                              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                              <span>불러오기</span>
                            </button>
                            <button
                              type="button"
                              data-testid={`slot-delete-btn-${slotId}`}
                              onClick={() => setConfirmDeleteSlot(slotId)}
                              aria-label={`Slot ${slotId} 삭제`}
                              className="min-h-[40px] px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/75 border border-rose-500/35 text-rose-200 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                            >
                              <Trash2 className="w-3.5 h-3.5 shrink-0" />
                              <span>삭제</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                }

                if (!summary) {
                  return (
                    <button
                      key={slotId}
                      type="button"
                      data-testid={`slot-empty-btn-${slotId}`}
                      onClick={() => onStartNewCareerInSlot(slotId)}
                      className="group min-h-[218px] rounded-xl border border-dashed border-amber-400/35 hover:border-amber-300/80 bg-[#061A12]/80 hover:bg-[#0B2A1D]/90 p-5 flex flex-col items-center justify-between text-center transition-all cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
                    >
                      <div className="w-full flex items-center justify-between text-[11px] font-mono-num text-emerald-200/60">
                        <span className="font-bold text-amber-300/85">SLOT {slotId}</span>
                        <span>비어 있음</span>
                      </div>

                      <div className="my-3 flex flex-col items-center gap-2">
                        <div className="w-11 h-11 rounded-lg bg-amber-500/10 border border-amber-400/30 group-hover:border-amber-300/70 flex items-center justify-center transition-colors">
                          <Plus className="w-5 h-5 text-amber-300" />
                        </div>
                        <div className="font-display text-lg font-extrabold tracking-wide text-slate-200 group-hover:text-amber-200 transition-colors">
                          EMPTY SLOT
                        </div>
                        <p className="text-xs text-emerald-200/65">
                          클릭하여 Slot {slotId} 새 커리어 시작
                        </p>
                      </div>

                      <div className="w-full pt-2.5 border-t border-white/[0.06] text-[11px] font-semibold text-amber-300/80 group-hover:text-amber-200 flex items-center justify-center gap-1">
                        <span>새 감독 부임하기</span>
                        <ChevronRight className="w-3.5 h-3.5 group-hover:translate-x-0.5 transition-transform" />
                      </div>
                    </button>
                  );
                }

                const diffMeta = DIFFICULTY_PROFILES[summary.difficulty];

                return (
                  <div
                    key={slotId}
                    data-testid={`save-slot-card-${slotId}`}
                    className={`min-h-[218px] rounded-xl border p-4 sm:p-5 flex flex-col justify-between transition-all ${
                      isLastActive
                        ? 'bg-gradient-to-b from-[#0D3222] to-[#082016] border-amber-400/80 shadow-[0_8px_26px_rgba(212,175,55,0.14)]'
                        : 'bg-[#081F16]/95 border-emerald-400/25 hover:border-amber-400/55'
                    }`}
                  >
                    {/* Slot Header Line */}
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-white/[0.08]">
                        <span className="text-xs font-mono-num font-bold text-amber-300 tracking-wide">
                          SLOT {slotId}
                        </span>
                        <span className="text-[11px] font-mono-num text-emerald-200/75">
                          {isLastActive ? '최근 플레이' : summary.mode === 'historical' ? '1966 다이너스티' : '현대 시즌'}
                        </span>
                      </div>

                      {/* Team Color Emblem + Coach Identity */}
                      <div className="mt-3 flex items-center gap-3 min-w-0">
                        <div
                          className="w-11 h-11 rounded-lg flex items-center justify-center font-display text-base font-extrabold text-white border-2 shrink-0"
                          style={{
                            backgroundColor: summary.teamPrimaryColor,
                            borderColor: summary.teamSecondaryColor,
                          }}
                        >
                          {summary.teamAbbr}
                        </div>
                        <div className="min-w-0">
                          <div className="text-sm font-bold text-white truncate">
                            {summary.coachDisplayTitle} ({summary.currentAge}세)
                          </div>
                          <div className="text-xs text-emerald-200/80 truncate">
                            {summary.teamName}
                          </div>
                        </div>
                      </div>

                      {/* Clean Tabular Career Metadata (Zero Pill Clutter) */}
                      <div className="mt-3 space-y-1 text-xs font-mono-num tabular-nums text-emerald-100/85">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-emerald-200/65">진행</span>
                          <span className="font-semibold text-white">
                            {summary.seasonYear} 시즌 · {summary.stageLabel}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-emerald-200/65">난이도</span>
                          <span className="font-semibold text-amber-200">
                            {diffMeta.labelEn} ({diffMeta.labelKo})
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-emerald-200/65">통산 전적</span>
                          <span className="font-semibold text-white">
                            {summary.totalWins}승 {summary.totalLosses}패
                            {summary.totalTies > 0 ? ` ${summary.totalTies}무` : ''}
                            {summary.superBowlWins > 0 && (
                              <span className="text-amber-300 ml-1.5">
                                SB {summary.superBowlWins}
                              </span>
                            )}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-2 text-[11px] text-slate-400">
                          <span>마지막 저장</span>
                          <span>{formatKoreanTimestamp(summary.savedAt)}</span>
                        </div>
                      </div>
                    </div>

                    {/* Slot Action Controls (or Inline 2-Step Delete Confirm) */}
                    <div className="mt-4 pt-3 border-t border-white/[0.08]">
                      {isConfirmingDelete ? (
                        <div
                          data-testid={`slot-delete-confirm-box-${slotId}`}
                          className="space-y-2"
                        >
                          <p className="text-[11px] font-semibold text-rose-200 text-center">
                            Slot {slotId} 데이터를 삭제할까요? (기록실은 보존)
                          </p>
                          <div className="grid grid-cols-2 gap-2">
                            <button
                              type="button"
                              data-testid={`slot-delete-confirm-${slotId}`}
                              onClick={() => {
                                onDeleteSlot(slotId);
                                setConfirmDeleteSlot(null);
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold whitespace-nowrap cursor-pointer transition-colors"
                            >
                              삭제 확정
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteSlot(null)}
                              className="min-h-[38px] px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold whitespace-nowrap cursor-pointer transition-colors"
                            >
                              취소
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            data-testid={`slot-load-btn-${slotId}`}
                            onClick={() => onLoadSlot(slotId)}
                            className="flex-1 min-h-[40px] px-3.5 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer transition-colors"
                          >
                            <Play className="w-3.5 h-3.5 fill-current shrink-0" />
                            <span>불러오기</span>
                          </button>
                          <button
                            type="button"
                            data-testid={`slot-delete-btn-${slotId}`}
                            onClick={() => setConfirmDeleteSlot(slotId)}
                            aria-label={`Slot ${slotId} 삭제`}
                            className="min-h-[40px] px-3 py-2 rounded-lg bg-rose-950/60 hover:bg-rose-900/75 border border-rose-500/35 text-rose-200 text-xs font-semibold inline-flex items-center justify-center gap-1 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                          >
                            <Trash2 className="w-3.5 h-3.5 shrink-0" />
                            <span>삭제</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>

          {/* Bottom Utility Command Strip: New Career · Load Backup JSON · Hall of Fame */}
          <nav
            aria-label="메인 타이틀 보조 메뉴"
            className="w-full grid grid-cols-1 md:grid-cols-3 gap-3 mt-4"
          >
            {/* New Career (Auto-targets first empty slot or active slot) */}
            <button
              type="button"
              data-testid="title-new-career-btn"
              onClick={() => onStartNewCareerInSlot(defaultNewSlot)}
              className="group text-left rounded-xl bg-[#0A2218]/95 hover:bg-[#0F2F21] border border-amber-500/40 hover:border-amber-400/80 px-4 py-3.5 transition-all flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/45 flex items-center justify-center shrink-0">
                  <PlusCircle className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold text-white group-hover:text-amber-200 transition-colors leading-tight">
                    새 커리어 시작
                  </div>
                  <p className="text-[11px] font-mono-num text-emerald-200/75 mt-0.5 truncate">
                    Slot {defaultNewSlot}에 1966 / 현대 NFL / CFB 대학 개막
                  </p>
                </div>
              </div>
              <ChevronRight className="w-4 h-4 text-amber-400/75 shrink-0" />
            </button>

            {/* Load Backup JSON with Target Slot Selector */}
            <div className="rounded-xl bg-[#081C14]/95 border border-emerald-400/30 px-4 py-3 flex flex-col justify-between gap-2">
              <div className="flex items-center justify-between gap-2">
                <button
                  type="button"
                  data-testid="title-load-backup-btn"
                  onClick={handleTriggerFileUpload}
                  className="group flex-1 text-left flex items-center gap-3 min-w-0 cursor-pointer"
                >
                  <div className="w-9 h-9 rounded-lg bg-emerald-500/15 border border-emerald-400/35 flex items-center justify-center shrink-0">
                    <FolderUp className="w-4 h-4 text-emerald-300" />
                  </div>
                  <div className="min-w-0">
                    <div className="font-display text-sm sm:text-base font-extrabold text-white group-hover:text-amber-200 transition-colors leading-tight">
                      백업 파일 불러오기
                    </div>
                    <p className="text-[11px] text-emerald-200/70 mt-0.5 truncate">
                      .json → Slot {importTargetSlot} 복원
                    </p>
                  </div>
                </button>
                <div className="flex items-center gap-1 shrink-0" role="group" aria-label="복원할 슬롯 선택">
                  {SAVE_SLOT_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      data-testid={`import-target-slot-${id}`}
                      onClick={() => setImportTargetSlot(id)}
                      className={`w-7 h-7 rounded text-xs font-mono-num font-bold transition-colors cursor-pointer ${
                        importTargetSlot === id
                          ? 'bg-emerald-400 text-slate-950'
                          : 'bg-white/5 text-slate-300 hover:bg-white/15'
                      }`}
                    >
                      {id}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Shared Hall of Fame & Scorigami Archive */}
            <button
              type="button"
              data-testid="title-hof-btn"
              onClick={() => setShowHallOfFame(true)}
              className="group text-left rounded-xl bg-[#081C14]/95 hover:bg-[#0D2A1E] border border-amber-500/35 hover:border-amber-400/75 px-4 py-3.5 transition-all flex items-center justify-between gap-3 cursor-pointer"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-amber-500/15 border border-amber-400/40 flex items-center justify-center shrink-0">
                  <Trophy className="w-5 h-5 text-amber-300" />
                </div>
                <div className="min-w-0">
                  <div className="font-display text-base font-extrabold text-white group-hover:text-amber-200 transition-colors leading-tight">
                    명예의 전당 &amp; 기록실
                  </div>
                  <p className="text-[11px] font-mono-num text-amber-200/80 mt-0.5 truncate">
                    은퇴 감독 {totalRetired}명 · 스코리가미 {totalScorigamis}건
                  </p>
                </div>
              </div>
              <Award className="w-4 h-4 text-amber-400/80 shrink-0" />
            </button>
          </nav>

          {/* Hidden JSON Backup Input */}
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            data-testid="title-backup-file-input"
            onChange={handleFileChange}
            className="hidden"
          />
        </div>
      </main>

      {/* Clean Archival Footer */}
      <footer className="relative z-10 border-t border-amber-500/15 bg-[#03100A]/80 px-4 py-3">
        <div className="max-w-5xl mx-auto flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono-num text-emerald-200/60">
          <span>FOOTBALL MANAGER: NFL HEAD COACH SIM</span>
          <span>
            3 INDEPENDENT SAVE SLOTS · SHARED HALL OF FAME &amp; SCORIGAMI ARCHIVE
          </span>
        </div>
      </footer>

      {/* Hall of Fame & Cumulative Scorigami Modal */}
      {showHallOfFame && (
        <HallOfFameModal
          legacyArchive={legacyArchive}
          activeSeason={activeCareerSeason}
          onClose={() => setShowHallOfFame(false)}
        />
      )}
    </div>
  );
}
