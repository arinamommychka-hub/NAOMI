import { useEffect, useRef } from 'react';

interface SpectrumVisualizerProps {
  analyser?: AnalyserNode;
  isPlaying: boolean;
  abMode: 'beat' | 'reference';
}

export function SpectrumVisualizer({ analyser, isPlaying, abMode }: SpectrumVisualizerProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    const freqData = analyser ? new Uint8Array(analyser.frequencyBinCount) : new Uint8Array(256);
    const waveData = analyser ? new Uint8Array(analyser.fftSize) : new Uint8Array(512);

    const render = () => {
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.clearRect(0, 0, w, h);

      // Subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 1;
      for (let i = 1; i < 4; i++) {
        const y = (h / 4) * i;
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }

      if (analyser && isPlaying && abMode === 'beat') {
        analyser.getByteFrequencyData(freqData);
        analyser.getByteTimeDomainData(waveData);
      } else {
        freqData.fill(0);
        waveData.fill(128);
      }

      // Logarithmic spectrum bars (48 bands)
      const bars = 56;
      const barGap = 2;
      const barW = Math.max(2, (w - barGap * (bars - 1)) / bars);

      for (let i = 0; i < bars; i++) {
        const norm = i / (bars - 1);
        const minBin = 1;
        const maxBin = Math.min(freqData.length - 1, 520);
        const bin = Math.floor(minBin * Math.pow(maxBin / minBin, norm));
        const val = freqData[bin] / 255;
        const barH = Math.max(2, val * (h - 10));

        const x = i * (barW + barGap);
        const y = h - barH;

        ctx.fillStyle =
          val > 0.78
            ? '#F59E0B'
            : val > 0.45
            ? 'rgba(245, 158, 11, 0.75)'
            : 'rgba(148, 163, 184, 0.32)';
        ctx.fillRect(x, y, barW, barH);
      }

      // Overlay waveform trace
      ctx.beginPath();
      ctx.strokeStyle = isPlaying && abMode === 'beat' ? 'rgba(251, 191, 36, 0.65)' : 'rgba(148, 163, 184, 0.25)';
      ctx.lineWidth = 1.5;
      const step = Math.max(1, Math.floor(waveData.length / w));
      for (let x = 0; x < w; x++) {
        const idx = Math.min(waveData.length - 1, x * step);
        const v = waveData[idx] / 128.0;
        const y = (v * h) / 2;
        if (x === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.restore();
      rafId = requestAnimationFrame(render);
    };

    rafId = requestAnimationFrame(render);
    return () => cancelAnimationFrame(rafId);
  }, [analyser, isPlaying, abMode]);

  return (
    <div className="relative w-full h-24 bg-[#0D1016] border border-white/8 rounded-lg overflow-hidden">
      <canvas ref={canvasRef} className="w-full h-full block" />
      <div className="pointer-events-none absolute bottom-1.5 inset-x-3 flex justify-between text-[10px] font-mono-tabular text-slate-500">
        <span>40 Гц</span>
        <span>150 Гц</span>
        <span>600 Гц</span>
        <span>2.5 кГц</span>
        <span>12 кГц</span>
      </div>
      {abMode === 'reference' && isPlaying && (
        <div className="pointer-events-none absolute top-2 right-3 text-[11px] font-mono-tabular text-sky-400">
          Референс B (Оригинал)
        </div>
      )}
    </div>
  );
}
