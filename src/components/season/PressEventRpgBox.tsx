import { useEffect, useState } from 'react';
import { Flame, Briefcase, Megaphone, CheckCircle2 } from 'lucide-react';
import type {
  PressEventChoice,
  PressRpgEvent,
} from '../../engine/fanOwnerSystem';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface PressEventRpgBoxProps {
  event: PressRpgEvent;
  onSelectChoice: (choice: PressEventChoice) => void;
}

/**
 * 16-bit Retro RPG Maker Press Conference & Owner Dilemma Dialogue Box.
 * Uses the same deep navy double-border RPG visual language without modifying RetroRpgDialogueBox.tsx.
 */
export function PressEventRpgBox({
  event,
  onSelectChoice,
}: PressEventRpgBoxProps) {
  const [reactionChoice, setReactionChoice] = useState<PressEventChoice | null>(
    null
  );

  const activeText = reactionChoice ? reactionChoice.reactionLine : event.dialogue;

  useEffect(() => {
    setReactionChoice(null);
  }, [event.id]);

  const handleChoose = (choice: PressEventChoice) => {
    setReactionChoice(choice);
    onSelectChoice(choice);
  };

  const accentBorder =
    event.speaker === 'OWNER'
      ? 'border-amber-300/90'
      : 'border-cyan-300/90';

  const headerTagColor =
    event.speaker === 'OWNER'
      ? 'text-amber-300'
      : 'text-cyan-300';

  return (
    <section
      data-testid="press-rpg-event-box"
      aria-label="기자회견 및 구단주 여론 이벤트"
      className={`rounded-md bg-[#070E1E] border-4 border-double ${accentBorder} shadow-[0_10px_28px_rgba(0,0,0,0.6)] p-4 sm:p-5 select-none`}
    >
      <div className="flex flex-col sm:flex-row items-start gap-4">
        {/* Left: 16-bit Pixel Portrait + Nameplate */}
        <div className="flex sm:flex-col items-center gap-3 sm:gap-2 shrink-0 sm:w-28">
          <div className="p-1 bg-[#0C1830] border-2 border-white/80 rounded-sm shadow-inner">
            <CoachPixelPortrait role={event.speaker} size={76} />
          </div>
          <div className="sm:text-center">
            <div className="text-xs font-extrabold text-white leading-tight">
              {event.speakerName}
            </div>
            <div className={`text-[10px] font-mono-num font-bold mt-0.5 ${headerTagColor}`}>
              {event.speakerTitle}
            </div>
          </div>
        </div>

        {/* Right: RPG Typewriter Text + 3-Way Press / Owner Choices */}
        <div className="flex-1 min-w-0 w-full">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2.5 border-b border-white/15">
            <div className="flex items-center gap-2 text-xs font-bold text-white">
              {event.speaker === 'OWNER' ? (
                <Briefcase className="w-3.5 h-3.5 text-amber-300 shrink-0" />
              ) : (
                <Megaphone className="w-3.5 h-3.5 text-cyan-300 shrink-0" />
              )}
              <span>{event.headline}</span>
              <span className="text-slate-500" aria-hidden="true">
                ·
              </span>
              <span className="font-mono-num text-[11px] text-slate-300">
                WK {event.week} 여론 이벤트
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px] font-mono-num text-slate-400">
              <span className="inline-flex items-center gap-1 text-orange-300">
                <Flame className="w-3 h-3" />
                민심
              </span>
              <span aria-hidden="true">/</span>
              <span className="inline-flex items-center gap-1 text-amber-300">
                <Briefcase className="w-3 h-3" />
                신뢰도
              </span>
            </div>
          </div>

          <p
            data-testid="press-rpg-dialogue-text"
            className="text-sm sm:text-[15px] leading-relaxed text-slate-100 min-h-[3rem]"
          >
            {activeText}
          </p>

          {!reactionChoice ? (
            <div className="mt-3.5 grid grid-cols-1 md:grid-cols-3 gap-2.5">
              {event.choices.map((choice) => (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`press-choice-${choice.id}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    handleChoose(choice);
                  }}
                  className="text-left rounded-md bg-[#101C36] hover:bg-[#192C52] border-2 border-white/30 hover:border-amber-300 px-3 py-2.5 transition-colors cursor-pointer flex flex-col justify-between gap-1.5"
                >
                  <div className="text-xs font-extrabold text-white leading-snug">
                    {choice.label}
                  </div>
                  <div className="text-[11px] font-mono-num text-amber-200/95">
                    {choice.effectText}
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="mt-3 flex items-center gap-2 text-xs font-bold text-emerald-300">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>응답 완료 · {reactionChoice.effectText}</span>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
