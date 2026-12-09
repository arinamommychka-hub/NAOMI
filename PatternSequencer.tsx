import { Lock, Unlock } from 'lucide-react';
import { BarPattern, midiToName } from '../audio/songData';

interface PatternSequencerProps {
  barIndex: number;
  bar: BarPattern;
  currentStep32: number;
  isPlayingThisBar: boolean;
  followPlayhead: boolean;
  onToggleFollow: () => void;
  onToggleStep16: (barIndex: number, track: 'kickSteps' | 'clapSteps' | 'rimSteps', step16: number) => void;
  onToggleHat32: (barIndex: number, step32: number) => void;
}

export function PatternSequencer({
  barIndex,
  bar,
  currentStep32,
  isPlayingThisBar,
  followPlayhead,
  onToggleFollow,
  onToggleStep16,
  onToggleHat32,
}: PatternSequencerProps) {
  const currentStep16 = Math.floor(currentStep32 / 2);

  return (
    <section className="bg-[#13161D] border border-white/8 rounded-lg p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">
            Паттерн такта {barIndex + 1}
          </h2>
          <p className="text-xs text-slate-400 mt-0.5 font-mono-tabular">
            Фильтр: {bar.filterCutoffHz} Гц{bar.filterTargetHz ? ` → ${bar.filterTargetHz} Гц` : ''} ·{' '}
            {bar.drumsMuted ? 'Ударные приглушены (Брейк/Фильтр)' : 'Полный грув'}
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleFollow}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
            followPlayhead
              ? 'bg-amber-500/15 border-amber-500/40 text-amber-300'
              : 'bg-[#181C25] border-white/10 text-slate-300 hover:border-white/20'
          }`}
        >
          {followPlayhead ? <Unlock className="w-3.5 h-3.5" /> : <Lock className="w-3.5 h-3.5" />}
          {followPlayhead ? 'Следовать за курсором' : `Закреплен такт ${barIndex + 1}`}
        </button>
      </div>

      {/* 16-step rows: Kick 6, Clap 10, Rimshot, 808 Bass, FM Bell */}
      <div className="space-y-2 overflow-x-auto pb-1">
        {/* Step ruler */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-[11px] font-mono-tabular text-slate-500">Шаг (1/16)</span>
          {Array.from({ length: 16 }, (_, s) => (
            <div
              key={s}
              className={`text-center text-[11px] font-mono-tabular ${
                isPlayingThisBar && currentStep16 === s
                  ? 'text-amber-400 font-semibold'
                  : s % 4 === 0
                  ? 'text-slate-300'
                  : 'text-slate-600'
              }`}
            >
              {s + 1}
            </div>
          ))}
        </div>

        {/* Kick 6 */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-xs font-medium text-slate-200 truncate">NNF V2 Kick 6</span>
          {Array.from({ length: 16 }, (_, s) => {
            const active = bar.kickSteps.includes(s);
            const isNow = isPlayingThisBar && currentStep16 === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onToggleStep16(barIndex, 'kickSteps', s)}
                className={`h-8 rounded border transition-colors ${
                  active
                    ? isNow
                      ? 'bg-amber-400 border-amber-200'
                      : 'bg-amber-500/80 border-amber-400/50 hover:bg-amber-500'
                    : isNow
                    ? 'bg-white/10 border-white/25'
                    : s % 4 === 0
                    ? 'bg-[#181C25] border-white/10 hover:border-white/25'
                    : 'bg-[#0F1218] border-white/6 hover:border-white/20'
                }`}
                aria-label={`Kick step ${s + 1}`}
              />
            );
          })}
        </div>

        {/* Clap 10 */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-xs font-medium text-slate-200 truncate">NNF V2 Clap 10</span>
          {Array.from({ length: 16 }, (_, s) => {
            const active = bar.clapSteps.includes(s);
            const isNow = isPlayingThisBar && currentStep16 === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onToggleStep16(barIndex, 'clapSteps', s)}
                className={`h-8 rounded border transition-colors ${
                  active
                    ? isNow
                      ? 'bg-sky-300 border-sky-100'
                      : 'bg-sky-500/80 border-sky-400/50 hover:bg-sky-500'
                    : isNow
                    ? 'bg-white/10 border-white/25'
                    : s % 4 === 0
                    ? 'bg-[#181C25] border-white/10 hover:border-white/25'
                    : 'bg-[#0F1218] border-white/6 hover:border-white/20'
                }`}
                aria-label={`Clap step ${s + 1}`}
              />
            );
          })}
        </div>

        {/* Rimshot / Perc */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-xs font-medium text-slate-300 truncate">Римшот / Перк</span>
          {Array.from({ length: 16 }, (_, s) => {
            const active = bar.rimSteps.includes(s);
            const isNow = isPlayingThisBar && currentStep16 === s;
            return (
              <button
                key={s}
                type="button"
                onClick={() => onToggleStep16(barIndex, 'rimSteps', s)}
                className={`h-7 rounded border transition-colors ${
                  active
                    ? isNow
                      ? 'bg-emerald-300 border-emerald-100'
                      : 'bg-emerald-500/75 border-emerald-400/50 hover:bg-emerald-500'
                    : isNow
                    ? 'bg-white/10 border-white/25'
                    : s % 4 === 0
                    ? 'bg-[#181C25] border-white/10 hover:border-white/25'
                    : 'bg-[#0F1218] border-white/6 hover:border-white/20'
                }`}
                aria-label={`Rimshot step ${s + 1}`}
              />
            );
          })}
        </div>

        {/* 808 Bass Pitch Row (readout) */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-xs font-medium text-slate-300 truncate">808 / Reese Бас</span>
          {Array.from({ length: 16 }, (_, s) => {
            const note = bar.bass808.find((n) => n.step === s);
            const isNow = isPlayingThisBar && currentStep16 === s;
            return (
              <div
                key={s}
                className={`h-8 rounded border flex items-center justify-center text-[10px] font-mono-tabular ${
                  note
                    ? note.reese
                      ? 'bg-rose-500/35 border-rose-400/60 text-rose-200 font-semibold'
                      : 'bg-violet-500/35 border-violet-400/60 text-violet-200 font-semibold'
                    : isNow
                    ? 'bg-white/10 border-white/25 text-slate-400'
                    : 'bg-[#0F1218] border-white/6 text-slate-600'
                }`}
                title={note ? `${midiToName(note.midi)}${note.slideToMidi ? ` → ${midiToName(note.slideToMidi)}` : ''}` : undefined}
              >
                {note ? midiToName(note.midi) : '·'}
              </div>
            );
          })}
        </div>

        {/* FM Bell Melody Row */}
        <div className="grid grid-cols-[140px_repeat(16,minmax(28px,1fr))] gap-1 items-center min-w-[640px]">
          <span className="text-xs font-medium text-slate-300 truncate">FM Колокол</span>
          {Array.from({ length: 16 }, (_, s) => {
            const note = bar.melody.find((m) => m.step === s);
            const isNow = isPlayingThisBar && currentStep16 === s;
            return (
              <div
                key={s}
                className={`h-7 rounded border flex items-center justify-center text-[10px] font-mono-tabular ${
                  note
                    ? 'bg-cyan-500/25 border-cyan-400/45 text-cyan-200'
                    : isNow
                    ? 'bg-white/10 border-white/25 text-slate-400'
                    : 'bg-[#0F1218] border-white/6 text-slate-600'
                }`}
              >
                {note ? midiToName(note.midi) : '·'}
              </div>
            );
          })}
        </div>

        {/* 32-step Hi-Hat Row */}
        <div className="grid grid-cols-[140px_repeat(32,minmax(13px,1fr))] gap-[2px] items-center min-w-[640px] pt-1">
          <span className="text-xs font-medium text-slate-300 truncate">Хэты 1/32 (роллы)</span>
          {Array.from({ length: 32 }, (_, s32) => {
            const hat = bar.hiHats.find((h) => h.step32 === s32);
            const isNow = isPlayingThisBar && currentStep32 === s32;
            const hasPitchDrop = Boolean(hat?.pitchOffset);
            return (
              <button
                key={s32}
                type="button"
                onClick={() => onToggleHat32(barIndex, s32)}
                title={hat ? `Шаг ${s32 + 1}/32${hat.pitchOffset ? ` (${hat.pitchOffset} ст)` : ''}` : `Добавить хэт ${s32 + 1}/32`}
                className={`h-7 rounded-[2px] border transition-colors ${
                  hat
                    ? isNow
                      ? 'bg-white border-white'
                      : hasPitchDrop
                      ? 'bg-amber-400/80 border-amber-300/60'
                      : 'bg-slate-300/75 border-slate-200/40 hover:bg-slate-200'
                    : isNow
                    ? 'bg-white/15 border-white/30'
                    : s32 % 8 === 0
                    ? 'bg-[#181C25] border-white/10'
                    : 'bg-[#0F1218] border-white/6'
                }`}
                aria-label={`Hi-hat 1/32 step ${s32 + 1}`}
              />
            );
          })}
        </div>
      </div>
    </section>
  );
}
