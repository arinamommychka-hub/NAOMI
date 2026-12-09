import { ChannelId, ChannelState, FxSettings } from '../audio/beatEngine';

interface MixerAndFxPanelProps {
  channels: ChannelState[];
  fx: FxSettings;
  onUpdateChannel: (id: ChannelId, patch: Partial<ChannelState>) => void;
  onUpdateFx: (patch: Partial<FxSettings>) => void;
  onResetAll: () => void;
}

export function MixerAndFxPanel({
  channels,
  fx,
  onUpdateChannel,
  onUpdateFx,
  onResetAll,
}: MixerAndFxPanelProps) {
  return (
    <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
      {/* 9-Channel Studio Mixer */}
      <section className="xl:col-span-7 bg-[#13161D] border border-white/8 rounded-lg p-4 space-y-3">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Микшер трека (Бит + Вокал)</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              NNF V2 Kick 6, Clap 10, 808/Reese, синтез и студийный канал вокала (HPF, EQ, De-Ess, Comp)
            </p>
          </div>
          <button
            type="button"
            onClick={onResetAll}
            className="px-2.5 py-1 text-xs font-medium text-slate-300 bg-[#181C25] border border-white/10 rounded hover:border-white/20 transition-colors whitespace-nowrap shrink-0"
          >
            Сброс баланса
          </button>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {channels.map((ch) => {
            const db = ch.gain <= 0.01 ? '-∞' : `${(20 * Math.log10(ch.gain)).toFixed(1)}`;
            return (
              <div
                key={ch.id}
                className="bg-[#0D1016] border border-white/8 rounded-md p-3 flex flex-col justify-between gap-3"
              >
                <div className="flex items-start justify-between gap-1">
                  <span className="text-xs font-medium text-slate-200 leading-tight">{ch.label}</span>
                  <span className="text-[11px] font-mono-tabular text-slate-400 shrink-0">{db} dB</span>
                </div>

                <div className="space-y-2">
                  <input
                    type="range"
                    min={0}
                    max={1.3}
                    step={0.01}
                    value={ch.gain}
                    onChange={(e) => onUpdateChannel(ch.id, { gain: parseFloat(e.target.value) })}
                    className="studio-slider w-full"
                    aria-label={`${ch.label} volume`}
                  />

                  <div className="flex items-center justify-between gap-1">
                    <span className="text-[10px] font-mono-tabular text-slate-500">
                      PAN {ch.pan === 0 ? 'C' : ch.pan < 0 ? `L${Math.round(Math.abs(ch.pan) * 100)}` : `R${Math.round(ch.pan * 100)}`}
                    </span>
                    <input
                      type="range"
                      min={-1}
                      max={1}
                      step={0.02}
                      value={ch.pan}
                      onChange={(e) => onUpdateChannel(ch.id, { pan: parseFloat(e.target.value) })}
                      className="studio-slider w-16"
                      aria-label={`${ch.label} pan`}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-1.5">
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { muted: !ch.muted })}
                    className={`py-1 text-[11px] font-semibold rounded border transition-colors ${
                      ch.muted
                        ? 'bg-rose-500/20 border-rose-500/60 text-rose-300'
                        : 'bg-[#181C25] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    M
                  </button>
                  <button
                    type="button"
                    onClick={() => onUpdateChannel(ch.id, { solo: !ch.solo })}
                    className={`py-1 text-[11px] font-semibold rounded border transition-colors ${
                      ch.solo
                        ? 'bg-amber-500/25 border-amber-500/70 text-amber-300'
                        : 'bg-[#181C25] border-white/10 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    S
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Studio FX & Vocal Rack */}
      <section className="xl:col-span-5 bg-[#13161D] border border-white/8 rounded-lg p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">Студийные эффекты</h2>
            <p className="text-xs text-slate-400 mt-0.5">
              Обработка вокала, 19 ритмических глюков и Zero-Noise FX
            </p>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => onUpdateFx({ vocalGlitchesEnabled: !fx.vocalGlitchesEnabled })}
              className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                fx.vocalGlitchesEnabled
                  ? 'bg-sky-500/15 border-sky-500/50 text-sky-300'
                  : 'bg-[#181C25] border-white/10 text-slate-400'
              }`}
            >
              {fx.vocalGlitchesEnabled ? 'Глюки голоса (19) ВКЛ' : 'Глюки голоса ВЫКЛ'}
            </button>
            <button
              type="button"
              onClick={() => onUpdateFx({ autoFilterEnabled: !fx.autoFilterEnabled })}
              className={`px-2.5 py-1 text-xs font-medium rounded border transition-colors whitespace-nowrap shrink-0 ${
                fx.autoFilterEnabled
                  ? 'bg-amber-500/15 border-amber-500/50 text-amber-300'
                  : 'bg-[#181C25] border-white/10 text-slate-400'
              }`}
            >
              {fx.autoFilterEnabled ? 'Авто-фильтр ВКЛ' : 'Ручной фильтр'}
            </button>
          </div>
        </div>

        <div className="space-y-2.5 bg-[#0D1016] border border-white/8 rounded-md p-3.5">
          <FxSlider
            label="Пространство вокала (Plate + Delay)"
            valueLabel={`${Math.round(fx.vocalSpaceMix * 100)}%`}
            min={0}
            max={0.65}
            step={0.01}
            value={fx.vocalSpaceMix}
            onChange={(v) => onUpdateFx({ vocalSpaceMix: v })}
          />
          <FxSlider
            label="Сайдчейн от Kick 6"
            valueLabel={`${Math.round(fx.sidechainDepth * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={fx.sidechainDepth}
            onChange={(v) => onUpdateFx({ sidechainDepth: v })}
          />
          <FxSlider
            label="Тёплая сатурация 808"
            valueLabel={`${Math.round(fx.drive808 * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={fx.drive808}
            onChange={(v) => onUpdateFx({ drive808: v })}
          />
          <FxSlider
            label="Hall-реверберация (FDN)"
            valueLabel={`${Math.round(fx.reverbMix * 100)}%`}
            min={0}
            max={0.75}
            step={0.01}
            value={fx.reverbMix}
            onChange={(v) => onUpdateFx({ reverbMix: v })}
          />
          <FxSlider
            label="Пинг-понг дилей (3/16)"
            valueLabel={`${Math.round(fx.delayMix * 100)}%`}
            min={0}
            max={0.65}
            step={0.01}
            value={fx.delayMix}
            onChange={(v) => onUpdateFx({ delayMix: v })}
          />
          <FxSlider
            label="Ширина хоруса падов"
            valueLabel={`${Math.round(fx.chorusWidth * 100)}%`}
            min={0}
            max={1.2}
            step={0.02}
            value={fx.chorusWidth}
            onChange={(v) => onUpdateFx({ chorusWidth: v })}
          />
          <FxSlider
            label="Мягкий потолок лимитера"
            valueLabel={`${Math.round(fx.masterClipper * 100)}%`}
            min={0}
            max={1}
            step={0.01}
            value={fx.masterClipper}
            onChange={(v) => onUpdateFx({ masterClipper: v })}
          />
          <FxSlider
            label={fx.autoFilterEnabled ? 'LP-срез (авто по тактам)' : 'Ручной LP-срез'}
            valueLabel={`${fx.manualFilterHz} Гц`}
            min={300}
            max={18000}
            step={50}
            value={fx.manualFilterHz}
            disabled={fx.autoFilterEnabled}
            onChange={(v) => onUpdateFx({ manualFilterHz: v })}
          />
        </div>
      </section>
    </div>
  );
}

interface FxSliderProps {
  label: string;
  valueLabel: string;
  min: number;
  max: number;
  step: number;
  value: number;
  disabled?: boolean;
  onChange: (value: number) => void;
}

function FxSlider({ label, valueLabel, min, max, step, value, disabled, onChange }: FxSliderProps) {
  return (
    <div className={`space-y-1 ${disabled ? 'opacity-45' : ''}`}>
      <div className="flex items-center justify-between text-xs">
        <span className="text-slate-300">{label}</span>
        <span className="font-mono-tabular text-amber-300">{valueLabel}</span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        disabled={disabled}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="studio-slider w-full"
      />
    </div>
  );
}
