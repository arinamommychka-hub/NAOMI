export const BPM = 156;
export const REFERENCE_OFFSET_SEC = 0.07; // Exact Bar 1 downbeat in 2_5301121023549149503_3e2f8556.mp3
export const TOTAL_BARS = 75;
export const STEPS_PER_BAR_16 = 16;
export const STEPS_PER_BAR_32 = 32;

export const KICK_SAMPLE_URL = '/assets/aistudio/P_-_NNF_V2_KICK_6_53f2d69c.wav';
export const CLAP_SAMPLE_URL = '/assets/aistudio/P_-_NNF_V2_CLAP_10__1__4bf0be17.wav';
export const REFERENCE_MP3_URL = '/assets/aistudio/2_5301121023549149503_3e2f8556.mp3';
export const VOCALS_SAMPLE_URL = '/assets/aistudio/2_5301121023549149503__vocals__05015c94.mp3';
export const VOCAL_OFFSET_SEC = 0.07; // 0.000 ms cross-correlation lag vs reference Bar 1

export interface VocalGlitchEvent {
  id: number;
  barIndex: number;        // 0-indexed (0..64)
  step16: number;          // 0..15 anchor step of syllable onset
  repeatStep16: number;    // 0.5 (1/32), 0.75 (dotted 1/32), 1.0 (1/16)
  repeats: number;         // number of rhythmic repetitions (3 or 4)
  panSpread?: number;      // alternating L/R stereo ping-pong width
  filterSweep?: boolean;   // resonant radio bandpass sweep across repeats
  label: string;
}

// 19 curated beat-synced syllable-repeat glitches across active vocal bars (Bars 1–64)
export const VOCAL_GLITCH_EVENTS: VocalGlitchEvent[] = [
  { id: 1,  barIndex: 3,  step16: 12, repeatStep16: 1.0,  repeats: 3, panSpread: 0.38, label: 'Интро 4 · переход 1/16' },
  { id: 2,  barIndex: 7,  step16: 11, repeatStep16: 1.0,  repeats: 4, panSpread: 0.45, filterSweep: true, label: 'Интро 8 · разгон в куплет (4× 1/16)' },
  { id: 3,  barIndex: 9,  step16: 8,  repeatStep16: 0.5,  repeats: 3, label: 'Куплет 1 · такт 10 (3× 1/32)' },
  { id: 4,  barIndex: 11, step16: 5,  repeatStep16: 0.5,  repeats: 3, panSpread: 0.30, label: 'Куплет 1 · такт 12 (3× 1/32)' },
  { id: 5,  barIndex: 13, step16: 11, repeatStep16: 0.75, repeats: 3, panSpread: 0.42, label: 'Куплет 1 · такт 14 (пунктир)' },
  { id: 6,  barIndex: 15, step16: 11, repeatStep16: 1.0,  repeats: 4, panSpread: 0.50, filterSweep: true, label: 'Куплет 1 · финал в припев (4× 1/16)' },
  { id: 7,  barIndex: 18, step16: 7,  repeatStep16: 0.5,  repeats: 3, label: 'Припев 1 · такт 19 (3× 1/32)' },
  { id: 8,  barIndex: 20, step16: 1,  repeatStep16: 0.5,  repeats: 3, panSpread: 0.32, label: 'Припев 1 · такт 21 (3× 1/32)' },
  { id: 9,  barIndex: 22, step16: 10, repeatStep16: 1.0,  repeats: 3, panSpread: 0.42, label: 'Припев 1 · такт 23 (3× 1/16)' },
  { id: 10, barIndex: 24, step16: 11, repeatStep16: 1.0,  repeats: 4, panSpread: 0.62, label: 'Брейк 25 · стерео-хвост (4× 1/16)' },
  { id: 11, barIndex: 26, step16: 9,  repeatStep16: 0.5,  repeats: 3, label: 'Припев 2 · «Презираешь» (3× 1/32)' },
  { id: 12, barIndex: 28, step16: 8,  repeatStep16: 0.5,  repeats: 3, panSpread: 0.36, label: 'Припев 2 · такт 29 (3× 1/32)' },
  { id: 13, barIndex: 30, step16: 13, repeatStep16: 1.0,  repeats: 3, panSpread: 0.44, label: 'Припев 2 · финал (3× 1/16)' },
  { id: 14, barIndex: 34, step16: 3,  repeatStep16: 0.5,  repeats: 3, label: 'Куплет 2 · такт 35 (3× 1/32)' },
  { id: 15, barIndex: 38, step16: 12, repeatStep16: 1.0,  repeats: 3, panSpread: 0.45, label: 'Куплет 2 · перед tape-stop (3× 1/16)' },
  { id: 16, barIndex: 42, step16: 9,  repeatStep16: 0.5,  repeats: 3, label: 'Куплет 2 · такт 43 (3× 1/32)' },
  { id: 17, barIndex: 51, step16: 6,  repeatStep16: 1.0,  repeats: 3, panSpread: 0.52, label: 'Бридж 52 · эхо в паузу (3× 1/16)' },
  { id: 18, barIndex: 55, step16: 11, repeatStep16: 1.0,  repeats: 4, panSpread: 0.55, filterSweep: true, label: 'Бридж 56 · перед финалом (4× 1/16)' },
  { id: 19, barIndex: 63, step16: 12, repeatStep16: 1.0,  repeats: 4, panSpread: 0.60, label: 'Финал 64 · выход в аутро (4× 1/16)' },
];

