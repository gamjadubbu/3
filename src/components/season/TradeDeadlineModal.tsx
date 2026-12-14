import { useState } from 'react';
import { ArrowLeftRight, Shield, TrendingDown, TrendingUp, Zap } from 'lucide-react';
import type { NFLTeam } from '../../data/nflTeams';
import type { TradeDeadlineChoice } from '../../engine/franchiseMeta';

interface TradeDeadlineModalProps {
  seasonYear: number;
  userTeam: NFLTeam;
  recordLabel: string;
  deadlineWeek?: number;
  onConfirm: (choice: TradeDeadlineChoice) => void;
}

export function TradeDeadlineModal({
  seasonYear,
  userTeam,
  recordLabel,
  deadlineWeek = 8,
  onConfirm,
}: TradeDeadlineModalProps) {
  const [buyerTarget, setBuyerTarget] = useState<'OFF' | 'DEF'>('OFF');
  const [sellerTarget, setSellerTarget] = useState<'OFF' | 'DEF'>('DEF');

  return (
    <div
      data-testid="trade-deadline-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`${deadlineWeek}주차 트레이드 데드라인 이벤트`}
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto"
    >
      <div className="w-full max-w-3xl rounded-2xl bg-[#101827] border-2 border-amber-400/50 shadow-2xl overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 bg-gradient-to-r from-[#1D170B] via-[#131C2E] to-[#101827] border-b border-amber-400/30 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-400/20 border border-amber-400/60 flex items-center justify-center text-amber-300">
              <ArrowLeftRight className="w-5 h-5" />
            </div>
            <div>
              <div className="font-mono-num text-[11px] font-bold text-amber-300 tracking-wider">
                {seasonYear} NFL WEEK {deadlineWeek} → WEEK {deadlineWeek + 1}
              </div>
              <h2 className="font-display text-2xl font-extrabold text-white tracking-wide">
                트레이드 데드라인 (TRADE DEADLINE)
              </h2>
            </div>
          </div>

          <div className="flex items-center gap-2.5 px-3 py-1.5 rounded-lg bg-[#0B111C] border border-white/10">
            <span
              className="px-2 py-0.5 rounded font-display text-sm font-extrabold text-white"
              style={{ backgroundColor: userTeam.primaryColor }}
            >
              {userTeam.abbr}
            </span>
            <div className="text-xs font-mono-num">
              <div className="font-bold text-white">현재 {recordLabel}</div>
              <div className="text-[11px] text-slate-400">
                OFF {userTeam.offenseRating} / DEF {userTeam.defenseRating}
              </div>
            </div>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-4">
          <p className="text-sm text-slate-300 leading-relaxed">
            정규시즌 반환점을 앞둔 {deadlineWeek}주차 트레이드 데드라인입니다. 플레이오프 우승을 노리는
            <strong className="text-amber-300"> 윈나우 올인</strong>과 차기 드래프트를 노리는
            <strong className="text-sky-300"> 리빌딩</strong> 중 프랜차이즈 방향을 결정하세요.
          </p>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
            {/* ① Win-Now Buyer */}
            <div className="rounded-xl bg-[#141E30] border border-amber-400/45 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                  <TrendingUp className="w-4 h-4" />
                  <span>① 윈나우 바이어 (BUYER)</span>
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  다음 오프시즌 <strong className="text-rose-300">1라운드 드래프트 픽을 포기</strong>하는
                  대신, 올 시즌 즉시전력 스타를 영입해 전력을 급상승시킵니다.
                </p>

                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="trade-buyer-off"
                    onClick={() => setBuyerTarget('OFF')}
                    className={`py-1.5 px-2 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      buyerTarget === 'OFF'
                        ? 'bg-amber-400/25 border-amber-400 text-amber-200'
                        : 'bg-[#0E1523] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Zap className="w-3 h-3 inline mr-1" />
                    OFF +3
                  </button>
                  <button
                    type="button"
                    data-testid="trade-buyer-def"
                    onClick={() => setBuyerTarget('DEF')}
                    className={`py-1.5 px-2 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      buyerTarget === 'DEF'
                        ? 'bg-amber-400/25 border-amber-400 text-amber-200'
                        : 'bg-[#0E1523] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    <Shield className="w-3 h-3 inline mr-1" />
                    DEF +3
                  </button>
                </div>
              </div>

              <button
                type="button"
                data-testid="trade-confirm-buyer"
                onClick={() => onConfirm({ type: 'BUYER', target: buyerTarget })}
                className="w-full py-2.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                바이어 선택 ({buyerTarget} +3 / 1R 픽 소진)
              </button>
            </div>

            {/* ② Rebuilding Seller */}
            <div className="rounded-xl bg-[#141E30] border border-sky-400/45 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-300">
                  <TrendingDown className="w-4 h-4" />
                  <span>② 리빌딩 셀러 (SELLER)</span>
                </div>
                <p className="text-xs text-slate-300 mt-2 leading-relaxed">
                  베테랑 주전을 트레이드해 올 시즌 전력이 <strong className="text-rose-300">-2 하락</strong>
                  하지만, 다음 오프시즌 <strong className="text-emerald-300">1라운드 픽을 +1장 추가</strong> 확보합니다!
                </p>

                <div className="mt-3 grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    data-testid="trade-seller-off"
                    onClick={() => setSellerTarget('OFF')}
                    className={`py-1.5 px-2 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      sellerTarget === 'OFF'
                        ? 'bg-sky-400/25 border-sky-400 text-sky-200'
                        : 'bg-[#0E1523] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    OFF -2
                  </button>
                  <button
                    type="button"
                    data-testid="trade-seller-def"
                    onClick={() => setSellerTarget('DEF')}
                    className={`py-1.5 px-2 rounded text-xs font-bold border cursor-pointer transition-colors ${
                      sellerTarget === 'DEF'
                        ? 'bg-sky-400/25 border-sky-400 text-sky-200'
                        : 'bg-[#0E1523] border-white/10 text-slate-400 hover:text-white'
                    }`}
                  >
                    DEF -2
                  </button>
                </div>
              </div>

              <button
                type="button"
                data-testid="trade-confirm-seller"
                onClick={() => onConfirm({ type: 'SELLER', target: sellerTarget })}
                className="w-full py-2.5 rounded-lg bg-sky-500 hover:bg-sky-400 text-slate-950 font-bold text-xs transition-colors cursor-pointer"
              >
                셀러 선택 (1R 픽 총 2장 확보)
              </button>
            </div>

            {/* ③ Pass */}
            <div className="rounded-xl bg-[#141E30] border border-white/15 p-4 flex flex-col justify-between gap-3">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-200">
                  <span>③ 현상 유지 (PASS)</span>
                </div>
                <p className="text-xs text-slate-400 mt-2 leading-relaxed">
                  별도의 트레이드 없이 현재 로스터와 차기 시즌 기본 1라운드 지명권(1장)을 그대로 유지합니다.
                </p>
                <div className="mt-3 rounded bg-[#0E1523] border border-white/[0.06] p-2.5 text-[11px] font-mono-num text-slate-300">
                  <div>OFF {userTeam.offenseRating} (변동 없음)</div>
                  <div>DEF {userTeam.defenseRating} (변동 없음)</div>
                  <div className="text-emerald-300 mt-1">다음 오프시즌 1R 픽: 1장</div>
                </div>
              </div>

              <button
                type="button"
                data-testid="trade-confirm-pass"
                onClick={() => onConfirm({ type: 'PASS' })}
                className="w-full py-2.5 rounded-lg bg-[#223048] hover:bg-[#2C3E5C] text-white font-bold text-xs border border-white/15 transition-colors cursor-pointer"
              >
                현상 유지하고 9주차 진행
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
