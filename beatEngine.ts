import {
  BPM,
  BarPattern,
  CLAP_SAMPLE_URL,
  HiHatStep,
  KICK_SAMPLE_URL,
  MelodyNote,
  Note808,
  REFERENCE_MP3_URL,
  REFERENCE_OFFSET_SEC,
  TOTAL_BARS,
  VOCALS_SAMPLE_URL,
  VOCAL_GLITCH_EVENTS,
  VOCAL_OFFSET_SEC,
  VocalGlitchEvent,
  midiToFreq,
} from './songData';

export type ChannelId =
  | 'kick'
  | 'clap'
  | 'bass808'
  | 'hihat'
  | 'perc'
  | 'pad'
  | 'melody'
  | 'fx'
  | 'vocals';

export interface ChannelState {
  id: ChannelId;
  label: string;
  gain: number;
  pan: number;
  muted: boolean;
  solo: boolean;
}

export interface FxSettings {
  sidechainDepth: number;      // 0..1
  drive808: number;            // 0..1
  reverbMix: number;           // 0..1
  delayMix: number;            // 0..1
  chorusWidth: number;         // 0..1
  autoFilterEnabled: boolean;
  manualFilterHz: number;      // 300..18000
  masterClipper: number;       // 0..1 (transparent ceiling control)
  vocalGlitchesEnabled: boolean;
  vocalSpaceMix: number;       // 0..1 (studio vocal reverb + delay)
}

export const DEFAULT_CHANNELS: ChannelState[] = [
  { id: 'kick', label: 'NNF Kick 6', gain: 1.02, pan: 0, muted: false, solo: false },
  { id: 'clap', label: 'NNF Clap 10', gain: 0.72, pan: 0, muted: false, solo: false },
  { id: 'bass808', label: '808 / Sub Бас', gain: 0.62, pan: 0, muted: false, solo: false },
  { id: 'hihat', label: 'Хэты 1/32 + Open', gain: 0.38, pan: -0.04, muted: false, solo: false },
  { id: 'perc', label: 'Римшот / Снэр', gain: 0.42, pan: 0.14, muted: false, solo: false },
  { id: 'pad', label: 'Пад Cm + Шиммер', gain: 0.54, pan: 0, muted: false, solo: false },
  { id: 'melody', label: 'Плюк / Колокол', gain: 0.56, pan: 0, muted: false, solo: false },
  { id: 'fx', label: 'Тональные FX', gain: 0.54, pan: 0, muted: false, solo: false },
  { id: 'vocals', label: 'Вокал (Студия)', gain: 0.56, pan: 0, muted: false, solo: false },
];

export const DEFAULT_FX: FxSettings = {
  sidechainDepth: 0.58,
  drive808: 0.24,
  reverbMix: 0.34,
  delayMix: 0.28,
  chorusWidth: 0.76,
  autoFilterEnabled: true,
  manualFilterHz: 18000,
  masterClipper: 0.28,
  vocalGlitchesEnabled: true,
  vocalSpaceMix: 0.26,
};

interface EngineNodes {
  ctx: BaseAudioContext;
  beatIn: GainNode;
  masterFilter: BiquadFilterNode;
  masterGain: GainNode;
  channelGains: Record<ChannelId, GainNode>;
  channelPans: Record<ChannelId, StereoPannerNode>;
  sidechainPadGain: GainNode;
  sidechainBassGain: GainNode;
  reverbSend: GainNode;
  delaySend: GainNode;
  bassDriveNode: WaveShaperNode;
  bassToneFilter: BiquadFilterNode;
  vocalDryGain: GainNode;
  vocalGlitchIn: GainNode;
  vocalSpaceSend: GainNode;
  analyser?: AnalyserNode;
}

// Transparent studio ceiling limiter: linear 1:1 up to 0.68, gentle soft-knee above (NO loud boost!)
function makeTransparentCeilingCurve(amount: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const ceiling = 0.92 - amount * 0.16;
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    const ax = Math.abs(x);
    if (ax <= 0.68) {
      curve[i] = x;
    } else {
      const over = (ax - 0.68) / 0.32;
      const y = 0.68 + (ceiling - 0.68) * Math.tanh(over * 1.4);
      curve[i] = x < 0 ? -y : y;
    }
  }
  return curve;
}

// Symmetric odd-harmonic 808 saturation matching H1/H3/H5 ratio without even-harmonic mud
function makeWarm808Curve(drive: number): Float32Array<ArrayBuffer> {
  const n = 2048;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  const k = 1.04 + drive * 1.95;
  const norm = Math.tanh(k);
  for (let i = 0; i < n; i++) {
    const x = (i * 2) / n - 1;
    curve[i] = Math.tanh(x * k) / (norm * 1.12);
  }
  return curve;
}

// Zero-Noise Multi-Tap Stereo Hall Reverb + Dotted-Eighth Ping-Pong Delay
function buildZeroNoiseFxGraph(
  ctx: BaseAudioContext,
  beatIn: GainNode,
  fx: FxSettings
): { reverbSend: GainNode; delaySend: GainNode } {
  const reverbSend = ctx.createGain();
  reverbSend.gain.value = fx.reverbMix;

  const reverbOut = ctx.createGain();
  reverbOut.gain.value = 0.28;
  reverbOut.connect(beatIn);

  const preDelay = ctx.createDelay(0.1);
  preDelay.delayTime.value = 0.018;
  reverbSend.connect(preDelay);

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 230;
  preDelay.connect(hp);

  const primeTimes = [0.0297, 0.0371, 0.0439, 0.0533, 0.0673, 0.0791];
  const pans = [-0.74, 0.72, -0.44, 0.46, -0.84, 0.82];

  primeTimes.forEach((dt, idx) => {
    const d = ctx.createDelay(0.2);
    d.delayTime.value = dt;
    const damp = ctx.createBiquadFilter();
    damp.type = 'lowpass';
    damp.frequency.value = 3200 - idx * 200;
    const fb = ctx.createGain();
    fb.gain.value = 0.64;
    const pan = ctx.createStereoPanner();
    pan.pan.value = pans[idx];

    hp.connect(d);
    d.connect(damp);
    damp.connect(fb);
    fb.connect(d);
    damp.connect(pan);
    pan.connect(reverbOut);
  });

  const beat = 60 / BPM;
  const delaySend = ctx.createGain();
  delaySend.gain.value = fx.delayMix;

  const dL = ctx.createDelay(1.0);
  const dR = ctx.createDelay(1.0);
  dL.delayTime.value = beat * 0.75;
  dR.delayTime.value = beat * 1.0;

  const filterL = ctx.createBiquadFilter();
  filterL.type = 'lowpass';
  filterL.frequency.value = 2600;

  const filterR = ctx.createBiquadFilter();
  filterR.type = 'lowpass';
  filterR.frequency.value = 2300;

  const fbL = ctx.createGain();
  const fbR = ctx.createGain();
  fbL.gain.value = 0.30;
  fbR.gain.value = 0.26;

  const panL = ctx.createStereoPanner();
  const panR = ctx.createStereoPanner();
  panL.pan.value = -0.62;
  panR.pan.value = 0.62;

  delaySend.connect(dL);
  dL.connect(filterL);
  filterL.connect(panL);
  panL.connect(beatIn);
  filterL.connect(fbL);
  fbL.connect(dR);

  dR.connect(filterR);
  filterR.connect(panR);
  panR.connect(beatIn);
  filterR.connect(fbR);
  fbR.connect(dL);

  return { reverbSend, delaySend };
}

