import React, { useEffect, useState } from 'react';
import { Award, CheckCircle2, Sparkles } from 'lucide-react';
import type {
  CoachRole,
  WeeklyCoachingBuff,
  WeeklyRpgBriefing,
  WeeklyRpgChoice,
} from '../../engine/coachChronicle';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface RetroRpgDialogueBoxProps {
  briefing: WeeklyRpgBriefing;
  activeBuff: WeeklyCoachingBuff | null;
  onSelectChoice: (choice: WeeklyRpgChoice) => void;
  onDismissPrologue: () => void;
  onDismissRetirementAdvice: () => void;
  onOpenRetirement: () => void;
}

const ROLE_ACCENT: Record<
  CoachRole,
  { badge: string; border: string; roleTag: string }
> = {
  OC: {
    badge: 'bg-sky-500/25 border-sky-400/70 text-sky-200',
    border: 'border-sky-400/70',
    roleTag: 'OC',
  },
  DC: {
    badge: 'bg-rose-500/25 border-rose-400/70 text-rose-200',
    border: 'border-rose-400/70',
    roleTag: 'DC',
  },
  GM: {
    badge: 'bg-amber-500/25 border-amber-400/70 text-amber-200',
    border: 'border-amber-400/70',
    roleTag: 'GM',
  },
};

/**
 * Classic 16-bit RPG Maker (쯔꾸르) Coaching Staff Dialogue Box.
 * Deep navy background + double white border + pixel-art portrait + typewriter dialogue.
 */
export const RetroRpgDialogueBox: React.FC<RetroRpgDialogueBoxProps> = ({
  briefing,
  activeBuff,
  onSelectChoice,
  onDismissPrologue,
  onDismissRetirementAdvice,
  onOpenRetirement,
}) => {
  const [reactionMessage, setReactionMessage] = useState<string | null>(null);

  const activeText = reactionMessage ?? briefing.dialogue;

  // Reset reaction message whenever briefing ID changes
  useEffect(() => {
    setReactionMessage(null);
  }, [briefing.id]);

  const accent = ROLE_ACCENT[briefing.speaker];

  const handleChoose = (choice: WeeklyRpgChoice) => {
    setReactionMessage(choice.reactionLine);
    onSelectChoice(choice);
  };

  const kindLabel =
    briefing.kind === 'PROLOGUE'
      ? 'PROLOGUE · 신임 감독 취임식'
      : briefing.kind === 'RETIREMENT_COUNSEL'
        ? 'CAREER MILESTONE · 은퇴 권유'
        : briefing.kind === 'DILEMMA'
          ? 'WEEKLY EVENT · 라커룸 긴급 보고'
          : 'WEEKLY BRIEFING · 코칭스태프 작전 회의';

  return (
    <div
      data-testid="rpg-dialogue-box"
      className="relative rounded-lg bg-[#081229] border-4 border-double border-white/90 shadow-[0_0_24px_rgba(15,23,42,0.85),inset_0_0_24px_rgba(30,64,175,0.22)] px-4 py-3.5 sm:px-5 sm:py-4 select-none"
    >
      {/* Top Status Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-3 border-b border-white/15">
        <div className="flex items-center gap-2">
          <span
            className={`px-2 py-0.5 rounded border text-[10px] font-mono font-black tracking-wider ${accent.badge}`}
          >
            {accent.roleTag}
          </span>
          <span className="text-[11px] font-mono font-bold tracking-wider text-sky-200/90 uppercase">
            {kindLabel}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {activeBuff && (
            <span
              data-testid="weekly-buff-badge"
              className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded bg-emerald-500/20 border border-emerald-400/60 text-emerald-200 text-[11px] font-bold"
            >
              <Sparkles className="w-3 h-3" />
              이번 주 버프: {activeBuff.effectSummary}
            </span>
          )}
        </div>
      </div>

      {/* Main RPG Split Layout: Left Pixel Portrait + Right Typewriter Dialogue */}
      <div className="flex flex-col sm:flex-row items-start gap-4">
        {/* Left: Portrait Frame + Nameplate */}
        <div className="flex sm:flex-col items-center gap-3 sm:gap-2 shrink-0 sm:w-28">
          <div
            className={`p-1 rounded bg-[#050B1A] border-2 ${accent.border} shadow-inner`}
          >
            <CoachPixelPortrait role={briefing.speaker} size={76} />
          </div>
          <div className="sm:text-center">
            <div className="text-xs font-black text-white leading-tight tracking-tight">
              {briefing.speakerName}
            </div>
            <div className="text-[10px] text-sky-300/80 font-medium mt-0.5">
              {briefing.speakerTitle}
            </div>
          </div>
        </div>

        {/* Right: Typewriter Dialogue + Action Choices */}
        <div className="flex-1 min-w-0 w-full flex flex-col justify-between">
          <div
            data-testid="rpg-dialogue-text"
            className="min-h-[60px] text-sm sm:text-[15px] leading-relaxed font-medium text-slate-100 tracking-wide"
          >
            <span>&ldquo;{activeText}&rdquo;</span>
            <span className="inline-block ml-1.5 text-amber-300 font-mono text-xs animate-bounce">
              ▼
            </span>
          </div>

          {/* Interactive Choices / Actions */}
          {briefing.kind === 'PROLOGUE' && (
            <div
              className="mt-3 pt-2.5 border-t border-white/15 flex justify-end"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                data-testid="rpg-prologue-accept"
                onClick={onDismissPrologue}
                className="px-4 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs tracking-wide border-2 border-amber-200 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <CheckCircle2 className="w-4 h-4" />
                부임 수락 &amp; 시즌 개막
              </button>
            </div>
          )}

          {briefing.kind === 'RETIREMENT_COUNSEL' && (
            <div
              className="mt-3 pt-2.5 border-t border-white/15 flex flex-wrap justify-end gap-2"
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                onClick={onDismissRetirementAdvice}
                className="px-3.5 py-2 rounded bg-slate-800 hover:bg-slate-700 text-slate-100 font-bold text-xs border border-white/40 transition-colors cursor-pointer"
              >
                ▶ 아직 현역입니다 (1년 더 지휘)
              </button>
              <button
                type="button"
                onClick={onOpenRetirement}
                className="px-3.5 py-2 rounded bg-amber-500 hover:bg-amber-400 text-slate-950 font-black text-xs border-2 border-amber-200 transition-colors cursor-pointer flex items-center gap-1.5"
              >
                <Award className="w-3.5 h-3.5" />
                명예로운 은퇴 선언
              </button>
            </div>
          )}

          {briefing.kind === 'DILEMMA' &&
            briefing.choices &&
            !reactionMessage && (
              <div
                className="mt-3 pt-2.5 border-t border-white/15 grid grid-cols-1 md:grid-cols-2 gap-2"
                onClick={(e) => e.stopPropagation()}
              >
                {briefing.choices.map((choice) => (
                  <button
                    key={choice.id}
                    type="button"
                    data-testid={`rpg-choice-${choice.id}`}
                    onClick={() => handleChoose(choice)}
                    className="text-left px-3 py-2 rounded bg-[#102145] hover:bg-[#193369] border-2 border-white/45 hover:border-amber-300 transition-all cursor-pointer group"
                  >
                    <div className="text-xs font-black text-white group-hover:text-amber-200 flex items-center gap-1.5">
                      <span className="text-amber-300">▶</span>
                      <span>{choice.label}</span>
                    </div>
                    <div className="text-[11px] text-sky-200/80 mt-0.5 pl-4">
                      {choice.effectText}
                    </div>
                  </button>
                ))}
              </div>
            )}
        </div>
      </div>
    </div>
  );
};
