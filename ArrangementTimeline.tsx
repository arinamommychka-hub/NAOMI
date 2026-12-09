import { Repeat } from 'lucide-react';
import { BarPattern, SONG_SECTIONS, SongSection, TOTAL_BARS, VOCAL_GLITCH_EVENTS } from '../audio/songData';

interface ArrangementTimelineProps {
  arrangement: BarPattern[];
  currentBar: number;
  selectedBar: number;
  loopSection: SongSection | null;
  onSelectBar: (barIndex: number) => void;
  onSelectSection: (section: SongSection) => void;
  onToggleLoopSection: (section: SongSection | null) => void;
}

export function ArrangementTimeline({
  arrangement,
  currentBar,
  selectedBar,
  loopSection,
  onSelectBar,
  onSelectSection,
  onToggleLoopSection,
}: ArrangementTimelineProps) {
  const activeSection =
    SONG_SECTIONS.find((s) => currentBar >= s.startBar && currentBar < s.endBar) ?? SONG_SECTIONS[0];

  return (
    <section className="bg-[#13161D] border border-white/8 rounded-lg p-4 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-100">Аранжировка (75 тактов · 156 BPM)</h2>
          <p className="text-xs text-slate-400 mt-0.5">
            {activeSection.label} — {activeSection.description}
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => onToggleLoopSection(loopSection ? null : activeSection)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md border transition-colors whitespace-nowrap shrink-0 ${
              loopSection
                ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                : 'bg-[#181C25] border-white/10 text-slate-300 hover:border-white/20'
            }`}
          >
            <Repeat className="w-3.5 h-3.5" />
            {loopSection ? `Цикл: ${loopSection.label}` : 'Зациклить секцию'}
          </button>
        </div>
      </div>

      {/* Section quick-jump strip */}
      <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-1.5">
        {SONG_SECTIONS.map((sec) => {
          const isCurrent = currentBar >= sec.startBar && currentBar < sec.endBar;
          const isLooped = loopSection?.id === sec.id;
          return (
            <button
              key={sec.id}
              type="button"
              onClick={() => onSelectSection(sec)}
              className={`text-left px-2.5 py-2 rounded-md border transition-colors ${
                isCurrent
                  ? 'bg-[#1D222E] border-amber-500/70 text-slate-100'
                  : 'bg-[#0F1218] border-white/8 text-slate-400 hover:text-slate-200 hover:border-white/15'
              }`}
            >
              <div className="flex items-center justify-between gap-1">
                <span className="text-xs font-medium truncate">{sec.label}</span>
                {isLooped && <Repeat className="w-3 h-3 text-amber-400 shrink-0" />}
              </div>
              <div className="text-[11px] font-mono-tabular text-slate-500 mt-0.5">
                {sec.startBar + 1}–{sec.endBar}
              </div>
            </button>
          );
        })}
      </div>

      {/* 75-bar grid with filter curve and energy height */}
      <div className="relative bg-[#0B0D11] border border-white/8 rounded-md p-2.5">
        <div className="grid grid-cols-[repeat(75,minmax(0,1fr))] gap-[2px] h-14 items-end">
          {arrangement.slice(0, TOTAL_BARS).map((bar, idx) => {
            const sec = SONG_SECTIONS.find((s) => idx >= s.startBar && idx < s.endBar);
            const glitch = VOCAL_GLITCH_EVENTS.find((g) => g.barIndex === idx);
            const isPlayhead = idx === currentBar;
            const isSelected = idx === selectedBar;
            const hasReese = bar.bass808.some((n) => n.reese);
            const hasBass = bar.bass808.length > 0;
            const filterNorm = Math.max(0.15, Math.min(1, Math.log10(bar.filterCutoffHz / 300) / Math.log10(18000 / 300)));
            const heightPct = bar.drumsMuted
              ? Math.round(25 + filterNorm * 25)
              : hasReese
              ? 96
              : hasBass
              ? 76
              : 54;

            return (
              <button
                key={idx}
                type="button"
                title={`Такт ${idx + 1} (${sec?.label ?? ''}) · Срез ${bar.filterCutoffHz} Гц${glitch ? ` · Глюк #${glitch.id}: ${glitch.label}` : ''}`}
                onClick={() => onSelectBar(idx)}
                style={{
                  height: `${heightPct}%`,
                  backgroundColor: isPlayhead
                    ? '#F59E0B'
                    : isSelected
                    ? '#E2E8F0'
                    : bar.drumsMuted
                    ? 'rgba(139, 92, 246, 0.35)'
                    : hasReese
                    ? 'rgba(245, 158, 11, 0.55)'
                    : 'rgba(56, 189, 248, 0.42)',
                }}
                className="relative w-full rounded-[1px] transition-opacity hover:opacity-100 opacity-85 focus-visible:outline focus-visible:outline-amber-400"
              >
                {glitch && (
                  <span
                    aria-hidden="true"
                    className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-sky-300"
                  />
                )}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between text-[11px] font-mono-tabular text-slate-500 mt-2">
          <span>Такт 1 (0:00)</span>
          <span>Брейк 25</span>
          <span>Бридж LP 49–57</span>
          <span>Аутро 65–75 (1:55)</span>
        </div>
      </div>
    </section>
  );
}
