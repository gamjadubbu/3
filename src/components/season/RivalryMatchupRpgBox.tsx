import { Flame, GraduationCap, Landmark } from 'lucide-react';
import type { MatchupNarrative } from '../../engine/rivalryAndChronicle';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface RivalryMatchupRpgBoxProps {
  narrative: MatchupNarrative;
}

export function RivalryMatchupRpgBox({ narrative }: RivalryMatchupRpgBoxProps) {
  const borderTone =
    narrative.kind === 'NEMESIS'
      ? 'border-rose-400/85 bg-[#1B0A10]'
      : narrative.kind === 'COACHING_TREE'
        ? 'border-sky-400/85 bg-[#0A1626]'
        : 'border-amber-400/85 bg-[#191309]';

  const titleColor =
    narrative.kind === 'NEMESIS'
      ? 'text-rose-300'
      : narrative.kind === 'COACHING_TREE'
        ? 'text-sky-300'
        : 'text-amber-300';

  const Icon =
    narrative.kind === 'NEMESIS'
      ? Flame
      : narrative.kind === 'COACHING_TREE'
        ? GraduationCap
        : Landmark;

  return (
    <section
      aria-label="숙적 및 제자 코치 매치업 서사"
      data-testid="rivalry-matchup-rpg-box"
      data-narrative-kind={narrative.kind}
      className={`rounded-md border-4 border-double p-3.5 sm:p-4 shadow-[0_6px_22px_rgba(0,0,0,0.5)] ${borderTone}`}
    >
      <div className="flex flex-col sm:flex-row items-start gap-4">
        <div className="flex sm:flex-col items-center gap-3 sm:gap-1.5 shrink-0 sm:w-28">
          <div className="p-1 bg-[#0C1524] border-2 border-white/80 rounded-sm">
            <CoachPixelPortrait role={narrative.speakerRole} size={68} />
          </div>
          <div className="sm:text-center">
            <div className="text-xs font-extrabold text-white leading-tight">
              {narrative.speakerName}
            </div>
            <div className={`text-[10px] font-mono-num font-bold mt-0.5 ${titleColor}`}>
              {narrative.speakerTitle}
            </div>
          </div>
        </div>

        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-1.5 border-b border-white/15">
            <div className={`flex items-center gap-1.5 text-xs font-extrabold ${titleColor}`}>
              <Icon className="w-4 h-4 shrink-0" />
              <span>{narrative.headline}</span>
            </div>
            <span className="text-[11px] font-mono-num font-bold text-emerald-300">
              승리 보상: 팬 민심 · 구단주 신뢰도 {narrative.rewardMultiplier}배!
            </span>
          </div>

          <p className="text-sm leading-relaxed text-slate-100">
            {narrative.dialogue}
          </p>
        </div>
      </div>
    </section>
  );
}
