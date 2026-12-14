import { ClipboardList, Flame, Shield, Zap, Scale } from 'lucide-react';
import {
  HALFTIME_ADJUSTMENTS,
  type HalftimeAdjustmentId,
} from '../engine/halftimeAndInjury';
import type { MatchState } from '../engine/types';

interface HalftimeAdjustmentModalProps {
  state: MatchState;
  onSelectAdjustment: (adjustment: HalftimeAdjustmentId) => void;
}

export function HalftimeAdjustmentModal({
  state,
  onSelectAdjustment,
}: HalftimeAdjustmentModalProps) {
  const userSide = state.userSide;
  const oppSide = userSide === 'home' ? 'away' : 'home';
  const userTeam = userSide === 'home' ? state.homeTeam : state.awayTeam;
  const oppTeam = oppSide === 'home' ? state.homeTeam : state.awayTeam;
  const userScore = userSide === 'home' ? state.homeScore : state.awayScore;
  const oppScore = oppSide === 'home' ? state.homeScore : state.awayScore;
  const uStats = state.stats[userSide];
  const oStats = state.stats[oppSide];

  const toneBorder = {
    sky: 'border-sky-400/45 hover:border-sky-300 bg-sky-950/25 hover:bg-sky-900/35',
    emerald:
      'border-emerald-400/45 hover:border-emerald-300 bg-emerald-950/25 hover:bg-emerald-900/35',
    rose: 'border-rose-400/45 hover:border-rose-300 bg-rose-950/25 hover:bg-rose-900/35',
    slate: 'border-white/20 hover:border-amber-300/70 bg-[#141E30] hover:bg-[#1B2840]',
  };

  const renderIcon = (id: HalftimeAdjustmentId) => {
    switch (id) {
      case 'AIR_ATTACK':
        return <Zap className="w-5 h-5 text-sky-300 shrink-0" />;
      case 'GROUND_CONTROL':
        return <Flame className="w-5 h-5 text-emerald-300 shrink-0" />;
      case 'BLITZ_PRESSURE':
        return <Shield className="w-5 h-5 text-rose-300 shrink-0" />;
      default:
        return <Scale className="w-5 h-5 text-amber-300 shrink-0" />;
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="halftime-modal-title"
      data-testid="halftime-adjustment-modal"
      className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
    >
      <div className="w-full max-w-4xl rounded-2xl bg-[#0E1624] border-2 border-amber-400/55 shadow-2xl overflow-hidden my-auto text-slate-100">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#172135] via-[#121A2B] to-[#172135] border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/15 border border-amber-400/50 flex items-center justify-center shrink-0">
              <ClipboardList className="w-5 h-5 text-amber-300" />
            </div>
            <div>
              <div className="font-mono-num text-[11px] font-bold text-amber-300 tracking-wider">
                HALFTIME LOCKER ROOM · 3~4쿼터 후반전 전술 지시
              </div>
              <h2
                id="halftime-modal-title"
                className="font-display text-2xl font-extrabold text-white tracking-wide"
              >
                하프타임 라커룸 조정
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-3 font-mono-num text-sm bg-[#0A101B] border border-white/10 rounded-lg px-3.5 py-2">
            <span className="font-bold text-amber-300">{userTeam.abbr}</span>
            <span className="text-xl font-extrabold text-white tabular-nums">
              {userScore}
            </span>
            <span className="text-slate-500">:</span>
            <span className="text-xl font-extrabold text-slate-200 tabular-nums">
              {oppScore}
            </span>
            <span className="font-bold text-slate-400">{oppTeam.abbr}</span>
          </div>
        </div>

        <div className="p-5 sm:p-6 space-y-5">
          {/* First-Half Stat Summary Table */}
          <section
            aria-label="전반전 통계 요약"
            className="rounded-xl bg-[#0A101B] border border-white/10 p-4"
          >
            <div className="text-xs font-mono-num font-bold text-slate-400 mb-3">
              전반전(1~2쿼터) 핵심 스탯 비교
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-2.5 text-center font-mono-num">
              {[
                { label: '총 야드', u: `${uStats.totalYards}Y`, o: `${oStats.totalYards}Y` },
                { label: '패싱 야드', u: `${uStats.passingYards}Y`, o: `${oStats.passingYards}Y` },
                { label: '러싱 야드', u: `${uStats.rushingYards}Y`, o: `${oStats.rushingYards}Y` },
                { label: '퍼스트 다운', u: `${uStats.firstDowns}`, o: `${oStats.firstDowns}` },
                { label: '턴오버', u: `${uStats.turnovers}`, o: `${oStats.turnovers}` },
                { label: '색 (SACK)', u: `${uStats.sacks}`, o: `${oStats.sacks}` },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className="rounded-lg bg-[#121B2C] border border-white/[0.06] px-2 py-2"
                >
                  <div className="text-[10px] text-slate-400">{stat.label}</div>
                  <div className="text-sm font-extrabold text-white mt-1 tabular-nums">
                    <span className="text-amber-300">{stat.u}</span>
                    <span className="text-slate-600 mx-1">/</span>
                    <span className="text-slate-300">{stat.o}</span>
                  </div>
                </div>
              ))}
            </div>
          </section>

          {/* 4 Second-Half Tactical Adjustments */}
          <section aria-label="후반전 전술 선택" className="space-y-2.5">
            <div className="text-xs font-semibold text-slate-300">
              3~4쿼터 동안 적용할 후반전 팀 방침 1가지를 선택하세요 (선택 즉시 3쿼터 킥오프 진행):
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {HALFTIME_ADJUSTMENTS.map((adj) => (
                <button
                  key={adj.id}
                  type="button"
                  data-testid={`halftime-choice-${adj.id}`}
                  onClick={() => onSelectAdjustment(adj.id)}
                  className={`text-left rounded-xl border-2 p-4 transition-all cursor-pointer flex flex-col justify-between gap-2.5 ${toneBorder[adj.accentTone]}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      {renderIcon(adj.id)}
                      <div>
                        <div className="text-sm sm:text-base font-extrabold text-white leading-tight">
                          {adj.orderLabel} {adj.titleKo}
                        </div>
                        <div className="text-[10px] font-mono-num text-slate-400 mt-0.5">
                          {adj.titleEn}
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="space-y-1 text-xs pt-2 border-t border-white/10">
                    <div className="text-emerald-300 font-semibold">
                      ▲ 효과: {adj.buffSummary}
                    </div>
                    <div className="text-rose-300/90">
                      ▼ 리스크: {adj.debuffSummary}
                    </div>
                  </div>
                </button>
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