export type SectionId =
  | 'intro'
  | 'verse1'
  | 'chorus1'
  | 'break'
  | 'chorus2'
  | 'verse2'
  | 'bridge'
  | 'finalDrop'
  | 'outro';

export interface SongSection {
  id: SectionId;
  label: string;
  startBar: number; // 0-indexed inclusive
  endBar: number;   // 0-indexed exclusive
  color: string;
  description: string;
}

export const SONG_SECTIONS: SongSection[] = [
  { id: 'intro', label: 'Интро', startBar: 0, endBar: 8, color: '#64748B', description: 'Cm пады, колокольчик и вход NNF Kick 6 / Clap 10' },
  { id: 'verse1', label: 'Куплет 1', startBar: 8, endBar: 16, color: '#3B82F6', description: 'Прыгающий 808, сбивки хэтов 1/32, акценты римшота' },
  { id: 'chorus1', label: 'Припев 1', startBar: 16, endBar: 24, color: '#F59E0B', description: 'Плотный сустейн Reese-808, сайдчейн и широкий суперпил-пад' },
  { id: 'break', label: 'Брейк', startBar: 24, endBar: 26, color: '#8B5CF6', description: 'Underwater LP-срез до 600 Гц и обратный тональный свип' },
  { id: 'chorus2', label: 'Припев 2', startBar: 26, endBar: 32, color: '#F59E0B', description: 'Дроп с 808-слайдами G#1 → A#1 → B1 и крэш-ударом' },
  { id: 'verse2', label: 'Куплет 2', startBar: 32, endBar: 48, color: '#0EA5E9', description: 'Динамическое чередование тяжелого 808 и разреженных пауз' },
  { id: 'bridge', label: 'Бридж', startBar: 48, endBar: 57, color: '#A855F7', description: 'Глубокая фильтрация (420 Гц → 12 кГц) перед финальным дропом' },
  { id: 'finalDrop', label: 'Финал', startBar: 57, endBar: 64, color: '#EF4444', description: 'Возврат ударных и грува куплета на полной яркости' },
  { id: 'outro', label: 'Аутро', startBar: 64, endBar: 75, color: '#10B981', description: 'Инструментальная кульминация и плавный filter-fade' },
];

export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function midiToName(midi: number): string {
  const names = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  return `${names[midi % 12]}${Math.floor(midi / 12) - 1}`;
}

export interface Note808 {
  step: number;      // 0..15 in 16th notes
  midi: number;      // e.g. 24 (C1), 32 (G#1), 34 (A#1), 35 (B1)
  durationSteps: number;
  slideToMidi?: number;
  slideDelaySteps?: number;
  reese?: boolean;   // heavier sustained Reese-808 timbre
  velocity?: number;
}

export interface HiHatStep {
  step32: number;    // 0..31 in 32nd notes
  velocity: number;  // 0..1
  pitchOffset?: number; // semitones (-5..+2) for trap pitch rolls
  open?: boolean;
}