function createAudioGraph(
  ctx: BaseAudioContext,
  channels: ChannelState[],
  fx: FxSettings,
  withAnalyser: boolean
): EngineNodes {
  const beatIn = ctx.createGain();
  beatIn.gain.value = 1.0;

  const masterFilter = ctx.createBiquadFilter();
  masterFilter.type = 'lowpass';
  masterFilter.frequency.value = fx.autoFilterEnabled ? 18000 : fx.manualFilterHz;
  masterFilter.Q.value = 0.72;

  const compressor = ctx.createDynamicsCompressor();
  compressor.threshold.value = -14;
  compressor.knee.value = 12;
  compressor.ratio.value = 2.2;
  compressor.attack.value = 0.018;
  compressor.release.value = 0.16;

  const masterLimiter = ctx.createWaveShaper();
  masterLimiter.curve = makeTransparentCeilingCurve(fx.masterClipper);
  masterLimiter.oversample = '2x';

  const masterGain = ctx.createGain();
  masterGain.gain.value = 0.66;

  beatIn.connect(masterFilter);
  masterFilter.connect(compressor);
  compressor.connect(masterLimiter);
  masterLimiter.connect(masterGain);

  let analyser: AnalyserNode | undefined;
  if (withAnalyser) {
    analyser = ctx.createAnalyser();
    analyser.fftSize = 2048;
    analyser.smoothingTimeConstant = 0.78;
    masterGain.connect(analyser);
    analyser.connect(ctx.destination);
  } else {
    masterGain.connect(ctx.destination);
  }

  const { reverbSend, delaySend } = buildZeroNoiseFxGraph(ctx, beatIn, fx);

  const sidechainPadGain = ctx.createGain();
  sidechainPadGain.gain.value = 1.0;
  sidechainPadGain.connect(beatIn);

  const sidechainBassGain = ctx.createGain();
  sidechainBassGain.gain.value = 1.0;
  sidechainBassGain.connect(beatIn);

  const bassDriveNode = ctx.createWaveShaper();
  bassDriveNode.curve = makeWarm808Curve(fx.drive808);
  bassDriveNode.oversample = '2x';

  const bassToneFilter = ctx.createBiquadFilter();
  bassToneFilter.type = 'lowpass';
  bassToneFilter.frequency.value = 360 + fx.drive808 * 420;
  bassToneFilter.Q.value = 0.65;

  const vocalDryGain = ctx.createGain();
  vocalDryGain.gain.value = 1.0;

  const vocalGlitchIn = ctx.createGain();
  vocalGlitchIn.gain.value = 1.0;

  const vocalSpaceSend = ctx.createGain();
  vocalSpaceSend.gain.value = fx.vocalSpaceMix;

  // Dedicated Studio Vocal Plate + Tempo Ping-Pong Delay (bypasses beat underwater filter)
  const buildVocalSpaceGraph = () => {
    const revOut = ctx.createGain();
    revOut.gain.value = 0.24;
    revOut.connect(compressor);

    const vHp = ctx.createBiquadFilter();
    vHp.type = 'highpass';
    vHp.frequency.value = 340;

    const vPre = ctx.createDelay(0.1);
    vPre.delayTime.value = 0.022;
    vocalSpaceSend.connect(vPre);
    vPre.connect(vHp);

    const plateTimes = [0.0193, 0.0289, 0.0411, 0.0587];
    const platePans = [-0.66, 0.66, -0.34, 0.34];
    plateTimes.forEach((dt, idx) => {
      const d = ctx.createDelay(0.15);
      d.delayTime.value = dt;
      const damp = ctx.createBiquadFilter();
      damp.type = 'lowpass';
      damp.frequency.value = 4600 - idx * 350;
      const fb = ctx.createGain();
      fb.gain.value = 0.48;
      const pan = ctx.createStereoPanner();
      pan.pan.value = platePans[idx];

      vHp.connect(d);
      d.connect(damp);
      damp.connect(fb);
      fb.connect(d);
      damp.connect(pan);
      pan.connect(revOut);
    });

    // Subtle tempo-synced 3/16 & 1/4 ping-pong tail
    const beat = 60 / BPM;
    const vdL = ctx.createDelay(1.0);
    const vdR = ctx.createDelay(1.0);
    vdL.delayTime.value = beat * 0.75;
    vdR.delayTime.value = beat * 1.0;

    const vlLp = ctx.createBiquadFilter();
    vlLp.type = 'lowpass';
    vlLp.frequency.value = 2800;

    const vrLp = ctx.createBiquadFilter();
    vrLp.type = 'lowpass';
    vrLp.frequency.value = 2400;

    const vfbL = ctx.createGain();
    const vfbR = ctx.createGain();
    vfbL.gain.value = 0.22;
    vfbR.gain.value = 0.18;

    const vPanL = ctx.createStereoPanner();
    const vPanR = ctx.createStereoPanner();
    vPanL.pan.value = -0.56;
    vPanR.pan.value = 0.56;

    const vDelayRet = ctx.createGain();
    vDelayRet.gain.value = 0.28;
    vDelayRet.connect(compressor);

    vHp.connect(vdL);
    vdL.connect(vlLp);
    vlLp.connect(vPanL);
    vPanL.connect(vDelayRet);
    vlLp.connect(vfbL);
    vfbL.connect(vdR);

    vdR.connect(vrLp);
    vrLp.connect(vPanR);
    vPanR.connect(vDelayRet);
    vrLp.connect(vfbR);
    vfbR.connect(vdL);
  };
  buildVocalSpaceGraph();

  const anySolo = channels.some((c) => c.solo);
  const channelGains = {} as Record<ChannelId, GainNode>;
  const channelPans = {} as Record<ChannelId, StereoPannerNode>;

  for (const ch of channels) {
    const g = ctx.createGain();
    const audible = !ch.muted && (!anySolo || ch.solo);
    g.gain.value = audible ? ch.gain : 0;

    const p = ctx.createStereoPanner();
    p.pan.value = ch.pan;
    g.connect(p);

    if (ch.id === 'kick') {
      const kickPunchEq = ctx.createBiquadFilter();
      kickPunchEq.type = 'peaking';
      kickPunchEq.frequency.value = 65;
      kickPunchEq.Q.value = 1.1;
      kickPunchEq.gain.value = 2.2;

      const kickClickEq = ctx.createBiquadFilter();
      kickClickEq.type = 'peaking';
      kickClickEq.frequency.value = 2800;
      kickClickEq.Q.value = 0.9;
      kickClickEq.gain.value = 1.5;

      p.connect(kickPunchEq);
      kickPunchEq.connect(kickClickEq);
      kickClickEq.connect(beatIn);
    } else if (ch.id === 'pad') {
      p.connect(sidechainPadGain);
      p.connect(reverbSend);
    } else if (ch.id === 'melody') {
      p.connect(sidechainPadGain);
      p.connect(reverbSend);
      p.connect(delaySend);
    } else if (ch.id === 'bass808') {
      p.connect(bassDriveNode);
      bassDriveNode.connect(bassToneFilter);
      bassToneFilter.connect(sidechainBassGain);
    } else if (ch.id === 'clap') {
      p.connect(beatIn);
      // Stereo Haas width spread + lush plate tail on NNF Clap 10
      const haasL = ctx.createDelay(0.05);
      haasL.delayTime.value = 0.011;
      const haasR = ctx.createDelay(0.05);
      haasR.delayTime.value = 0.015;
      const panL = ctx.createStereoPanner();
      panL.pan.value = -0.34;
      const panR = ctx.createStereoPanner();
      panR.pan.value = 0.34;
      const haasTrim = ctx.createGain();
      haasTrim.gain.value = 0.28;
      p.connect(haasTrim);
      haasTrim.connect(haasL);
      haasTrim.connect(haasR);
      haasL.connect(panL);
      haasR.connect(panR);
      panL.connect(beatIn);
      panR.connect(beatIn);

      const clapRev = ctx.createGain();
      clapRev.gain.value = 0.32;
      p.connect(clapRev);
      clapRev.connect(reverbSend);
    } else if (ch.id === 'perc') {
      p.connect(beatIn);
      const percRev = ctx.createGain();
      percRev.gain.value = 0.20;
      p.connect(percRev);
      percRev.connect(reverbSend);
    } else if (ch.id === 'fx') {
      p.connect(beatIn);
      const fxRev = ctx.createGain();
      fxRev.gain.value = 0.44;
      const fxDel = ctx.createGain();
      fxDel.gain.value = 0.22;
      p.connect(fxRev);
      p.connect(fxDel);
      fxRev.connect(reverbSend);
      fxDel.connect(delaySend);
    } else if (ch.id === 'vocals') {
      vocalDryGain.connect(g);
      vocalGlitchIn.connect(g);

      // Studio Vocal Processing Chain: HPF -> De-Mud -> De-Esser -> Presence -> Air -> Vocal Comp -> Glue
      const vHp = ctx.createBiquadFilter();
      vHp.type = 'highpass';
      vHp.frequency.value = 95;
      vHp.Q.value = 0.7;

      const vDeMud = ctx.createBiquadFilter();
      vDeMud.type = 'peaking';
      vDeMud.frequency.value = 285;
      vDeMud.Q.value = 1.2;
      vDeMud.gain.value = -2.0;

      const vDeEss = ctx.createBiquadFilter();
      vDeEss.type = 'peaking';
      vDeEss.frequency.value = 7100;
      vDeEss.Q.value = 2.4;
      vDeEss.gain.value = -2.6;

      const vPresence = ctx.createBiquadFilter();
      vPresence.type = 'peaking';
      vPresence.frequency.value = 4400;
      vPresence.Q.value = 0.85;
      vPresence.gain.value = 2.2;

      const vAir = ctx.createBiquadFilter();
      vAir.type = 'highshelf';
      vAir.frequency.value = 10500;
      vAir.gain.value = 1.6;

      const vComp = ctx.createDynamicsCompressor();
      vComp.threshold.value = -19;
      vComp.knee.value = 9;
      vComp.ratio.value = 3.2;
      vComp.attack.value = 0.007;
      vComp.release.value = 0.13;

      const vMakeup = ctx.createGain();
      vMakeup.gain.value = 0.96;

      p.connect(vHp);
      vHp.connect(vDeMud);
      vDeMud.connect(vDeEss);
      vDeEss.connect(vPresence);
      vPresence.connect(vAir);
      vAir.connect(vComp);
      vComp.connect(vMakeup);

      // Bypass beat underwater filter so vocals remain crystal clear while gluing through master compressor
      vMakeup.connect(compressor);
      vMakeup.connect(vocalSpaceSend);
    } else {
      p.connect(beatIn);
    }

    channelGains[ch.id] = g;
    channelPans[ch.id] = p;
  }

  return {
    ctx,
    beatIn,
    masterFilter,
    masterGain,
    channelGains,
    channelPans,
    sidechainPadGain,
    sidechainBassGain,
    reverbSend,
    delaySend,
    bassDriveNode,
    bassToneFilter,
    vocalDryGain,
    vocalGlitchIn,
    vocalSpaceSend,
    analyser,
  };
}

