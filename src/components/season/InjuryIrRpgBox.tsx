import { AlertTriangle, Check, HeartPulse, ShieldAlert } from 'lucide-react';
import type {
  InjuredStarter,
  InjuryWeeklyDecision,
} from '../../engine/halftimeAndInjury';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface InjuryIrRpgBoxProps {
  injuries: InjuredStarter[];
  lastInjurySummary?: string | null;
  onSelectDecision: (injuryId: string, decision: InjuryWeeklyDecision) => void;
}

export function InjuryIrRpgBox({
  injuries,
  lastInjurySummary,
  onSelectDecision,
}: InjuryIrRpgBoxProps) {
  if (injuries.length === 0 && !lastInjurySummary) return null;

  return (
    <section
      aria-label="메디컬 스태프 부상자 명단 브리핑"
      data-testid="injury-ir-rpg-box"
      className="rounded-md bg-[#08151B] border-4 border-double border-rose-300/85 p-3.5 sm:p-4 shadow-[0_6px_22px_rgba(0,0,0,0.5)]"
    >
      <div className="flex flex-col sm:flex-row items-start gap-4">
        {/* 16-bit Pixel Medical Trainer Portrait */}
        <div className="flex sm:flex-col items-center gap-3 sm:gap-1.5 shrink-0 sm:w-28">
          <div className="p-1 bg-[#0C212A] border-2 border-rose-300/80 rounded-sm">
            <CoachPixelPortrait role="TRAINER" size={68} />
          </div>
          <div className="sm:text-center">
            <div className="text-xs font-extrabold text-white leading-tight">
              닥터 김 팀 닥터
            </div>
            <div className="text-[10px] font-mono-num text-rose-300 font-bold mt-0.5">
              MEDICAL · IR REPORT
            </div>
          </div>
        </div>

        {/* Briefing & Choices */}
        <div className="flex-1 min-w-0 w-full space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/15">
            <div className="flex items-center gap-2 text-xs font-bold text-rose-300">
              <HeartPulse className="w-4 h-4 shrink-0" />
              <span>🚑 주전 부상자 명단(IR) 주간 메디컬 리포트</span>
            </div>
            {injuries.length > 0 && (
              <span className="text-[11px] font-mono-num text-rose-200 font-bold">
                현재 부상 {injuries.length}명
              </span>
            )}
          </div>

          {lastInjurySummary && (
            <div className="text-xs text-emerald-200 bg-emerald-950/35 border border-emerald-400/30 rounded px-3 py-1.5">
              {lastInjurySummary}
            </div>
          )}

          {injuries.map((inj) => {
            const isForcing = inj.decisionThisWeek === 'FORCE_RETURN';
            return (
              <div
                key={inj.id}
                data-testid={`ir-player-row-${inj.position}`}
                className="rounded-lg bg-[#0D1E26] border border-white/10 p-3 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div className="font-bold text-white flex flex-wrap items-center gap-2">
                    <span className="text-rose-300 font-mono-num">
                      [{inj.position}]
                    </span>
                    <span>{inj.playerName}</span>
                    <span className="text-slate-400 font-normal">
                      · {inj.injuryName}
                    </span>
                  </div>
                  <div className="font-mono-num text-[11px] flex items-center gap-2">
                    <span className="text-amber-300 font-bold">
                      결장 {inj.weeksRemaining}주 남음
                    </span>
                    <span className="text-slate-500">·</span>
                    <span
                      className={
                        isForcing
                          ? 'text-emerald-300 font-bold'
                          : 'text-rose-300 font-bold'
                      }
                    >
                      {isForcing
                        ? `${inj.unit} 패널티 면제 (투혼 출전)`
                        : `${inj.unit} -${inj.ovrPenalty} OVR`}
                    </span>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                  <button
                    type="button"
                    data-testid={`ir-choice-rest-${inj.position}`}
                    onClick={() => onSelectDecision(inj.id, 'REST')}
                    className={`text-left px-3 py-2 rounded border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      !isForcing
                        ? 'bg-emerald-500/20 border-emerald-400 text-white font-bold'
                        : 'bg-[#09141A] border-white/15 text-slate-300 hover:border-emerald-400/50'
                    }`}
                  >
                    <div>
                      <div>완벽 회복 휴식 (안정적 복귀)</div>
                      <div className="text-[10px] text-slate-400 font-normal mt-0.5">
                        이번 주 {inj.unit} -{inj.ovrPenalty} 감수 · 재부상 위험 0% · 결장 -1주 확정
                      </div>
                    </div>
                    {!isForcing && <Check className="w-4 h-4 text-emerald-300 shrink-0" />}
                  </button>

                  <button
                    type="button"
                    data-testid={`ir-choice-force-${inj.position}`}
                    onClick={() => onSelectDecision(inj.id, 'FORCE_RETURN')}
                    className={`text-left px-3 py-2 rounded border text-xs transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isForcing
                        ? 'bg-amber-500/20 border-amber-400 text-white font-bold'
                        : 'bg-[#09141A] border-white/15 text-slate-300 hover:border-amber-400/50'
                    }`}
                  >
                    <div>
                      <div className="inline-flex items-center gap-1">
                        <AlertTriangle className="w-3.5 h-3.5 text-amber-300" />
                        <span>무리한 조기 복귀 강행 (재부상 위험)</span>
                      </div>
                      <div className="text-[10px] text-amber-200/80 font-normal mt-0.5">
                        이번 주 OVR 하락 해제 · 경기 후 38% 확률로 재부상(+2~3주 연장)
                      </div>
                    </div>
                    {isForcing && <ShieldAlert className="w-4 h-4 text-amber-300 shrink-0" />}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