export interface MelodyNote {
  step: number;      // 0..15
  midi: number;
  durationSteps: number;
  velocity: number;
}

export interface BarPattern {
  kickSteps: number[];      // 0..15
  clapSteps: number[];      // 0..15
  rimSteps: number[];       // 0..15
  openHatSteps?: number[];  // 0..15 distinct crisp open hi-hat accents
  crashOnOne?: boolean;
  impactOnOne?: boolean;    // Sub-drop + tonal downlifter on drop Beat 1
  riserIntoNext?: boolean;
  reverseCrashIntoNext?: boolean; // 1-bar exponential reverse metallic swell into next drop
  tapeStopAtEnd?: boolean;  // Pitch-dive vinyl/tape slowdown at end of bar
  bass808: Note808[];
  hiHats: HiHatStep[];
  padChord: number[];       // MIDI notes (sustained)
  padChordSecondHalf?: number[]; // Optional chord change on beat 3 (Ab -> Bb)
  shimmerNotes?: number[];  // High stereo-side bell/choir shimmer notes (e.g. C6, G5, D#5)
  melody: MelodyNote[];
  filterCutoffHz: number;   // Master musical filter automation (20000 = wide open)
  filterTargetHz?: number;  // Optional end-of-bar sweep target
  drumsMuted?: boolean;
  masterGainMul?: number;   // Outro fade multiplier
}

// Core C-minor harmonic voicings extracted from reference
// Bar 1 / 3: Cm9 (C3, G3, Bb3, D4, Eb4)
// Bar 2 / 4: Abmaj7 (Ab2, Eb3, G3, C4, Eb4) -> Bb6 (Bb2, F3, G3, D4, F4)
const CHORD_CM9 = [48, 55, 58, 62, 63];
const CHORD_ABMAJ7 = [44, 51, 55, 60, 63];
const CHORD_BB6 = [46, 53, 55, 62, 65];
const CHORD_CM7 = [48, 55, 58, 63, 67];

// Stereo-side harmonic shimmer notes measured in SIDE channel (C6, G5, D#5 / D5, Bb5)
const SHIMMER_CM = [79, 84];      // G5 + C6
const SHIMMER_AB_BB = [74, 79];   // D5 + G5
const SHIMMER_BREAK = [79, 84, 86]; // G5 + C6 + D6 wide wash

// Extracted Lead / Pluck hook across the 4-bar cycle (G5-F5-Eb5-D5-Bb4...)
const MELODY_BAR_A: MelodyNote[] = [
  { step: 0, midi: 79, durationSteps: 2.0, velocity: 1.00 }, // G5 (strong accent)
  { step: 2, midi: 77, durationSteps: 1.8, velocity: 0.78 }, // F5
  { step: 4, midi: 75, durationSteps: 2.0, velocity: 0.82 }, // D#5
  { step: 6, midi: 74, durationSteps: 2.0, velocity: 0.80 }, // D5
  { step: 8, midi: 70, durationSteps: 1.8, velocity: 0.84 }, // A#4
  { step: 10, midi: 70, durationSteps: 2.2, velocity: 0.96 }, // A#4 (2nd accent e5)
  { step: 12, midi: 75, durationSteps: 1.8, velocity: 0.72 }, // D#5
  { step: 14, midi: 74, durationSteps: 2.0, velocity: 0.78 }, // D5
];

const MELODY_BAR_B: MelodyNote[] = [
  { step: 0, midi: 74, durationSteps: 2.0, velocity: 0.88 }, // D5
  { step: 2, midi: 75, durationSteps: 2.0, velocity: 0.76 }, // D#5
  { step: 6, midi: 74, durationSteps: 2.0, velocity: 0.82 }, // D5
  { step: 8, midi: 79, durationSteps: 2.0, velocity: 0.84 }, // G5
  { step: 10, midi: 70, durationSteps: 2.0, velocity: 0.80 }, // A#4
  { step: 12, midi: 77, durationSteps: 2.0, velocity: 0.82 }, // F5
  { step: 14, midi: 75, durationSteps: 2.0, velocity: 0.84 }, // D#5
];