function triggerSample(
  nodes: EngineNodes,
  channelId: ChannelId,
  buffer: AudioBuffer | null,
  time: number,
  gainMul = 1.0
) {
  if (!buffer) return;
  const src = nodes.ctx.createBufferSource();
  src.buffer = buffer;
  const g = nodes.ctx.createGain();
  g.gain.setValueAtTime(gainMul, time);
  src.connect(g);
  g.connect(nodes.channelGains[channelId]);
  src.start(time);
}

function triggerSidechainDuck(nodes: EngineNodes, time: number, depth: number) {
  if (depth <= 0.01) return;
  const padFloor = Math.max(0.36, 1.0 - depth * 0.52);
  const bassFloor = Math.max(0.28, 1.0 - depth * 0.66);

  const pg = nodes.sidechainPadGain.gain;
  pg.cancelScheduledValues(time);
  pg.setValueAtTime(1.0, time);
  pg.linearRampToValueAtTime(padFloor, time + 0.012);
  pg.exponentialRampToValueAtTime(1.0, time + 0.165);

  const bg = nodes.sidechainBassGain.gain;
  bg.cancelScheduledValues(time);
  bg.setValueAtTime(1.0, time);
  bg.linearRampToValueAtTime(bassFloor, time + 0.008);
  bg.exponentialRampToValueAtTime(1.0, time + 0.105);
}

function trigger808Note(
  nodes: EngineNodes,
  note: Note808,
  time: number,
  step16Sec: number
) {
  const ctx = nodes.ctx;
  const dur = Math.max(0.08, note.durationSteps * step16Sec);
  const rootFreq = midiToFreq(note.midi);
  const vel = note.velocity ?? 0.9;

  if (note.reese) {
    // Chorus sub-808 matched to forensic Bar 65 spectrum: huge H1 fundamental + clean H3 odd harmonic
    const subOsc = ctx.createOscillator();
    subOsc.type = 'sine';
    subOsc.frequency.setValueAtTime(rootFreq * 1.32, time);
    subOsc.frequency.exponentialRampToValueAtTime(rootFreq, time + 0.018);

    const h3Osc = ctx.createOscillator();
    h3Osc.type = 'sine';
    h3Osc.frequency.setValueAtTime(rootFreq * 3.0 * 1.32, time);
    h3Osc.frequency.exponentialRampToValueAtTime(rootFreq * 3.0, time + 0.018);

    if (note.slideToMidi !== undefined) {
      const slideStart = time + (note.slideDelaySteps ?? 2) * step16Sec;
      const targetFreq = midiToFreq(note.slideToMidi);
      subOsc.frequency.setValueAtTime(rootFreq, slideStart);
      subOsc.frequency.exponentialRampToValueAtTime(targetFreq, time + dur);
      h3Osc.frequency.setValueAtTime(rootFreq * 3.0, slideStart);
      h3Osc.frequency.exponentialRampToValueAtTime(targetFreq * 3.0, time + dur);
    }

    const h3Gain = ctx.createGain();
    h3Gain.gain.value = 0.085;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.84 * vel, time + 0.012);
    env.gain.setValueAtTime(0.80 * vel, time + Math.max(0.02, dur - 0.04));
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.045);

    subOsc.connect(env);
    h3Osc.connect(h3Gain);
    h3Gain.connect(env);
    env.connect(nodes.channelGains.bass808);

    subOsc.start(time);
    h3Osc.start(time);
    subOsc.stop(time + dur + 0.06);
    h3Osc.stop(time + dur + 0.06);
  } else {
    // Verse 808 matched to forensic Bar 3 spectrum: sine punch + warm triangle harmonic blend
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(rootFreq * 1.60, time);
    osc.frequency.exponentialRampToValueAtTime(rootFreq, time + 0.02);

    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(rootFreq * 1.60, time);
    tri.frequency.exponentialRampToValueAtTime(rootFreq, time + 0.02);

    if (note.slideToMidi !== undefined) {
      const slideStart = time + (note.slideDelaySteps ?? 2) * step16Sec;
      const targetFreq = midiToFreq(note.slideToMidi);
      osc.frequency.setValueAtTime(rootFreq, slideStart);
      osc.frequency.exponentialRampToValueAtTime(targetFreq, time + dur);
      tri.frequency.setValueAtTime(rootFreq, slideStart);
      tri.frequency.exponentialRampToValueAtTime(targetFreq, time + dur);
    }

    const triGain = ctx.createGain();
    triGain.gain.value = 0.22;

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.001, time);
    env.gain.linearRampToValueAtTime(0.82 * vel, time + 0.008);
    env.gain.exponentialRampToValueAtTime(0.48 * vel, time + Math.min(dur, 0.24));
    env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.04);

    osc.connect(env);
    tri.connect(triGain);
    triGain.connect(env);
    env.connect(nodes.channelGains.bass808);

    osc.start(time);
    tri.start(time);
    osc.stop(time + dur + 0.06);
    tri.stop(time + dur + 0.06);
  }
}

