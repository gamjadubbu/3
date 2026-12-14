import { Flame, Trophy, Users } from 'lucide-react';
import { getCfbTeamById } from '../../data/cfbTeams';
import type { FieldStormingEvent } from '../../engine/cfbSeason';

interface FieldStormingOverlayProps {
  event: FieldStormingEvent;
  onDismiss: () => void;
}

export function FieldStormingOverlay({
  event,
  onDismiss,
}: FieldStormingOverlayProps) {
  const underdog = getCfbTeamById(event.underdogTeamId);
  const victim = getCfbTeamById(event.upsetVictimTeamId);

  return (
    <div
      data-testid="field-storming-modal"
      role="dialog"
      aria-modal="true"
      aria-label="업셋 관중 난입 연출"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
    >
      <div className="relative w-full max-w-xl overflow-hidden rounded-2xl border-2 border-amber-400 bg-[#071912] shadow-[0_0_50px_rgba(245,158,11,0.35)]">
        {/* Top Stadium Turf Rush Header */}
        <div
          className="relative px-6 py-5 text-center border-b border-amber-400/35"
          style={{
            background: `linear-gradient(135deg, ${underdog.primaryColor}E6 0%, #091E15 55%, #0B1320 100%)`,
          }}
        >
          <div className="inline-flex items-center gap-2 text-xs font-mono-num font-extrabold tracking-widest text-amber-300 uppercase">
            <Flame className="w-4 h-4 text-amber-400" />
            <span>COLLEGE FOOTBALL HISTORIC UPSET</span>
            <Flame className="w-4 h-4 text-amber-400" />
          </div>
          <h2
            data-testid="field-storming-title"
            className="mt-2 font-display text-3xl sm:text-4xl font-black tracking-wide text-white leading-tight"
          >
            🚨 UPSET! FIELD STORMING!
          </h2>
          <p className="mt-1.5 text-xs sm:text-sm text-amber-100/90 font-medium">
            {event.seasonYear} 시즌 · {event.weekLabel} · {underdog.stadiumName} 관중 전원 필드 난입!
          </p>
        </div>

        {/* Scoreboard & Impact Body */}
        <div className="p-6 space-y-5">
          {/* Upset Scoreline */}
          <div className="rounded-xl bg-[#0D1F17] border border-emerald-400/30 p-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0">
              <div
                className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0"
                style={{
                  backgroundColor: underdog.primaryColor,
                  borderColor: underdog.secondaryColor,
                }}
              >
                {underdog.abbr}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-mono-num font-bold text-emerald-300">
                  NR 언더독 승리
                </div>
                <div className="text-sm sm:text-base font-bold text-white truncate">
                  {underdog.name}
                </div>
              </div>
            </div>

            <div className="font-display text-3xl sm:text-4xl font-black tabular-nums text-amber-300 shrink-0 px-2">
              {event.underdogScore} - {event.victimScore}
            </div>

            <div className="flex items-center gap-3 min-w-0 text-right">
              <div className="min-w-0">
                <div className="text-[11px] font-mono-num font-bold text-rose-300">
                  #{event.upsetVictimRank} 강호 격침
                </div>
                <div className="text-sm sm:text-base font-bold text-slate-200 truncate">
                  {victim.name}
                </div>
              </div>
              <div
                className="w-12 h-12 rounded-lg flex items-center justify-center font-display text-lg font-extrabold text-white border-2 shrink-0 opacity-85"
                style={{
                  backgroundColor: victim.primaryColor,
                  borderColor: victim.secondaryColor,
                }}
              >
                {victim.abbr}
              </div>
            </div>
          </div>

          <p className="text-sm text-slate-200 leading-relaxed text-center">
            {event.headline}
          </p>

          {/* Fan Support & AD Trust Rewards */}
          <div className="grid grid-cols-2 gap-3 text-center">
            <div className="rounded-lg bg-[#0B1422] border border-amber-400/30 p-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-amber-300">
                <Users className="w-3.5 h-3.5" />
                <span>캠퍼스 팬 민심</span>
              </div>
              <div className="mt-1 font-display text-2xl font-black text-emerald-300 tabular-nums">
                +{event.fanSupportDelta}%
              </div>
            </div>
            <div className="rounded-lg bg-[#0B1422] border border-sky-400/30 p-3">
              <div className="flex items-center justify-center gap-1.5 text-xs font-semibold text-sky-300">
                <Trophy className="w-3.5 h-3.5" />
                <span>총장/이사회 신뢰도</span>
              </div>
              <div className="mt-1 font-display text-2xl font-black text-amber-300 tabular-nums">
                +{event.ownerTrustDelta}%
              </div>
            </div>
          </div>

          <button
            type="button"
            data-testid="dismiss-field-storming-btn"
            onClick={onDismiss}
            className="w-full py-3 px-5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm transition-colors cursor-pointer"
          >
            열광의 밤을 뒤로하고 시즌 계속 진행
          </button>
        </div>
      </div>
    </div>
  );
}