const MELODY_BAR_C: MelodyNote[] = [
  { step: 0, midi: 79, durationSteps: 2.0, velocity: 0.92 }, // G5
  { step: 2, midi: 74, durationSteps: 2.0, velocity: 0.80 }, // D5
  { step: 4, midi: 75, durationSteps: 2.0, velocity: 0.86 }, // D#5
  { step: 6, midi: 74, durationSteps: 2.0, velocity: 0.82 }, // D5
  { step: 8, midi: 75, durationSteps: 2.0, velocity: 0.84 }, // D#5
  { step: 10, midi: 70, durationSteps: 2.2, velocity: 0.88 }, // A#4
  { step: 12, midi: 75, durationSteps: 1.8, velocity: 0.76 }, // D#5
  { step: 14, midi: 74, durationSteps: 2.0, velocity: 0.80 }, // D5
];

const MELODY_BAR_D: MelodyNote[] = [
  { step: 0, midi: 74, durationSteps: 2.0, velocity: 0.84 }, // D5
  { step: 2, midi: 70, durationSteps: 2.5, velocity: 0.82 }, // A#4
  { step: 6, midi: 67, durationSteps: 2.2, velocity: 0.84 }, // G4
  { step: 8, midi: 70, durationSteps: 2.5, velocity: 0.82 }, // A#4
  { step: 12, midi: 74, durationSteps: 2.0, velocity: 0.78 }, // D5
  { step: 14, midi: 79, durationSteps: 2.0, velocity: 0.86 }, // G5
];

// 32-step Hi-Hat patterns decoded directly from the spectral peaks
function makeHats(patternStr: string, rolls: Record<number, number> = {}, openSteps: number[] = []): HiHatStep[] {
  const list: HiHatStep[] = [];
  for (let i = 0; i < 32; i++) {
    const ch = patternStr[i] || '.';
    if (ch === '#' || ch === '+') {
      list.push({
        step32: i,
        velocity: ch === '#' ? 0.90 : 0.54,
        pitchOffset: rolls[i] ?? 0,
        open: openSteps.includes(i),
      });
    }
  }
  return list;
}

const HAT_BASE = '#.#.#...#++.#...#.#.#...#.#.#...';
const HAT_ROLL_1 = '#.#.#...###.#..##+#+#...#.###+..';
const HAT_ROLL_2 = '#.#.#...#+++#+++#+#.#####+#.#++.';
const HAT_ROLL_3 = '#.#+#.+.#+++#+++###.#+++#.#+###.';
const HAT_ROLL_4 = '#.#.#+###+..#.#.#+..#.++#+#+#+++';
const HAT_CHORUS_A = '+.#.#...#++.#...#+#+###.#+#+#+++';
const HAT_CHORUS_B = '#+###+#.+...#####+..+...#.++#+##';
const HAT_OUTRO_A = '+.#+#...#++.#...#+#.#...#+#.#+++';
const HAT_OUTRO_B = '#.#.#...#...#...#.#++...#.#.#...';

export const STANDARD_PATTERNS = {
  hatBase: makeHats(HAT_BASE, {}, []),
  hatRoll1: makeHats(HAT_ROLL_1, { 8: -1, 9: -2, 10: -3, 26: -2, 27: -3, 28: -4 }),
  hatRoll2: makeHats(HAT_ROLL_2, { 20: 0, 21: -1, 22: -2, 23: -3, 24: -4 }),
  hatRoll3: makeHats(HAT_ROLL_3, { 6: -1, 7: -2, 8: -3, 28: -1, 29: -2, 30: -3 }),
  hatRoll4: makeHats(HAT_ROLL_4, { 4: 0, 5: -1, 6: -2, 7: -3, 12: -2, 13: -3, 14: -4 }),
  hatChorusA: makeHats(HAT_CHORUS_A, { 20: -1, 21: -2, 22: -3 }),
  hatChorusB: makeHats(HAT_CHORUS_B, { 2: -1, 3: -2, 4: -3, 5: -4, 12: -1, 13: -2, 14: -3, 15: -4, 16: -5 }),
  hatOutroA: makeHats(HAT_OUTRO_A, { 28: -1, 29: -2, 30: -3 }),
  hatOutroB: makeHats(HAT_OUTRO_B, {}),
};