const METAL_RATIOS = [205.3, 304.4, 369.6, 522.7, 540.0, 800.0];

function triggerMetallicHiHat(nodes: EngineNodes, hat: HiHatStep, time: number) {
  const ctx = nodes.ctx;
  const pitchMul = Math.pow(2, (hat.pitchOffset ?? 0) / 12);
  const decay = hat.open ? 0.16 : 0.034;

  // Forensic spectral peak centered at 6.0-7.0 kHz with clean 9.8 kHz rolloff
  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(6400 * pitchMul, time);
  bp.Q.value = 1.6;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4600 * pitchMul, time);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(9800, time);
  lp.Q.value = 0.7;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.26 * hat.velocity, time + 0.002);
  env.gain.exponentialRampToValueAtTime(0.001, time + decay);

  const pan = ctx.createStereoPanner();
  pan.pan.value = hat.pitchOffset ? Math.sin(hat.step32 * 0.9) * 0.28 : 0;

  bp.connect(hp);
  hp.connect(lp);
  lp.connect(env);
  env.connect(pan);
  pan.connect(nodes.channelGains.hihat);

  METAL_RATIOS.forEach((f) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f * pitchMul * 1.05, time);
    osc.connect(bp);
    osc.start(time);
    osc.stop(time + decay + 0.015);
  });
}

function triggerOpenHiHat(nodes: EngineNodes, time: number, velocity = 0.85) {
  const ctx = nodes.ctx;
  const decay = 0.26;

  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(4800, time);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(6800, time);
  bp.Q.value = 1.1;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(11200, time);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.24 * velocity, time + 0.003);
  env.gain.exponentialRampToValueAtTime(0.06 * velocity, time + 0.075);
  env.gain.exponentialRampToValueAtTime(0.001, time + decay);

  const pan = ctx.createStereoPanner();
  pan.pan.value = 0.16;

  hp.connect(bp);
  bp.connect(lp);
  lp.connect(env);
  env.connect(pan);
  pan.connect(nodes.channelGains.hihat);

  [...METAL_RATIOS, 960.0, 1180.0].forEach((f) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f * 1.12, time);
    osc.connect(hp);
    osc.start(time);
    osc.stop(time + decay + 0.02);
  });
}

// Crisp 3-layer trap rimshot / counter-snare (zero noise)
function triggerRimshot(nodes: EngineNodes, time: number, velocity = 1.0) {
  const ctx = nodes.ctx;

  const body = ctx.createOscillator();
  body.type = 'triangle';
  body.frequency.setValueAtTime(410, time);
  body.frequency.exponentialRampToValueAtTime(205, time + 0.022);

  const click = ctx.createOscillator();
  click.type = 'triangle';
  click.frequency.setValueAtTime(1780, time);
  click.frequency.exponentialRampToValueAtTime(1080, time + 0.014);

  const bodyEnv = ctx.createGain();
  bodyEnv.gain.setValueAtTime(0.001, time);
  bodyEnv.gain.linearRampToValueAtTime(0.38 * velocity, time + 0.002);
  bodyEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.048);

  const snapBp = ctx.createBiquadFilter();
  snapBp.type = 'bandpass';
  snapBp.frequency.setValueAtTime(3800, time);
  snapBp.Q.value = 1.8;

  const snapEnv = ctx.createGain();
  snapEnv.gain.setValueAtTime(0.001, time);
  snapEnv.gain.linearRampToValueAtTime(0.22 * velocity, time + 0.001);
  snapEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.032);

  body.connect(bodyEnv);
  click.connect(bodyEnv);
  bodyEnv.connect(nodes.channelGains.perc);
  snapBp.connect(snapEnv);
  snapEnv.connect(nodes.channelGains.perc);

  METAL_RATIOS.slice(0, 4).forEach((f) => {
    const sOsc = ctx.createOscillator();
    sOsc.type = 'square';
    sOsc.frequency.setValueAtTime(f * 1.4, time);
    sOsc.connect(snapBp);
    sOsc.start(time);
    sOsc.stop(time + 0.04);
  });

  body.start(time);
  click.start(time);
  body.stop(time + 0.055);
  click.stop(time + 0.055);
}

// Warm dark atmospheric synth pad matched to original's 160-1100 Hz rolloff
function triggerPadChord(
  nodes: EngineNodes,
  midiNotes: number[],
  time: number,
  durationSec: number,
  chorusWidth: number
) {
  const ctx = nodes.ctx;
  const detunes = [-11 * chorusWidth, 11 * chorusWidth];
  const pans = [-0.64 * chorusWidth, 0.64 * chorusWidth];

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(680, time);
  filter.frequency.linearRampToValueAtTime(1080, time + durationSec * 0.45);
  filter.frequency.linearRampToValueAtTime(720, time + durationSec);
  filter.Q.value = 0.55;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.11, time + 0.065);
  env.gain.setValueAtTime(0.10, time + Math.max(0.07, durationSec - 0.14));
  env.gain.exponentialRampToValueAtTime(0.001, time + durationSec + 0.18);

  filter.connect(env);
  env.connect(nodes.channelGains.pad);

  midiNotes.forEach((midi) => {
    const freq = midiToFreq(midi);
    const tri = ctx.createOscillator();
    tri.type = 'triangle';
    tri.frequency.setValueAtTime(freq, time);
    tri.connect(filter);
    tri.start(time);
    tri.stop(time + durationSec + 0.2);

    detunes.forEach((det, idx) => {
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.value = det;

      const p = ctx.createStereoPanner();
      p.pan.value = pans[idx];
      const sawTrim = ctx.createGain();
      sawTrim.gain.value = 0.50;
      osc.connect(sawTrim);
      sawTrim.connect(p);
      p.connect(filter);
      osc.start(time);
      osc.stop(time + durationSec + 0.2);
    });
  });
}

