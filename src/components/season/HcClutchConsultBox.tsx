import { MessageSquare, Shield, Zap } from 'lucide-react';
import type { HcClutchConsultPrompt } from '../../engine/coordinatorMode';
import { CoachPixelPortrait } from './CoachPixelPortraits';

interface HcClutchConsultBoxProps {
  prompt: HcClutchConsultPrompt;
  onChoose: (decision: 'AGGRESSIVE' | 'CONSERVATIVE') => void;
}

/**
 * Compact 16-bit RPG Head Coach consultation box shown during live 4th-down or
 * 2-minute clutch snaps when playing as OC or DC.
 */
export function HcClutchConsultBox({
  prompt,
  onChoose,
}: HcClutchConsultBoxProps) {
  return (
    <div
      data-testid="hc-clutch-consult-box"
      className="rounded-lg bg-[#0A1328] border-2 border-amber-300/85 shadow-[0_0_0_2px_#060B18,0_10px_28px_rgba(0,0,0,0.65)] overflow-hidden"
    >
      <div className="px-3.5 py-1.5 bg-[#16274E] border-b border-amber-300/30 flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 font-mono-num text-[11px] font-extrabold text-amber-300 tracking-wide">
          <MessageSquare className="w-3.5 h-3.5" />
          <span>{prompt.badge}</span>
        </div>
        <span className="font-mono-num text-[10px] text-slate-300">
          HEAD COACH HEADSET
        </span>
      </div>

      <div className="p-3.5 flex flex-col sm:flex-row items-start gap-3">
        <div className="p-1 bg-[#060C1A] border-2 border-amber-300/70 rounded shrink-0">
          <CoachPixelPortrait role="COACH" size={56} />
        </div>

        <div className="flex-1 min-w-0 space-y-2.5">
          <p className="text-xs sm:text-sm text-slate-100 leading-relaxed font-medium">
            {prompt.hcMessage}
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            <button
              type="button"
              data-testid="hc-consult-aggressive"
              onClick={() => onChoose('AGGRESSIVE')}
              className="text-left rounded-lg bg-amber-500/15 hover:bg-amber-500/25 border border-amber-400/60 px-3 py-2 transition-colors cursor-pointer"
            >
              <div className="text-xs font-extrabold text-amber-200 flex items-center gap-1.5">
                <Zap className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                <span>{prompt.aggressiveLabel}</span>
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                {prompt.aggressiveHint}
              </div>
            </button>

            <button
              type="button"
              data-testid="hc-consult-conservative"
              onClick={() => onChoose('CONSERVATIVE')}
              className="text-left rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-400/60 px-3 py-2 transition-colors cursor-pointer"
            >
              <div className="text-xs font-extrabold text-sky-200 flex items-center gap-1.5">
                <Shield className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                <span>{prompt.conservativeLabel}</span>
              </div>
              <div className="text-[10px] text-slate-300 mt-0.5">
                {prompt.conservativeHint}
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