// Build full 75-bar arrangement matching 2_5301121023549149503_3e2f8556.mp3
export function buildInitialArrangement(): BarPattern[] {
  const bars: BarPattern[] = [];

  for (let b = 0; b < TOTAL_BARS; b++) {
    const cycle4 = b % 4;
    const isEven = b % 2 === 1;

    // Default chords, stereo shimmer, & melody across 4-bar loop
    const padChord = cycle4 === 0 ? CHORD_CM9 : cycle4 === 2 ? CHORD_CM7 : CHORD_ABMAJ7;
    const padChordSecondHalf = isEven ? CHORD_BB6 : undefined;
    const shimmerNotes = cycle4 === 0 || cycle4 === 2 ? SHIMMER_CM : SHIMMER_AB_BB;
    const melody =
      cycle4 === 0 ? MELODY_BAR_A :
      cycle4 === 1 ? MELODY_BAR_B :
      cycle4 === 2 ? MELODY_BAR_C :
      MELODY_BAR_D;

    // Default Verse bounce groove
    let kickSteps: number[] = isEven ? [4, 10] : [0];
    let clapSteps: number[] = [8];
    let rimSteps: number[] = isEven ? [13, 14] : [14];
    let openHatSteps: number[] = isEven ? [6, 12] : [1, 12];
    let bass808: Note808[] = [];
    let hiHats: HiHatStep[] = STANDARD_PATTERNS.hatBase;
    let filterCutoffHz = 18000;
    let filterTargetHz: number | undefined;
    let crashOnOne = false;
    let impactOnOne = false;
    let riserIntoNext = false;
    let reverseCrashIntoNext = false;
    let tapeStopAtEnd = false;
    let drumsMuted = false;
    let masterGainMul = 1.0;

    if (!isEven) {
      // Odd bar: C1 sustained 808
      bass808 = [{ step: 0, midi: 24, durationSteps: 11.5, velocity: 0.95 }];
    } else if (cycle4 === 1) {
      // Bar 2 of 4: G#1 @ step 4, A#1 @ step 10
      bass808 = [
        { step: 4, midi: 32, durationSteps: 4.0, velocity: 0.96 },
        { step: 10, midi: 34, durationSteps: 4.5, velocity: 0.94 },
      ];
    } else {
      // Bar 4 of 4: G#1 @ step 8, A#1 @ step 10 -> B1 glide @ step 13
      kickSteps = [8, 10];
      rimSteps = [2, 13, 14];
      bass808 = [
        { step: 8, midi: 32, durationSteps: 2.0, velocity: 0.95 },
        { step: 10, midi: 34, durationSteps: 5.0, slideToMidi: 35, slideDelaySteps: 3, velocity: 0.98 },
      ];
    }

    // --- SECTION OVERRIDES ---

    // INTRO (Bars 0..7 -> bars 1..8)
    if (b === 0) {
      // Bar 1: Soft filtered pad + bell + shimmer + crisp hats (no kick/808/loud clap yet)
      kickSteps = [];
      clapSteps = [];
      bass808 = [];
      rimSteps = [];
      openHatSteps = [12];
      hiHats = STANDARD_PATTERNS.hatBase;
      filterCutoffHz = 15500;
    } else if (b === 1) {
      // Bar 2: Early intro drop! Kick + 808 + double-rimshot (13, 14) + open hats
      kickSteps = [4, 10];
      clapSteps = [8];
      rimSteps = [13, 14];
      openHatSteps = [5, 13];
      hiHats = makeHats('#.#.#...#+++#+++#+#.#+++#.#.#...');
      impactOnOne = true;
    } else if (b >= 2 && b <= 5) {
      hiHats = b % 2 === 0 ? STANDARD_PATTERNS.hatBase : STANDARD_PATTERNS.hatRoll2;
      if (b === 3) {
        rimSteps = [2, 13, 14];
        openHatSteps = [6, 13];
      }
      if (b === 5) {
        // Bar 6 exact forensic fill: G#1(8) -> C1(10) -> G#1(12) -> A#1(13)
        kickSteps = [8, 10, 12, 13];
        rimSteps = [2, 14];
        openHatSteps = [6, 12];
        bass808 = [
          { step: 8, midi: 32, durationSteps: 2.0, velocity: 0.95 },
          { step: 10, midi: 24, durationSteps: 2.0, velocity: 0.92 },
          { step: 12, midi: 32, durationSteps: 1.0, velocity: 0.94 },
          { step: 13, midi: 34, durationSteps: 3.0, velocity: 0.98 },
        ];
      }
    } else if (b === 6) {
      // Bar 7: Pre-drop underwater filter cut
      drumsMuted = true;
      kickSteps = [];
      clapSteps = [];
      rimSteps = [];
      openHatSteps = [];
      bass808 = [];
      hiHats = [];
      filterCutoffHz = 3600;
      filterTargetHz = 560;
    } else if (b === 7) {
      // Bar 8: Sweep open + reverse crash + tonal riser + muted clap pickup into Bar 9
      drumsMuted = true;
      kickSteps = [];
      clapSteps = [12, 14];
      rimSteps = [15];
      openHatSteps = [];
      bass808 = [];
      hiHats = makeHats('................#.#.#.#.#.#.#.#.');
      filterCutoffHz = 620;
      filterTargetHz = 17500;
      riserIntoNext = true;
      reverseCrashIntoNext = true;
    }

    // VERSE 1 (Bars 8..15 -> bars 9..16)
    else if (b >= 8 && b <= 15) {
      if (b === 8) {
        crashOnOne = true;
        impactOnOne = true;
        hiHats = STANDARD_PATTERNS.hatRoll1;
        openHatSteps = [4, 12];
      }
      if (b === 9) {
        hiHats = STANDARD_PATTERNS.hatRoll2;
        rimSteps = [13, 14];
        openHatSteps = [10, 12];
      }
      if (b === 11) {
        hiHats = STANDARD_PATTERNS.hatRoll3;
        rimSteps = [2, 13, 14];
        openHatSteps = [2, 6];
      }
      if (b === 13) {
        hiHats = STANDARD_PATTERNS.hatRoll4;
        kickSteps = [8, 10, 12];
        rimSteps = [2, 13, 14];
        bass808 = [
          { step: 8, midi: 32, durationSteps: 2.0, velocity: 0.95 },
          { step: 10, midi: 24, durationSteps: 2.0, velocity: 0.92 },
          { step: 12, midi: 33, durationSteps: 1.2, slideToMidi: 34, slideDelaySteps: 1.0, velocity: 0.98 },
        ];
      }
      if (b === 15) {
        riserIntoNext = true;
        reverseCrashIntoNext = true;
        rimSteps = [12, 14];
      }
    }

    // CHORUS 1 (Bars 16..23 -> bars 17..24) & CHORUS 2 (Bars 26..31 -> bars 27..32)
    else if ((b >= 16 && b <= 23) || (b >= 26 && b <= 31)) {
      if (b === 16 || b === 26) {
        crashOnOne = true;
        impactOnOne = true;
      }
      if (!isEven) {
        // Odd Chorus bars: sustained deep sub-808, with 2nd Kick on step 6 in bars 19, 23, 29, 31
        const hasKick6 = b === 18 || b === 22 || b === 28 || b === 30;
        kickSteps = hasKick6 ? [0, 6] : [0];
        rimSteps = [14];
        openHatSteps = [1, 12];
        bass808 = [{ step: 0, midi: 24, durationSteps: 15.8, reese: true, velocity: 1.0 }];
        hiHats = STANDARD_PATTERNS.hatChorusA;
      } else if (cycle4 === 1) {
        // Bar 18, 22, 28, 32: Kick + 808 on 4 & 10 with sub stops on 0..3, 8..9, 14..15
        kickSteps = [4, 10];
        rimSteps = [13, 14];
        openHatSteps = [0, 12];
        bass808 = [
          { step: 4, midi: 32, durationSteps: 4.0, reese: true, velocity: 1.0 },
          { step: 10, midi: 34, durationSteps: 4.0, reese: true, velocity: 0.98 },
        ];
        hiHats = STANDARD_PATTERNS.hatChorusB;
      } else {
        // Bar 20, 30: Pocket kick ONLY on step 4 (no 808!), accent on step 8, slide A#1->B1->C2 on 10..14
        kickSteps = [4, 8, 10];
        rimSteps = [2, 13, 14];
        openHatSteps = [1, 6, 14];
        bass808 = [
          { step: 8, midi: 32, durationSteps: 1.8, reese: true, velocity: 0.94 },
          { step: 10, midi: 34, durationSteps: 5.0, reese: true, slideToMidi: 36, slideDelaySteps: 2.5, velocity: 1.0 },
        ];
        hiHats = STANDARD_PATTERNS.hatChorusB;
      }
      if (b === 23) {
        filterCutoffHz = 18000;
        filterTargetHz = 2600;
        tapeStopAtEnd = true;
      }
    }

    // BREAKDOWN (Bars 24..25 -> bars 25..26) - Wide stereo shimmer + reverse crash + riser
    else if (b === 24 || b === 25) {
      drumsMuted = true;
      kickSteps = [];
      clapSteps = b === 25 ? [8, 14] : [];
      rimSteps = b === 25 ? [12, 15] : [];
      openHatSteps = [];
      bass808 = [];
      hiHats = b === 25 ? makeHats('................#...#...#.#.#.#.') : [];
      filterCutoffHz = b === 24 ? 1400 : 750;
      filterTargetHz = b === 24 ? 750 : 18000;
      if (b === 25) {
        riserIntoNext = true;
        reverseCrashIntoNext = true;
      }
    }

    // VERSE 2 (Bars 32..47 -> bars 33..48)
    else if (b >= 32 && b <= 47) {
      if (b === 32) {
        tapeStopAtEnd = true;
      } else if (b === 33) {
        // Bar 34 breath drop-out + reverse swell into Bar 35
        drumsMuted = true;
        kickSteps = [];
        bass808 = [];
        clapSteps = [8];
        rimSteps = [14];
        openHatSteps = [];
        hiHats = makeHats('#.#.#...#.......');
        filterCutoffHz = 2200;
        filterTargetHz = 16000;
        riserIntoNext = true;
        reverseCrashIntoNext = true;
      } else if (b === 34 || b === 36 || b === 38 || b === 42 || b === 46) {
        if (b === 34) {
          crashOnOne = true;
          impactOnOne = true;
        }
        kickSteps = [0];
        rimSteps = [14];
        openHatSteps = [1, 12];
        bass808 = [{ step: 0, midi: 24, durationSteps: 15.5, reese: true, velocity: 1.0 }];
        hiHats = STANDARD_PATTERNS.hatRoll1;
      } else if (b === 39) {
        tapeStopAtEnd = true;
      } else if (b === 40 || b === 41) {
        // Mid-verse atmospheric dip -> beat 2 kick entry on Bar 42
        kickSteps = b === 41 ? [4, 10] : [];
        bass808 = b === 41 ? [
          { step: 4, midi: 32, durationSteps: 4.0, velocity: 0.92 },
          { step: 10, midi: 34, durationSteps: 4.0, velocity: 0.92 },
        ] : [];
        rimSteps = b === 41 ? [13, 14] : [];
        openHatSteps = [];
        filterCutoffHz = b === 40 ? 2800 : 14000;
        hiHats = STANDARD_PATTERNS.hatBase;
      } else {
        hiHats = isEven ? STANDARD_PATTERNS.hatRoll3 : STANDARD_PATTERNS.hatBase;
      }
    }

    // BRIDGE (Bars 48..56 -> bars 49..57) - Deep Underwater Filter + Muted Sub Thumps + Pickup!
    else if (b >= 48 && b <= 56) {
      drumsMuted = b < 56;
      kickSteps = b === 52 ? [0] : b === 53 ? [12] : [];
      bass808 = [];
      clapSteps = b >= 52 ? [8] : [];
      rimSteps = b >= 54 ? [2, 6, 14] : [];
      openHatSteps = [];
      hiHats = b >= 53 ? makeHats('#...#...#...#...#...#...#...#...') : [];
      if (b < 54) {
        filterCutoffHz = 520 + (b - 48) * 35;
        filterTargetHz = filterCutoffHz + 35;
      } else if (b === 54 || b === 55) {
        filterCutoffHz = 750 + (b - 54) * 900;
        filterTargetHz = filterCutoffHz + 900;
      } else {
        // Bar 57: Dramatic filter sweep wide open + clap/snare pickup + reverse swell
        filterCutoffHz = 2400;
        filterTargetHz = 18500;
        clapSteps = [8, 12, 14];
        rimSteps = [13, 15];
        hiHats = STANDARD_PATTERNS.hatRoll4;
        riserIntoNext = true;
        reverseCrashIntoNext = true;
      }
    }

    // FINAL DROP / VERSE 3 (Bars 57..63 -> bars 58..64)
    else if (b >= 57 && b <= 63) {
      if (b === 57) {
        crashOnOne = true;
        impactOnOne = true;
        kickSteps = [4, 10];
        rimSteps = [13, 14];
        openHatSteps = [6, 12];
        bass808 = [
          { step: 4, midi: 32, durationSteps: 4.0, velocity: 0.98 },
          { step: 10, midi: 34, durationSteps: 5.0, velocity: 0.98 },
        ];
      }
      hiHats = isEven ? STANDARD_PATTERNS.hatRoll2 : STANDARD_PATTERNS.hatRoll1;
      if (b === 63) {
        riserIntoNext = true;
        reverseCrashIntoNext = true;
        rimSteps = [13, 14];
      }
    }

    // OUTRO (Bars 64..74 -> bars 65..75) - Clean instrumental climax -> smooth fade
    else if (b >= 64) {
      if (b === 64) {
        crashOnOne = true;
        impactOnOne = true;
      }
      if (!isEven) {
        const hasKick6 = b === 66 || b === 70;
        kickSteps = hasKick6 ? [0, 6] : [0];
        rimSteps = b === 64 ? [14] : [];
        openHatSteps = [1, 12];
        bass808 = [{ step: 0, midi: 24, durationSteps: 15.8, reese: true, velocity: 0.98 }];
        hiHats = STANDARD_PATTERNS.hatOutroA;
      } else if (cycle4 === 1) {
        kickSteps = [4, 10];
        rimSteps = [13, 14];
        openHatSteps = [0, 12];
        bass808 = [
          { step: 4, midi: 32, durationSteps: 4.0, reese: true, velocity: 0.95 },
          { step: 10, midi: 34, durationSteps: 4.0, reese: true, velocity: 0.95 },
        ];
        hiHats = STANDARD_PATTERNS.hatOutroB;
      } else {
        // Bar 68 exact forensic pocket: Kick on 4 (no 808!), Rim on 2, 13, 14, glide A#1->B1->C2 on 10..14
        kickSteps = [4, 8, 10];
        rimSteps = [2, 13, 14];
        openHatSteps = [1, 6, 13];
        bass808 = [
          { step: 8, midi: 32, durationSteps: 1.8, reese: true, velocity: 0.90 },
          { step: 10, midi: 34, durationSteps: 5.0, reese: true, slideToMidi: 36, slideDelaySteps: 2.5, velocity: 0.96 },
        ];
        hiHats = STANDARD_PATTERNS.hatOutroB;
      }

      // Smooth fade & LP rolloff across Bars 69..75 (indices 68..74)
      if (b >= 68) {
        const t = (b - 68) / 6;
        filterCutoffHz = Math.round(16000 * Math.pow(0.045, t));
        filterTargetHz = Math.round(16000 * Math.pow(0.045, Math.min(1, t + 1 / 6)));
        masterGainMul = Math.max(0.06, 1 - t * 0.88);
        if (b >= 73) {
          drumsMuted = true;
          kickSteps = [];
          clapSteps = [];
          rimSteps = [];
          openHatSteps = [];
          hiHats = [];
          bass808 = b === 73 ? [{ step: 0, midi: 24, durationSteps: 12, velocity: 0.4 }] : [];
        }
      }
    }

    bars.push({
      kickSteps,
      clapSteps,
      rimSteps,
      openHatSteps,
      crashOnOne,
      impactOnOne,
      riserIntoNext,
      reverseCrashIntoNext,
      tapeStopAtEnd,
      bass808,
      hiHats,
      padChord,
      padChordSecondHalf,
      shimmerNotes: b === 24 || b === 25 ? SHIMMER_BREAK : shimmerNotes,
      melody,
      filterCutoffHz,
      filterTargetHz,
      drumsMuted,
      masterGainMul,
    });
  }

  return bars;
}