// Wide stereo high shimmer pad (C6 / G5 / D#5) matching SIDE channel energy in Break, Chorus & Outro
function triggerShimmerLayer(
  nodes: EngineNodes,
  midiNotes: number[],
  time: number,
  durationSec: number,
  chorusWidth: number,
  intensity = 1.0
) {
  const ctx = nodes.ctx;
  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2200, time);
  lp.Q.value = 0.5;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.052 * intensity, time + 0.14);
  env.gain.setValueAtTime(0.048 * intensity, time + Math.max(0.16, durationSec - 0.16));
  env.gain.exponentialRampToValueAtTime(0.001, time + durationSec + 0.22);

  lp.connect(env);
  env.connect(nodes.channelGains.pad);

  const detunes = [-13 * chorusWidth, 13 * chorusWidth];
  const pans = [-0.78, 0.78];

  midiNotes.forEach((midi) => {
    const freq = midiToFreq(midi);
    detunes.forEach((det, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq, time);
      osc.detune.value = det;

      const pan = ctx.createStereoPanner();
      pan.pan.value = pans[idx];

      osc.connect(pan);
      pan.connect(lp);
      osc.start(time);
      osc.stop(time + durationSec + 0.24);
    });
  });
}

// Dreamy detuned dark keys/bell pluck + crystalline octave accent ping for stereo delay
function triggerFmBellNote(
  nodes: EngineNodes,
  note: MelodyNote,
  time: number,
  step16Sec: number
) {
  const ctx = nodes.ctx;
  const freq = midiToFreq(note.midi);
  const dur = Math.max(0.14, note.durationSteps * step16Sec);

  const pluckLp = ctx.createBiquadFilter();
  pluckLp.type = 'lowpass';
  pluckLp.frequency.setValueAtTime(3600, time);
  pluckLp.frequency.exponentialRampToValueAtTime(900, time + 0.12);
  pluckLp.Q.value = 0.85;

  const detunes = [-6, 6];
  const pans = [-0.24, 0.24];

  const mod = ctx.createOscillator();
  mod.type = 'sine';
  mod.frequency.setValueAtTime(freq * 2.0, time);

  const modGain = ctx.createGain();
  modGain.gain.setValueAtTime(freq * 0.42, time);
  modGain.gain.exponentialRampToValueAtTime(freq * 0.02, time + 0.07);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.20 * note.velocity, time + 0.006);
  env.gain.exponentialRampToValueAtTime(0.07 * note.velocity, time + 0.13);
  env.gain.exponentialRampToValueAtTime(0.001, time + dur + 0.18);

  pluckLp.connect(env);
  env.connect(nodes.channelGains.melody);

  detunes.forEach((det, idx) => {
    const carrier = ctx.createOscillator();
    carrier.type = 'triangle';
    carrier.frequency.setValueAtTime(freq, time);
    carrier.detune.value = det;

    const saw = ctx.createOscillator();
    saw.type = 'sawtooth';
    saw.frequency.setValueAtTime(freq, time);
    saw.detune.value = det;

    const sawTrim = ctx.createGain();
    sawTrim.gain.value = 0.28;

    const pan = ctx.createStereoPanner();
    pan.pan.value = pans[idx];

    modGain.connect(carrier.frequency);
    carrier.connect(pan);
    saw.connect(sawTrim);
    sawTrim.connect(pan);
    pan.connect(pluckLp);

    carrier.start(time);
    saw.start(time);
    carrier.stop(time + dur + 0.22);
    saw.stop(time + dur + 0.22);
  });

  if (note.velocity >= 0.88) {
    const sparkle = ctx.createOscillator();
    sparkle.type = 'sine';
    sparkle.frequency.setValueAtTime(freq * 2.0, time);
    const spEnv = ctx.createGain();
    spEnv.gain.setValueAtTime(0.001, time);
    spEnv.gain.linearRampToValueAtTime(0.035 * note.velocity, time + 0.005);
    spEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.14);
    sparkle.connect(spEnv);
    spEnv.connect(nodes.channelGains.melody);
    sparkle.start(time);
    sparkle.stop(time + 0.16);
  }

  mod.connect(modGain);
  mod.start(time);
  mod.stop(time + dur + 0.22);
}

// Lush stereo metallic crash splash (zero noise)
function triggerTonalCrash(nodes: EngineNodes, time: number) {
  const ctx = nodes.ctx;
  const hp = ctx.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.setValueAtTime(3800, time);

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(6200, time);
  bp.frequency.exponentialRampToValueAtTime(3100, time + 1.45);
  bp.Q.value = 0.9;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.linearRampToValueAtTime(0.28, time + 0.008);
  env.gain.exponentialRampToValueAtTime(0.06, time + 0.45);
  env.gain.exponentialRampToValueAtTime(0.001, time + 1.55);

  hp.connect(bp);
  bp.connect(env);
  env.connect(nodes.channelGains.fx);

  [...METAL_RATIOS, 1046.5, 1318.5, 1567.98].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f * 1.38, time);
    const pan = ctx.createStereoPanner();
    pan.pan.value = idx % 2 === 0 ? -0.45 : 0.45;
    osc.connect(pan);
    pan.connect(hp);
    osc.start(time);
    osc.stop(time + 1.6);
  });
}

// 1-bar exponentially swelling reverse metallic crash leading cleanly into drop Beat 1
function triggerReverseCrash(nodes: EngineNodes, time: number, durationSec: number) {
  const ctx = nodes.ctx;
  const peakTime = time + durationSec - 0.014;

  const bp = ctx.createBiquadFilter();
  bp.type = 'bandpass';
  bp.frequency.setValueAtTime(900, time);
  bp.frequency.exponentialRampToValueAtTime(7800, peakTime);
  bp.Q.value = 1.6;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.exponentialRampToValueAtTime(0.05, time + durationSec * 0.55);
  env.gain.exponentialRampToValueAtTime(0.38, peakTime);
  env.gain.linearRampToValueAtTime(0.0001, time + durationSec);

  bp.connect(env);
  env.connect(nodes.channelGains.fx);

  [...METAL_RATIOS, 1046.5, 1567.98].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'square';
    osc.frequency.setValueAtTime(f * 1.25, time);
    const pan = ctx.createStereoPanner();
    pan.pan.value = idx % 2 === 0 ? -0.58 : 0.58;
    osc.connect(pan);
    pan.connect(bp);
    osc.start(time);
    osc.stop(time + durationSec + 0.02);
  });
}

// Drop-impact deep sub pitch-dive + filtered tonal downsweep (zero noise)
function triggerSubDownlifter(nodes: EngineNodes, time: number) {
  const ctx = nodes.ctx;

  const sub = ctx.createOscillator();
  sub.type = 'sine';
  sub.frequency.setValueAtTime(115, time);
  sub.frequency.exponentialRampToValueAtTime(29, time + 0.85);

  const subEnv = ctx.createGain();
  subEnv.gain.setValueAtTime(0.001, time);
  subEnv.gain.linearRampToValueAtTime(0.28, time + 0.01);
  subEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.90);

  sub.connect(subEnv);
  subEnv.connect(nodes.channelGains.fx);
  sub.start(time);
  sub.stop(time + 0.95);

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2200, time);
  lp.frequency.exponentialRampToValueAtTime(140, time + 0.72);
  lp.Q.value = 2.4;

  const sweepEnv = ctx.createGain();
  sweepEnv.gain.setValueAtTime(0.001, time);
  sweepEnv.gain.linearRampToValueAtTime(0.16, time + 0.015);
  sweepEnv.gain.exponentialRampToValueAtTime(0.001, time + 0.78);

  lp.connect(sweepEnv);
  sweepEnv.connect(nodes.channelGains.fx);

  [196.0, 293.66, 392.0].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 2.0, time);
    osc.frequency.exponentialRampToValueAtTime(f * 0.5, time + 0.75);
    osc.detune.value = (idx - 1) * 10;
    osc.connect(lp);
    osc.start(time);
    osc.stop(time + 0.82);
  });
}

