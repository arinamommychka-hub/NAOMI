import { useEffect, useMemo, useRef, useState } from 'react';
import { Download, Pause, Play, Square } from 'lucide-react';
import {
  BeatEngine,
  ChannelId,
  ChannelState,
  DEFAULT_CHANNELS,
  DEFAULT_FX,
  FxSettings,
} from './audio/beatEngine';
import {
  BPM,
  BarPattern,
  SONG_SECTIONS,
  SongSection,
  TOTAL_BARS,
  buildInitialArrangement,
} from './audio/songData';
import { encodeAudioBufferToWav, triggerWavDownload } from './audio/wavExporter';
import { ArrangementTimeline } from './components/ArrangementTimeline';
import { MixerAndFxPanel } from './components/MixerAndFxPanel';
import { PatternSequencer } from './components/PatternSequencer';
import { SpectrumVisualizer } from './components/SpectrumVisualizer';

type WorkspaceView = 'all' | 'arrangement' | 'sequencer' | 'mixer';

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  const tenths = Math.floor((sec % 1) * 10);
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}.${tenths}`;
}

export default function App() {
  const [arrangement, setArrangement] = useState<BarPattern[]>(() => buildInitialArrangement());
  const [channels, setChannels] = useState<ChannelState[]>(() => DEFAULT_CHANNELS);
  const [fx, setFx] = useState<FxSettings>(() => DEFAULT_FX);

  const [view, setView] = useState<WorkspaceView>('all');
  const [isPlaying, setIsPlaying] = useState(false);
  const [abMode, setAbMode] = useState<'beat' | 'reference'>('beat');
  const [currentBar, setCurrentBar] = useState(0);
  const [currentStep32, setCurrentStep32] = useState(0);
  const [currentTimeSec, setCurrentTimeSec] = useState(0);
  const [selectedBar, setSelectedBar] = useState(0);
  const [followPlayhead, setFollowPlayhead] = useState(true);
  const [loopSection, setLoopSection] = useState<SongSection | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [sampleStatus, setSampleStatus] = useState({
    kickReady: false,
    clapReady: false,
    refReady: false,
    vocalsReady: false,
  });

  const engineRef = useRef<BeatEngine | null>(null);

  const engine = useMemo(() => {
    const inst = new BeatEngine(
      arrangement,
      channels,
      fx,
      (bar, step32, timeSec) => {
        setCurrentBar(bar);
        setCurrentStep32(step32);
        setCurrentTimeSec(timeSec);
      },
      (loadState) => setSampleStatus(loadState)
    );
    engineRef.current = inst;
    return inst;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    engine.updateArrangement(arrangement);
  }, [engine, arrangement]);

  useEffect(() => {
    engine.updateChannels(channels);
  }, [engine, channels]);

  useEffect(() => {
    engine.updateFx(fx);
  }, [engine, fx]);

  useEffect(() => {
    if (followPlayhead) {
      setSelectedBar(currentBar);
    }
  }, [followPlayhead, currentBar]);

  useEffect(() => {
    return () => {
      engine.stop();
    };
  }, [engine]);

  const handleTogglePlay = async () => {
    if (isPlaying) {
      engine.pause();
      setIsPlaying(false);
    } else {
      await engine.play();
      setIsPlaying(true);
    }
  };

  const handleStop = () => {
    engine.stop();
    setIsPlaying(false);
  };

  const handleAbChange = async (mode: 'beat' | 'reference') => {
    setAbMode(mode);
    await engine.ensureInit();
    engine.setAbMode(mode);
  };

  const handleSelectBar = (barIndex: number) => {
    setSelectedBar(barIndex);
    engine.seekToBar(barIndex);
  };

  const handleSelectSection = async (section: SongSection) => {
    setSelectedBar(section.startBar);
    if (loopSection) {
      setLoopSection(section);
      engine.setLoopRange({ startBar: section.startBar, endBar: section.endBar });
    }
    engine.seekToBar(section.startBar);
    if (!isPlaying) {
      await engine.play(section.startBar);
      setIsPlaying(true);
    }
  };

  const handleToggleLoopSection = (section: SongSection | null) => {
    setLoopSection(section);
    engine.setLoopRange(section ? { startBar: section.startBar, endBar: section.endBar } : null);
  };

  const handleToggleStep16 = (
    barIndex: number,
    track: 'kickSteps' | 'clapSteps' | 'rimSteps',
    step16: number
  ) => {
    setArrangement((prev) =>
      prev.map((bar, idx) => {
        if (idx !== barIndex) return bar;
        const exists = bar[track].includes(step16);
        const nextSteps = exists
          ? bar[track].filter((s) => s !== step16)
          : [...bar[track], step16].sort((a, b) => a - b);
        return { ...bar, [track]: nextSteps, drumsMuted: false };
      })
    );
  };

  const handleToggleHat32 = (barIndex: number, step32: number) => {
    setArrangement((prev) =>
      prev.map((bar, idx) => {
        if (idx !== barIndex) return bar;
        const exists = bar.hiHats.some((h) => h.step32 === step32);
        const nextHats = exists
          ? bar.hiHats.filter((h) => h.step32 !== step32)
          : [...bar.hiHats, { step32, velocity: 0.85, pitchOffset: 0 }].sort((a, b) => a.step32 - b.step32);
        return { ...bar, hiHats: nextHats };
      })
    );
  };

  const handleUpdateChannel = (id: ChannelId, patch: Partial<ChannelState>) => {
    setChannels((prev) => prev.map((ch) => (ch.id === id ? { ...ch, ...patch } : ch)));
  };

  const handleUpdateFx = (patch: Partial<FxSettings>) => {
    setFx((prev) => ({ ...prev, ...patch }));
  };

  const handleResetBalance = () => {
    setChannels(DEFAULT_CHANNELS);
    setFx(DEFAULT_FX);
  };

  const handleExportWav = async () => {
    if (isExporting) return;
    setIsExporting(true);
    try {
      const start = loopSection ? loopSection.startBar : 0;
      const end = loopSection ? loopSection.endBar : TOTAL_BARS;
      const buffer = await engine.renderOfflineWav(start, end);
      const blob = encodeAudioBufferToWav(buffer);
      const suffix = loopSection ? `_${loopSection.id}` : '_75bars';
      triggerWavDownload(blob, `Pepel_Studio_Mix_156BPM_Cm${suffix}.wav`);
    } finally {
      setIsExporting(false);
    }
  };

  const activeSection =
    SONG_SECTIONS.find((s) => currentBar >= s.startBar && currentBar < s.endBar) ?? SONG_SECTIONS[0];
  const inspectedBar = arrangement[selectedBar] ?? arrangement[0];
  const beatInBar = Math.floor(currentStep32 / 8) + 1;

  return (
    <div className="min-h-screen bg-[#0B0D11] text-[#E6E8EC] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="border-b border-white/8 bg-[#0F1218]/95 backdrop-blur sticky top-0 z-30">
        <div className="max-w-[1400px] mx-auto px-6 py-3.5 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="text-base font-display font-bold tracking-tight text-slate-100 whitespace-nowrap shrink-0"
          >
            Pepel Beat Studio
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium">
            {(
              [
                ['all', 'Рабочая станция'],
                ['arrangement', 'Аранжировка'],
                ['sequencer', 'Секвенсор'],
                ['mixer', 'Микшер и FX'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                className={`whitespace-nowrap shrink-0 transition-colors pb-0.5 border-b ${
                  view === id
                    ? 'text-amber-400 border-amber-400'
                    : 'text-slate-400 border-transparent hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportWav}
              disabled={isExporting}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-md bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-60 transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              {isExporting
                ? 'Рендер WAV...'
                : loopSection
                ? `Скачать WAV (${loopSection.label})`
                : 'Скачать трек WAV'}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-[1400px] w-full mx-auto px-6 py-6 space-y-5 flex-1">
        {/* Hero Transport & A/B Comparison Deck */}
        <section className="bg-[#13161D] border border-white/8 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="space-y-1">
              <h1 className="text-xl font-display font-semibold text-slate-100">
                Сведённый трек · NNF V2 Kick 6, Clap 10 и Студийный Вокал
              </h1>
              <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono-tabular">
                <span>{BPM} BPM</span>
                <span aria-hidden="true">·</span>
                <span>C minor</span>
                <span aria-hidden="true">·</span>
                <span>75 тактов</span>
                <span aria-hidden="true">·</span>
                <span>19 слоговых глюков в ритме</span>
                <span aria-hidden="true">·</span>
                <span>Уровень -12 LUFS</span>
                {sampleStatus.kickReady && sampleStatus.clapReady && sampleStatus.vocalsReady && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="text-emerald-400">Kick 6, Clap 10 и Вокал синхронизированы</span>
                  </>
                )}
              </div>
            </div>

            {/* A / B Compare Switcher */}
            <div className="flex items-center gap-1 p-1 bg-[#0B0D11] border border-white/10 rounded-lg">
              <button
                type="button"
                onClick={() => handleAbChange('beat')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  abMode === 'beat'
                    ? 'bg-amber-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                A · Наш микс (Бит + Вокал)
              </button>
              <button
                type="button"
                onClick={() => handleAbChange('reference')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                  abMode === 'reference'
                    ? 'bg-sky-500 text-slate-950 font-semibold'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                B · Оригинал (сравнить)
              </button>
            </div>
          </div>

          {/* Transport Controls + Readout + Spectrum */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center">
            <div className="lg:col-span-5 flex items-center gap-3">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-md bg-amber-500 text-slate-950 font-semibold text-sm hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0"
              >
                {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current" />}
                {isPlaying ? 'Пауза' : 'Играть трек'}
              </button>

              <button
                type="button"
                onClick={handleStop}
                className="inline-flex items-center justify-center p-3 rounded-md bg-[#181C25] border border-white/10 text-slate-200 hover:border-white/25 transition-colors shrink-0"
                aria-label="Стоп"
              >
                <Square className="w-4 h-4 fill-current" />
              </button>

              <div className="bg-[#0D1016] border border-white/8 rounded-md px-4 py-2 flex items-center gap-4 font-mono-tabular">
                <div>
                  <div className="text-[10px] text-slate-500">ТАКТ</div>
                  <div className="text-base font-semibold text-slate-100">
                    {String(currentBar + 1).padStart(2, '0')}
                    <span className="text-slate-500">/{TOTAL_BARS}</span>
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">ДОЛЯ</div>
                  <div className="text-base font-semibold text-amber-400">
                    {beatInBar}.{(currentStep32 % 8) + 1}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] text-slate-500">ВРЕМЯ</div>
                  <div className="text-base font-semibold text-slate-200">{formatTime(currentTimeSec)}</div>
                </div>
                <div className="hidden sm:block">
                  <div className="text-[10px] text-slate-500">СЕКЦИЯ</div>
                  <div className="text-xs font-medium text-slate-300 mt-1 whitespace-nowrap">
                    {activeSection.label}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7">
              <SpectrumVisualizer
                analyser={engine.getAnalyser()}
                isPlaying={isPlaying}
                abMode={abMode}
              />
            </div>
          </div>
        </section>

        {(view === 'all' || view === 'arrangement') && (
          <ArrangementTimeline
            arrangement={arrangement}
            currentBar={currentBar}
            selectedBar={selectedBar}
            loopSection={loopSection}
            onSelectBar={handleSelectBar}
            onSelectSection={handleSelectSection}
            onToggleLoopSection={handleToggleLoopSection}
          />
        )}

        {(view === 'all' || view === 'sequencer') && (
          <PatternSequencer
            barIndex={selectedBar}
            bar={inspectedBar}
            currentStep32={currentStep32}
            isPlayingThisBar={isPlaying && currentBar === selectedBar}
            followPlayhead={followPlayhead}
            onToggleFollow={() => setFollowPlayhead((v) => !v)}
            onToggleStep16={handleToggleStep16}
            onToggleHat32={handleToggleHat32}
          />
        )}

        {(view === 'all' || view === 'mixer') && (
          <MixerAndFxPanel
            channels={channels}
            fx={fx}
            onUpdateChannel={handleUpdateChannel}
            onUpdateFx={handleUpdateFx}
            onResetAll={handleResetBalance}
          />
        )}
      </main>
    </div>
  );
}
