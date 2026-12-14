import { FastForward, X } from 'lucide-react';
import { formatClock, formatQuarter } from '../engine/simulator';
import type { MatchState } from '../engine/types';

interface SkipMatchConfirmModalProps {
  state: MatchState;
  onConfirmSkip: () => void;
  onCancel: () => void;
}

export function SkipMatchConfirmModal({
  state,
  onConfirmSkip,
  onCancel,
}: SkipMatchConfirmModalProps) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="skip-match-title"
      data-testid="skip-match-confirm-modal"
      className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
    >
      <div className="w-full max-w-md rounded-xl bg-[#111927] border border-amber-400/45 shadow-2xl overflow-hidden text-slate-100">
        <div className="px-5 py-4 bg-[#162033] border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <FastForward className="w-5 h-5 text-amber-400 shrink-0" />
            <h2
              id="skip-match-title"
              className="text-base font-extrabold text-white"
            >
              경기 스킵 (남은 경기 즉시 시뮬레이션)
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="닫기"
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-5 space-y-4 text-sm">
          <div className="rounded-lg bg-[#0A101B] border border-white/10 px-4 py-3 flex items-center justify-between font-mono-num">
            <div className="text-xs text-slate-400">
              현재 상황 ·{' '}
              <span className="text-amber-300 font-bold">
                {formatQuarter(state.quarter)} {formatClock(state.clockSeconds)}
              </span>
            </div>
            <div className="text-base font-extrabold text-white tabular-nums">
              {state.awayTeam.abbr} {state.awayScore} : {state.homeScore}{' '}
              {state.homeTeam.abbr}
            </div>
          </div>

          <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
            현재 점수·남은 시간·볼 위치 상태를 그대로 이어받아 4쿼터 종료(동점 시 연장전 포함)까지 백그라운드에서 즉시 시뮬레이션하시겠습니까?
          </p>

          <p className="text-xs text-slate-400 leading-relaxed">
            실시간 문자 중계 로그, 최종 박스스코어, 핵심 스타 3인방 개인 기록, 부상 판정, 스코리가미, 팬 민심/구단주 신뢰도가 모두 정상 반영됩니다.
          </p>

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              data-testid="cancel-skip-match-btn"
              onClick={onCancel}
              className="px-4 py-2 rounded-lg bg-[#1B263B] hover:bg-[#24324D] border border-white/10 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              계속 플레이
            </button>
            <button
              type="button"
              data-testid="confirm-skip-match-btn"
              onClick={onConfirmSkip}
              className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-extrabold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FastForward className="w-3.5 h-3.5" />
              <span>결과 보기 (즉시 시뮬)</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