// Authentic vinyl/tape pitch-droop slowdown at the end of phrase-cut bars
function triggerTapeStop(nodes: EngineNodes, time: number, barDur: number) {
  const ctx = nodes.ctx;
  const start = time + Math.max(0.05, barDur - 0.25);
  const stopDur = 0.23;

  const lp = ctx.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.setValueAtTime(2400, start);
  lp.frequency.exponentialRampToValueAtTime(180, start + stopDur);

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, start);
  env.gain.linearRampToValueAtTime(0.20, start + 0.018);
  env.gain.exponentialRampToValueAtTime(0.001, start + stopDur);

  lp.connect(env);
  env.connect(nodes.channelGains.fx);

  [261.63, 392.0, 466.16].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f, start);
    osc.frequency.exponentialRampToValueAtTime(f * 0.24, start + stopDur);
    osc.detune.value = (idx - 1) * 7;
    osc.connect(lp);
    osc.start(start);
    osc.stop(start + stopDur + 0.02);
  });
}

function triggerTonalRiser(nodes: EngineNodes, time: number, durationSec: number) {
  const ctx = nodes.ctx;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(340, time);
  filter.frequency.exponentialRampToValueAtTime(6400, time + durationSec - 0.02);
  filter.Q.value = 2.2;

  const env = ctx.createGain();
  env.gain.setValueAtTime(0.001, time);
  env.gain.exponentialRampToValueAtTime(0.22, time + durationSec - 0.025);
  env.gain.linearRampToValueAtTime(0.0001, time + durationSec);

  filter.connect(env);
  env.connect(nodes.channelGains.fx);

  [523.25, 783.99, 1244.5].forEach((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(f * 0.48, time);
    osc.frequency.exponentialRampToValueAtTime(f * 1.04, time + durationSec);
    osc.detune.value = (idx - 1) * 9;
    const pan = ctx.createStereoPanner();
    pan.pan.value = (idx - 1) * 0.45;
    osc.connect(pan);
    pan.connect(filter);
    osc.start(time);
    osc.stop(time + durationSec + 0.03);
  });
}

export class BeatEngine {
  private ctx: AudioContext | null = null;
  private nodes: EngineNodes | null = null;
  private kickBuffer: AudioBuffer | null = null;
  private clapBuffer: AudioBuffer | null = null;
  private refBuffer: AudioBuffer | null = null;
  private vocalBuffer: AudioBuffer | null = null;
  private refSource: AudioBufferSourceNode | null = null;
  private vocalSource: AudioBufferSourceNode | null = null;
  private refGain: GainNode | null = null;

  private arrangement: BarPattern[];
  private channels: ChannelState[];
  private fx: FxSettings;

  private isPlaying = false;
  private abMode: 'beat' | 'reference' = 'beat';
  private loopRange: { startBar: number; endBar: number } | null = null;

  private currentBar = 0;
  private currentStep32 = 0;
  private nextStepTime = 0;
  private timerId: number | null = null;
  private startPlayOffsetBar = 0;
  private onPositionUpdate?: (bar: number, step32: number, timeSec: number) => void;
  private onLoadStateChange?: (state: {
    kickReady: boolean;
    clapReady: boolean;
    refReady: boolean;
    vocalsReady: boolean;
  }) => void;

  constructor(
    arrangement: BarPattern[],
    channels: ChannelState[],
    fx: FxSettings,
    onPositionUpdate?: (bar: number, step32: number, timeSec: number) => void,
    onLoadStateChange?: (state: {
      kickReady: boolean;
      clapReady: boolean;
      refReady: boolean;
      vocalsReady: boolean;
    }) => void
  ) {
    this.arrangement = arrangement;
    this.channels = channels;
    this.fx = fx;
    this.onPositionUpdate = onPositionUpdate;
    this.onLoadStateChange = onLoadStateChange;
  }

  public async ensureInit(): Promise<void> {
    if (!this.ctx) {
      this.ctx = new AudioContext();
      this.nodes = createAudioGraph(this.ctx, this.channels, this.fx, true);
      this.refGain = this.ctx.createGain();
      this.refGain.gain.value = 0;
      this.refGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
    await this.loadSamples();
  }

  public async loadSamples(): Promise<void> {
    if (!this.ctx) return;
    const decodeFromUrl = async (url: string): Promise<AudioBuffer | null> => {
      try {
        const res = await fetch(url);
        if (!res.ok) return null;
        const arr = await res.arrayBuffer();
        return await this.ctx!.decodeAudioData(arr);
      } catch {
        return null;
      }
    };

    const tasks: Promise<void>[] = [];
    if (!this.kickBuffer) tasks.push(decodeFromUrl(KICK_SAMPLE_URL).then((b) => { this.kickBuffer = b; }));
    if (!this.clapBuffer) tasks.push(decodeFromUrl(CLAP_SAMPLE_URL).then((b) => { this.clapBuffer = b; }));
    if (!this.refBuffer) tasks.push(decodeFromUrl(REFERENCE_MP3_URL).then((b) => { this.refBuffer = b; }));
    if (!this.vocalBuffer) tasks.push(decodeFromUrl(VOCALS_SAMPLE_URL).then((b) => { this.vocalBuffer = b; }));
    await Promise.all(tasks);

    this.onLoadStateChange?.({
      kickReady: Boolean(this.kickBuffer),
      clapReady: Boolean(this.clapBuffer),
      refReady: Boolean(this.refBuffer),
      vocalsReady: Boolean(this.vocalBuffer),
    });
  }

  public getAnalyser(): AnalyserNode | undefined {
    return this.nodes?.analyser;
  }

  public updateArrangement(arrangement: BarPattern[]) {
    this.arrangement = arrangement;
  }

  public updateChannels(channels: ChannelState[]) {
    this.channels = channels;
    if (!this.nodes) return;
    const anySolo = channels.some((c) => c.solo);
    const now = this.nodes.ctx.currentTime;
    for (const ch of channels) {
      const audible = !ch.muted && (!anySolo || ch.solo);
      this.nodes.channelGains[ch.id]?.gain.setTargetAtTime(audible ? ch.gain : 0, now, 0.015);
      this.nodes.channelPans[ch.id]?.pan.setTargetAtTime(ch.pan, now, 0.015);
    }
  }

  public updateFx(fx: FxSettings) {
    this.fx = fx;
    if (!this.nodes) return;
    const now = this.nodes.ctx.currentTime;
    this.nodes.reverbSend.gain.setTargetAtTime(fx.reverbMix, now, 0.02);
    this.nodes.delaySend.gain.setTargetAtTime(fx.delayMix, now, 0.02);
    this.nodes.vocalSpaceSend.gain.setTargetAtTime(fx.vocalSpaceMix, now, 0.02);
    this.nodes.bassDriveNode.curve = makeWarm808Curve(fx.drive808);
    this.nodes.bassToneFilter.frequency.setTargetAtTime(360 + fx.drive808 * 420, now, 0.02);
    if (!fx.autoFilterEnabled) {
      this.nodes.masterFilter.frequency.setTargetAtTime(fx.manualFilterHz, now, 0.025);
    }
  }

  public setAbMode(mode: 'beat' | 'reference') {
    this.abMode = mode;
    if (!this.ctx || !this.nodes || !this.refGain) return;
    const now = this.ctx.currentTime;
    this.nodes.masterGain.gain.setTargetAtTime(mode === 'beat' ? 0.66 : 0.0, now, 0.018);
    this.refGain.gain.setTargetAtTime(mode === 'reference' ? 0.66 : 0.0, now, 0.018);
  }

  public setLoopRange(range: { startBar: number; endBar: number } | null) {
    this.loopRange = range;
  }

  public async play(fromBar?: number): Promise<void> {
    await this.ensureInit();
    if (!this.ctx || !this.nodes) return;

    this.stopInternal(false);

    const startBar = fromBar ?? this.startPlayOffsetBar;
    this.currentBar = Math.max(0, Math.min(TOTAL_BARS - 1, startBar));
    this.currentStep32 = 0;
    this.isPlaying = true;
    this.nextStepTime = this.ctx.currentTime + 0.04;

    this.setAbMode(this.abMode);
    this.startReferenceAudioAtBar(this.currentBar, this.nextStepTime, false);
    this.startVocalsAtBar(this.currentBar, this.nextStepTime, false);

    this.timerId = window.setInterval(() => this.scheduler(), 22);
  }

  private startReferenceAudioAtBar(barIndex: number, when: number, scheduleStopAtWhen: boolean) {
    if (this.refSource) {
      try {
        if (scheduleStopAtWhen) {
          this.refSource.stop(when);
        } else {
          this.refSource.stop();
        }
      } catch {}
      this.refSource = null;
    }
    if (!this.ctx || !this.refBuffer || !this.refGain) return;

    const barDur = (60 / BPM) * 4;
    const offset = REFERENCE_OFFSET_SEC + barIndex * barDur;
    if (offset < this.refBuffer.duration) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.refBuffer;
      src.connect(this.refGain);
      src.start(when, offset);
      this.refSource = src;
    }
  }

