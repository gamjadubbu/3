import { Check, ClipboardList, Flame, Shield, Sparkles, Zap } from 'lucide-react';
import {
  buildCoordinatorStaffMeeting,
  getGameplanOptionsForRole,
  getSignatureCallMeta,
  type CoordinatorCareerState,
  type CoordinatorGameplanId,
  type CoordinatorStaffChoice,
} from '../../engine/coordinatorMode';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface CoordinatorWeeklyPanelProps {
  coordinator: CoordinatorCareerState;
  week: number;
  seasonYear: number;
  league: 'NFL' | 'CFB';
  opponentName: string;
  opponentAbbr: string;
  opponentOffense: number;
  opponentDefense: number;
  onInstallGameplan: (planId: CoordinatorGameplanId) => void;
  onResolveStaffMeeting: (choice: CoordinatorStaffChoice) => void;
}

/**
 * Active between-games Coordinator Command Center:
 * 1) [📋 주간 게임플랜 설치 (Gameplan Install)] — Pick 1 of 3 OC or DC weekly drills
 * 2) [16-bit RPG Head Coach Staff Meeting] — Briefs opponent & grants 1x Signature Call
 */
export function CoordinatorWeeklyPanel({
  coordinator,
  week,
  seasonYear,
  league,
  opponentName,
  opponentAbbr,
  opponentOffense,
  opponentDefense,
  onInstallGameplan,
  onResolveStaffMeeting,
}: CoordinatorWeeklyPanelProps) {
  if (coordinator.role === 'HC') return null;

  const role = coordinator.role;
  const options = getGameplanOptionsForRole(role);
  const installedPlanId =
    coordinator.weeklyGameplan &&
    coordinator.weeklyGameplan.week === week &&
    coordinator.weeklyGameplan.seasonYear === seasonYear
      ? coordinator.weeklyGameplan.planId
      : null;

  const resolvedMeeting =
    coordinator.weeklyStaffMeeting &&
    coordinator.weeklyStaffMeeting.week === week &&
    coordinator.weeklyStaffMeeting.seasonYear === seasonYear
      ? coordinator.weeklyStaffMeeting
      : null;

  const meeting = buildCoordinatorStaffMeeting({
    role,
    week,
    seasonYear,
    opponentName,
    opponentAbbr,
    opponentOffense,
    opponentDefense,
    league,
  });

  const sigMeta = getSignatureCallMeta(
    role === 'OC' ? 'FLEA_FLICKER' : 'DISGUISED_BLITZ'
  );

  const accentBorder =
    role === 'OC' ? 'border-amber-400/40' : 'border-sky-400/40';
  const accentText = role === 'OC' ? 'text-amber-300' : 'text-sky-300';

  return (
    <section
      data-testid="coordinator-weekly-panel"
      className="space-y-4"
      aria-label="코디네이터 주간 게임플랜 및 스태프 회의"
    >
      {/* 1. Weekly Gameplan Install Panel */}
      <div
        className={`rounded-xl bg-[#0F172A] border ${accentBorder} p-4 sm:p-5 shadow-lg space-y-3.5`}
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div
              className={`w-8 h-8 rounded-lg flex items-center justify-center border ${
                role === 'OC'
                  ? 'bg-amber-500/15 border-amber-400/40 text-amber-300'
                  : 'bg-sky-500/15 border-sky-400/40 text-sky-300'
              }`}
            >
              <ClipboardList className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-sm sm:text-base font-extrabold text-white tracking-tight flex items-center gap-2">
                <span>📋 주간 게임플랜 설치 (Gameplan Install)</span>
                <span className={`font-mono-num text-xs font-bold ${accentText}`}>
                  WEEK {week} · {role === 'OC' ? '공격 코디네이터' : '수비 코디네이터'}
                </span>
              </h3>
              <p className="text-xs text-slate-400">
                이번 주 {opponentName} ({opponentAbbr})전 담당 파트 버프 훈련 3가지 중 1가지를 선택해 설치하세요.
              </p>
            </div>
          </div>

          <div className="font-mono-num text-xs font-bold">
            {installedPlanId ? (
              <span className="text-emerald-300 flex items-center gap-1">
                <Check className="w-3.5 h-3.5" />
                게임플랜 설치 완료
              </span>
            ) : (
              <span className="text-amber-300">미설치 · 1개 선택 권장</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {options.map((opt, idx) => {
            const isSelected = installedPlanId === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                data-testid={`gameplan-option-${opt.id}`}
                onClick={() => onInstallGameplan(opt.id)}
                className={`text-left rounded-xl p-3.5 border transition-all cursor-pointer flex flex-col justify-between gap-2 ${
                  isSelected
                    ? role === 'OC'
                      ? 'bg-amber-950/50 border-amber-400 ring-1 ring-amber-400/50'
                      : 'bg-sky-950/50 border-sky-400 ring-1 ring-sky-400/50'
                    : 'bg-[#131E33] border-white/10 hover:border-white/30 hover:bg-[#182540]'
                }`}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono-num text-[11px] font-bold text-slate-400">
                      DRILL {idx + 1}
                    </span>
                    <span
                      className={`font-mono-num text-[11px] font-extrabold ${
                        isSelected
                          ? 'text-emerald-300'
                          : role === 'OC'
                            ? 'text-amber-300'
                            : 'text-sky-300'
                      }`}
                    >
                      {opt.effectBadge}
                    </span>
                  </div>
                  <div className="text-sm font-extrabold text-white leading-snug flex items-center gap-1.5">
                    {role === 'OC' ? (
                      <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    ) : (
                      <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                    )}
                    <span>{opt.title}</span>
                  </div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {opt.description}
                  </p>
                </div>

                <div className="pt-2 border-t border-white/[0.06] flex items-center justify-between text-[11px] font-bold">
                  <span
                    className={
                      isSelected ? 'text-emerald-300' : 'text-slate-400'
                    }
                  >
                    {isSelected ? '✓ 이번 주 경기에 활성화됨' : '클릭하여 설치'}
                  </span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Weekly Head Coach Staff Meeting (16-bit Retro RPG Dialogue Box) */}
      <div
        data-testid="coordinator-staff-meeting-box"
        className="relative rounded-lg bg-[#0A1328] border-2 border-[#E2E8F0]/80 shadow-[0_0_0_2px_#060B18,0_8px_24px_rgba(0,0,0,0.55)] overflow-hidden"
      >
        <div className="px-4 py-2 bg-[#132245] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-num text-xs font-extrabold text-amber-300 tracking-wide">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{meeting.headline}</span>
          </div>
          <div className="font-mono-num text-[11px] font-bold text-slate-300">
            {resolvedMeeting ? (
              <span className="text-emerald-300">
                ✓ {sigMeta.shortLabel} 1회권 지급 완료
              </span>
            ) : (
              <span className="text-amber-200">
                보상: 경기 중 {sigMeta.shortLabel} 1회권
              </span>
            )}
          </div>
        </div>

        <div className="p-4 flex flex-col sm:flex-row items-start gap-4">
          {/* 16-bit Head Coach Pixel Portrait */}
          <div className="flex flex-row sm:flex-col items-center gap-2 shrink-0">
            <div className="p-1 bg-[#060C1A] border-2 border-amber-300/75 rounded">
              <CoachPixelPortrait role="COACH" size={72} />
            </div>
            <div className="text-left sm:text-center">
              <div className="text-xs font-extrabold text-amber-300 font-mono-num">
                HEAD COACH
              </div>
              <div className="text-[10px] text-slate-400">{meeting.hcName}</div>
            </div>
          </div>

          <div className="flex-1 min-w-0 space-y-3">
            {!resolvedMeeting ? (
              <>
                <p className="text-sm text-slate-100 leading-relaxed font-medium">
                  {meeting.dialogue}
                </p>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  {meeting.choices.map((ch) => (
                    <button
                      key={ch.id}
                      type="button"
                      data-testid={`staff-meeting-choice-${ch.id}`}
                      onClick={() => onResolveStaffMeeting(ch)}
                      className="text-left rounded-lg bg-[#13213D] hover:bg-[#1B2F57] border border-amber-300/45 hover:border-amber-300 px-3.5 py-2.5 transition-colors cursor-pointer space-y-1"
                    >
                      <div className="text-xs sm:text-sm font-extrabold text-white flex items-center gap-1.5">
                        <span className="text-amber-300 font-mono-num">▶</span>
                        <span>{ch.label}</span>
                      </div>
                      <div className="text-[11px] font-mono-num font-bold text-emerald-300">
                        {ch.sublabel}
                      </div>
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <div className="space-y-2.5">
                <p className="text-sm text-emerald-100 leading-relaxed font-medium">
                  {resolvedMeeting.coachReply}
                </p>
                <div className="rounded-lg bg-[#0F1E38] border border-emerald-400/40 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="flex items-center gap-2 font-bold text-amber-300">
                    <Flame className="w-4 h-4 text-orange-400 shrink-0" />
                    <span>
                      시그니처 콜 확보: {sigMeta.label} (이번 경기 1회 사용 가능)
                    </span>
                  </div>
                  <span className="font-mono-num text-[11px] text-slate-300">
                    방향: {resolvedMeeting.focusLabel}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
