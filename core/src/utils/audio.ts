/**
 * CORE Exact 12 UI Micro-SFX Engine (expo-audio)
 * Pure 44.1kHz 16-bit Signed PCM WAV assets synthesized from exact mathematical formulas.
 * Primary tactile signature: Digital Crown (digital_crown.wav).
 */
import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SfxKey =
  | 'digital_crown'
  | 'soft_pop'
  | 'glass_tap'
  | 'switch_off'
  | 'apple_chime'
  | 'airdrop_ping'
  | 'soft_warning'
  | 'gentle_thud'
  | 'island_morph'
  | 'magnetic_snap'
  | 'zen_focus_done'
  | 'macos_vol_pip';

const SFX_SOURCES: Record<SfxKey, number> = {
  digital_crown: require('../../assets/sfx/digital_crown.wav'),
  soft_pop: require('../../assets/sfx/soft_pop.wav'),
  glass_tap: require('../../assets/sfx/glass_tap.wav'),
  switch_off: require('../../assets/sfx/switch_off.wav'),
  apple_chime: require('../../assets/sfx/apple_chime.wav'),
  airdrop_ping: require('../../assets/sfx/airdrop_ping.wav'),
  soft_warning: require('../../assets/sfx/soft_warning.wav'),
  gentle_thud: require('../../assets/sfx/gentle_thud.wav'),
  island_morph: require('../../assets/sfx/island_morph.wav'),
  magnetic_snap: require('../../assets/sfx/magnetic_snap.wav'),
  zen_focus_done: require('../../assets/sfx/zen_focus_done.wav'),
  macos_vol_pip: require('../../assets/sfx/macos_vol_pip.wav'),
};

// Keep Digital Crown as the core 4-voice rapid tactile pool (stays well under iOS 16-AVPlayer limit)
const VOICE_COUNTS: Partial<Record<SfxKey, number>> = {
  digital_crown: 4,
  magnetic_snap: 3, // Pro Digital Crown button tap (2200Hz crystal click + 640Hz solid body)
};

const LEGACY_ALIAS: Record<string, SfxKey> = {
  // Primary Digital Crown aliases
  crown_tick: 'digital_crown',
  tick: 'digital_crown',
  tap: 'digital_crown',
  click: 'digital_crown',
  primary_thock: 'digital_crown',
  tab_glass_pip: 'digital_crown',
  // Contextual SFX aliases
  toggle_on: 'soft_pop',
  toggle_off: 'switch_off',
  sheet_open: 'island_morph',
  beew_expand: 'island_morph',
  sheet_close: 'gentle_thud',
  beew_collapse: 'gentle_thud',
  dingdoo_skip: 'gentle_thud',
  rest_tick: 'macos_vol_pip',
  bop_high: 'macos_vol_pip',
  set_complete: 'apple_chime',
  bading_success: 'apple_chime',
  complete: 'apple_chime',
  rest_done: 'airdrop_ping',
  rest_complete: 'airdrop_ping',
  dingdong_timer_end: 'airdrop_ping',
  workout_success: 'zen_focus_done',
  success: 'zen_focus_done',
  pr: 'zen_focus_done',
  soft_error: 'soft_warning',
  bam_error: 'soft_warning',
  error: 'soft_warning',
  warning: 'soft_warning',
};

interface VoicePool {
  voices: AudioPlayer[];
  cursor: number;
}

const pools: Partial<Record<SfxKey, VoicePool>> = {};
let audioInitialized = false;
let sfxEnabled = true;
let lastCrownTickAt = 0;

export function setSfxEnabled(enabled: boolean) {
  sfxEnabled = enabled;
}

function makeVoice(source: number): AudioPlayer {
  const player = createAudioPlayer(source, {
    keepAudioSessionActive: true,
    updateInterval: 100,
  });
  player.addListener('playbackStatusUpdate', (status) => {
    if (status.didJustFinish) {
      player.seekTo(0).catch(() => {});
    }
  });
  return player;
}

function getOrCreatePool(key: SfxKey): VoicePool | null {
  if (Platform.OS === 'web') return null;
  if (pools[key]) return pools[key]!;
  try {
    const count = VOICE_COUNTS[key] ?? 1;
    const voices: AudioPlayer[] = [];
    for (let i = 0; i < count; i++) {
      voices.push(makeVoice(SFX_SOURCES[key]));
    }
    const pool: VoicePool = { voices, cursor: 0 };
    pools[key] = pool;
    return pool;
  } catch {
    return null;
  }
}

export async function initAudio(): Promise<void> {
  if (audioInitialized || Platform.OS === 'web') return;
  audioInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
    // Pre-warm Digital Crown (4 voices) + Pro Button Snap (3 voices) = 7 voices total
    (['digital_crown', 'magnetic_snap'] as SfxKey[]).forEach((key) => {
      getOrCreatePool(key);
    });
  } catch {
    // Non-fatal
  }
}

export async function playSFX(name?: string): Promise<void> {
  if (!sfxEnabled || !name || Platform.OS === 'web') return;
  if (!audioInitialized) {
    initAudio().catch(() => {});
  }
  const key = (name in SFX_SOURCES ? name : LEGACY_ALIAS[name]) as SfxKey | undefined;
  if (!key) return;

  if (key === 'digital_crown') {
    const now = Date.now();
    if (now - lastCrownTickAt < 28) return;
    lastCrownTickAt = now;
  }

  try {
    const pool = getOrCreatePool(key);
    if (!pool || pool.voices.length === 0) return;

    const player = pool.voices[pool.cursor];
    pool.cursor = (pool.cursor + 1) % pool.voices.length;

    if (player.currentTime > 0.005) {
      player.seekTo(0).then(() => player.play()).catch(() => {});
    } else {
      player.play();
    }
  } catch {
    // Never interrupt UI interactions if audio fails
  }
}

// Primary SFX: Digital Crown (sliders/rulers) + Pro Magnetic Crown Snap (buttons/tabs)
export async function playCrownTick(): Promise<void> {
  return playSFX('digital_crown');
}

export async function playPrimaryTap(): Promise<void> {
  return playSFX('magnetic_snap');
}

export async function playTabPip(): Promise<void> {
  return playSFX('magnetic_snap');
}

export async function playSecondaryTap(): Promise<void> {
  return playSFX('magnetic_snap');
}

export async function playMagneticSnap(): Promise<void> {
  return playSFX('magnetic_snap');
}

export async function playToggleOn(): Promise<void> {
  return playSFX('soft_pop');
}

export async function playToggleOff(): Promise<void> {
  return playSFX('switch_off');
}

export async function playSheetOpen(): Promise<void> {
  return playSFX('island_morph');
}

export async function playSheetClose(): Promise<void> {
  return playSFX('gentle_thud');
}

export async function playSetComplete(): Promise<void> {
  return playSFX('apple_chime');
}

export async function playRestTick(): Promise<void> {
  return playSFX('macos_vol_pip');
}

export async function playRestDone(): Promise<void> {
  return playSFX('airdrop_ping');
}

export async function playWorkoutComplete(): Promise<void> {
  return playSFX('zen_focus_done');
}

export async function playSoftError(): Promise<void> {
  return playSFX('soft_warning');
}