  private startVocalsAtBar(barIndex: number, when: number, scheduleStopAtWhen: boolean) {
    if (this.vocalSource) {
      try {
        if (scheduleStopAtWhen) {
          this.vocalSource.stop(when);
        } else {
          this.vocalSource.stop();
        }
      } catch {}
      this.vocalSource = null;
    }
    if (!this.ctx || !this.nodes || !this.vocalBuffer) return;

    const dg = this.nodes.vocalDryGain.gain;
    if (!scheduleStopAtWhen) {
      dg.cancelScheduledValues(this.ctx.currentTime);
      dg.setValueAtTime(1.0, this.ctx.currentTime);
    } else {
      dg.setValueAtTime(1.0, when);
    }

    const barDur = (60 / BPM) * 4;
    const offset = VOCAL_OFFSET_SEC + barIndex * barDur;
    if (offset < this.vocalBuffer.duration) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.vocalBuffer;
      src.connect(this.nodes.vocalDryGain);
      src.start(when, offset);
      this.vocalSource = src;
    }
  }

  public pause(): void {
    this.startPlayOffsetBar = this.currentBar;
    this.stopInternal(false);
  }

  public stop(): void {
    this.startPlayOffsetBar = this.loopRange ? this.loopRange.startBar : 0;
    this.stopInternal(true);
  }

  public seekToBar(barIndex: number): void {
    const clamped = Math.max(0, Math.min(TOTAL_BARS - 1, barIndex));
    this.startPlayOffsetBar = clamped;
    this.currentBar = clamped;
    this.currentStep32 = 0;
    const barDur = (60 / BPM) * 4;
    this.onPositionUpdate?.(clamped, 0, clamped * barDur);
    if (this.isPlaying) {
      void this.play(clamped);
    }
  }

  private stopInternal(resetPosition: boolean): void {
    this.isPlaying = false;
    if (this.timerId !== null) {
      clearInterval(this.timerId);
      this.timerId = null;
    }
    if (this.refSource) {
      try { this.refSource.stop(); } catch {}
      this.refSource = null;
    }
    if (this.vocalSource) {
      try { this.vocalSource.stop(); } catch {}
      this.vocalSource = null;
    }
    if (this.ctx && this.nodes) {
      const now = this.ctx.currentTime;
      this.nodes.vocalDryGain.gain.cancelScheduledValues(now);
      this.nodes.vocalDryGain.gain.setValueAtTime(1.0, now);
    }
    if (resetPosition) {
      this.currentBar = this.startPlayOffsetBar;
      this.currentStep32 = 0;
      const barDur = (60 / BPM) * 4;
      this.onPositionUpdate?.(this.currentBar, 0, this.currentBar * barDur);
    }
  }

  private scheduler(): void {
    if (!this.ctx || !this.nodes || !this.isPlaying) return;

    const step32Sec = 60 / BPM / 8;
    const step16Sec = step32Sec * 2;
    const barDur = step32Sec * 32;
    const scheduleAhead = 0.13;

    while (this.nextStepTime < this.ctx.currentTime + scheduleAhead) {
      const bar = this.arrangement[this.currentBar];
      if (bar) {
        this.scheduleStep(this.nodes, bar, this.currentBar, this.currentStep32, this.nextStepTime, step16Sec, barDur, false);
      }

      const posBar = this.currentBar;
      const posStep = this.currentStep32;
      this.onPositionUpdate?.(posBar, posStep, posBar * barDur + posStep * step32Sec);

      this.nextStepTime += step32Sec;
      this.currentStep32++;
      if (this.currentStep32 >= 32) {
        this.currentStep32 = 0;
        this.currentBar++;
        const endLimit = this.loopRange ? this.loopRange.endBar : TOTAL_BARS;
        const loopStart = this.loopRange ? this.loopRange.startBar : 0;
        if (this.currentBar >= endLimit) {
          this.currentBar = loopStart;
          if (this.loopRange) {
            this.startReferenceAudioAtBar(loopStart, this.nextStepTime, true);
            this.startVocalsAtBar(loopStart, this.nextStepTime, true);
          } else {
            this.stop();
            return;
          }
        }
      }
    }
  }

  private triggerVocalGlitch(
    nodes: EngineNodes,
    event: VocalGlitchEvent,
    barDur: number,
    step16Sec: number,
    time: number,
    ctxCurrentTime: number
  ) {
    if (!this.vocalBuffer || !this.fx.vocalGlitchesEnabled) return;

    const grainStartOffset = VOCAL_OFFSET_SEC + event.barIndex * barDur + event.step16 * step16Sec;
    const grainDur = event.repeatStep16 * step16Sec;
    const totalWindow = event.repeats * grainDur;
    if (grainStartOffset < 0 || grainStartOffset + grainDur + 0.02 >= this.vocalBuffer.duration) return;

    // Clean click-free ducking of the continuous dry vocal stem over the stutter window
    const dryGain = nodes.vocalDryGain.gain;
    const preDuck = Math.max(ctxCurrentTime, time - 0.004);
    dryGain.setValueAtTime(1.0, preDuck);
    dryGain.linearRampToValueAtTime(0.0, time + 0.001);
    dryGain.setValueAtTime(0.0, time + Math.max(0.006, totalWindow - 0.005));
    dryGain.linearRampToValueAtTime(1.0, time + totalWindow + 0.006);

    for (let r = 0; r < event.repeats; r++) {
      const tStart = time + r * grainDur;
      const src = nodes.ctx.createBufferSource();
      src.buffer = this.vocalBuffer;

      const env = nodes.ctx.createGain();
      const amp = Math.max(0.76, 1.04 - r * 0.05);
      env.gain.setValueAtTime(0.0001, tStart);
      env.gain.linearRampToValueAtTime(amp, tStart + 0.005);
      env.gain.setValueAtTime(amp, tStart + Math.max(0.008, grainDur - 0.006));
      env.gain.linearRampToValueAtTime(0.0001, tStart + grainDur);

      const pan = nodes.ctx.createStereoPanner();
      pan.pan.value = event.panSpread
        ? r === 0
          ? 0
          : (r % 2 === 1 ? -1 : 1) * event.panSpread
        : 0;

      if (event.filterSweep && r > 0) {
        const bp = nodes.ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.setValueAtTime(1200 + r * 650, tStart);
        bp.Q.value = 0.85;
        src.connect(bp);
        bp.connect(pan);
      } else {
        src.connect(pan);
      }

      pan.connect(env);
      env.connect(nodes.vocalGlitchIn);
      src.start(tStart, grainStartOffset, grainDur + 0.008);
    }
  }

  private scheduleStep(
    nodes: EngineNodes,
    bar: BarPattern,
    barIdx: number,
    step32: number,
    time: number,
    step16Sec: number,
    barDur: number,
    isOffline: boolean
  ) {
    if (step32 === 0) {
      if (this.fx.autoFilterEnabled) {
        nodes.masterFilter.frequency.cancelScheduledValues(time);
        nodes.masterFilter.frequency.setValueAtTime(Math.max(220, bar.filterCutoffHz), time);
        if (bar.filterTargetHz !== undefined) {
          nodes.masterFilter.frequency.exponentialRampToValueAtTime(
            Math.max(220, bar.filterTargetHz),
            time + barDur - 0.02
          );
        }
      }

      if (bar.masterGainMul !== undefined && (isOffline || this.abMode === 'beat')) {
        nodes.masterGain.gain.setTargetAtTime(0.66 * bar.masterGainMul, time, 0.08);
      }

      if (bar.padChordSecondHalf) {
        triggerPadChord(nodes, bar.padChord, time, barDur * 0.5, this.fx.chorusWidth);
        triggerPadChord(nodes, bar.padChordSecondHalf, time + barDur * 0.5, barDur * 0.5, this.fx.chorusWidth);
      } else {
        triggerPadChord(nodes, bar.padChord, time, barDur, this.fx.chorusWidth);
      }

      if (bar.shimmerNotes && bar.shimmerNotes.length > 0) {
        const shimmerBoost = barIdx === 24 || barIdx === 25 ? 1.45 : 1.0;
        triggerShimmerLayer(nodes, bar.shimmerNotes, time, barDur, this.fx.chorusWidth, shimmerBoost);
      }

      if (bar.crashOnOne) {
        triggerTonalCrash(nodes, time);
      }

      if (bar.impactOnOne) {
        triggerSubDownlifter(nodes, time);
      }

      if (bar.riserIntoNext) {
        triggerTonalRiser(nodes, time, barDur);
      }

      if (bar.reverseCrashIntoNext) {
        triggerReverseCrash(nodes, time, barDur);
      }

      if (bar.tapeStopAtEnd) {
        triggerTapeStop(nodes, time, barDur);
      }
    }

    for (const hat of bar.hiHats) {
      if (hat.step32 === step32) {
        triggerMetallicHiHat(nodes, hat, time);
      }
    }

    if (step32 % 2 === 0) {
      const step16 = step32 / 2;

      for (const gEvent of VOCAL_GLITCH_EVENTS) {
        if (gEvent.barIndex === barIdx && gEvent.step16 === step16) {
          this.triggerVocalGlitch(
            nodes,
            gEvent,
            barDur,
            step16Sec,
            time,
            isOffline ? 0 : nodes.ctx.currentTime
          );
        }
      }

      if (!bar.drumsMuted) {
        if (bar.kickSteps.includes(step16)) {
          triggerSample(nodes, 'kick', this.kickBuffer, time, 1.0);
          triggerSidechainDuck(nodes, time, this.fx.sidechainDepth);
        }
        if (bar.clapSteps.includes(step16)) {
          triggerSample(nodes, 'clap', this.clapBuffer, time, 1.0);
        }
        if (bar.rimSteps.includes(step16)) {
          triggerRimshot(nodes, time, 1.0);
        }
        if (bar.openHatSteps?.includes(step16)) {
          triggerOpenHiHat(nodes, time, 0.85);
        }
      } else {
        if (bar.kickSteps.includes(step16)) {
          triggerSample(nodes, 'kick', this.kickBuffer, time, 0.42);
        }
        if (bar.clapSteps.includes(step16)) {
          triggerSample(nodes, 'clap', this.clapBuffer, time, 0.55);
        }
        if (bar.rimSteps.includes(step16)) {
          triggerRimshot(nodes, time, 0.65);
        }
      }

      for (const n808 of bar.bass808) {
        if (n808.step === step16) {
          trigger808Note(nodes, n808, time, step16Sec);
        }
      }

      for (const mNote of bar.melody) {
        if (mNote.step === step16) {
          triggerFmBellNote(nodes, mNote, time, step16Sec);
        }
      }
    }
  }

  public async renderOfflineWav(startBar = 0, endBar = TOTAL_BARS): Promise<AudioBuffer> {
    await this.ensureInit();
    const step32Sec = 60 / BPM / 8;
    const step16Sec = step32Sec * 2;
    const barDur = step32Sec * 32;
    const totalBars = Math.max(1, endBar - startBar);
    const totalSec = totalBars * barDur + 2.0;
    const sampleRate = 44100;

    const offline = new OfflineAudioContext(2, Math.ceil(totalSec * sampleRate), sampleRate);
    const nodes = createAudioGraph(offline, this.channels, this.fx, false);

    if (this.vocalBuffer) {
      const vocalOffset = VOCAL_OFFSET_SEC + startBar * barDur;
      if (vocalOffset < this.vocalBuffer.duration) {
        const vSrc = offline.createBufferSource();
        vSrc.buffer = this.vocalBuffer;
        vSrc.connect(nodes.vocalDryGain);
        vSrc.start(0.02, vocalOffset, Math.min(totalBars * barDur + 0.5, this.vocalBuffer.duration - vocalOffset));
      }
    }

    for (let b = startBar; b < endBar; b++) {
      const bar = this.arrangement[b];
      if (!bar) continue;
      const barTime = (b - startBar) * barDur + 0.02;
      for (let s32 = 0; s32 < 32; s32++) {
        this.scheduleStep(nodes, bar, b, s32, barTime + s32 * step32Sec, step16Sec, barDur, true);
      }
    }

    return await offline.startRendering();
  }
}
