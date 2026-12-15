/**
 * CORE Luxury Procedural Micro-SFX Engine (expo-audio)
 * 12 pure additive-sine 16-bit PCM 44.1kHz WAV assets with zero latency caching.
 * Mixes cleanly with background gym music and respects iOS silent switch.
 */
import { Platform } from 'react-native';
import { createAudioPlayer, setAudioModeAsync, type AudioPlayer } from 'expo-audio';

export type SfxKey =
  | 'crown_tick'
  | 'primary_thock'
  | 'tab_glass_pip'
  | 'toggle_on'
  | 'toggle_off'
  | 'sheet_open'
  | 'sheet_close'
  | 'rest_tick'
  | 'set_complete'
  | 'rest_done'
  | 'workout_success'
  | 'soft_error';

const SFX_SOURCES: Record<SfxKey, number> = {
  crown_tick: require('../../assets/sfx/crown_tick.wav'),
  primary_thock: require('../../assets/sfx/primary_thock.wav'),
  tab_glass_pip: require('../../assets/sfx/tab_glass_pip.wav'),
  toggle_on: require('../../assets/sfx/toggle_on.wav'),
  toggle_off: require('../../assets/sfx/toggle_off.wav'),
  sheet_open: require('../../assets/sfx/sheet_open.wav'),
  sheet_close: require('../../assets/sfx/sheet_close.wav'),
  rest_tick: require('../../assets/sfx/rest_tick.wav'),
  set_complete: require('../../assets/sfx/set_complete.wav'),
  rest_done: require('../../assets/sfx/rest_done.wav'),
  workout_success: require('../../assets/sfx/workout_success.wav'),
  soft_error: require('../../assets/sfx/soft_error.wav'),
};

// Map legacy sound names used across existing screens to the new luxury SFX kit
const LEGACY_ALIAS: Record<string, SfxKey> = {
  success: 'workout_success',
  bading_success: 'set_complete',
  beew_expand: 'sheet_open',
  beew_collapse: 'sheet_close',
  dingdoo_skip: 'sheet_close',
  bop_high: 'rest_tick',
  bam_error: 'soft_error',
  tap: 'primary_thock',
  click: 'primary_thock',
  tick: 'crown_tick',
  error: 'soft_error',
  warning: 'soft_error',
  pr: 'workout_success',
  complete: 'set_complete',
  rest_complete: 'rest_done',
};

const playerCache: Partial<Record<SfxKey, AudioPlayer>> = {};
let audioInitialized = false;
let sfxEnabled = true;

export function setSfxEnabled(enabled: boolean) {
  sfxEnabled = enabled;
}

export async function initAudio(): Promise<void> {
  if (audioInitialized || Platform.OS === 'web') return;
  audioInitialized = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: false,
      interruptionMode: 'mixWithOthers',
    });
    // Pre-warm the 4 most frequent tactile SFX so first tap has 0ms latency
    (['crown_tick', 'primary_thock', 'tab_glass_pip', 'set_complete'] as SfxKey[]).forEach((key) => {
      if (!playerCache[key]) {
        playerCache[key] = createAudioPlayer(SFX_SOURCES[key]);
      }
    });
  } catch {
    // Non-fatal on simulators / restricted audio environments
  }
}

function getOrCreatePlayer(key: SfxKey): AudioPlayer | null {
  if (Platform.OS === 'web') return null;
  try {
    if (!playerCache[key]) {
      playerCache[key] = createAudioPlayer(SFX_SOURCES[key]);
    }
    return playerCache[key] || null;
  } catch {
    return null;
  }
}

export async function playSFX(name?: string): Promise<void> {
  if (!sfxEnabled || !name || Platform.OS === 'web') return;
  if (!audioInitialized) {
    initAudio().catch(() => {});
  }
  const key = (name in SFX_SOURCES ? name : LEGACY_ALIAS[name]) as SfxKey | undefined;
  if (!key) return;

  try {
    const player = getOrCreatePlayer(key);
    if (!player) return;
    player.seekTo(0).catch(() => {});
    player.play();
  } catch {
    // Never interrupt UI interactions if audio fails
  }
}

export async function playCrownTick(): Promise<void> {
  return playSFX('crown_tick');
}

export async function playPrimaryTap(): Promise<void> {
  return playSFX('primary_thock');
}

export async function playSecondaryTap(): Promise<void> {
  return playSFX('tab_glass_pip');
}

export async function playTabPip(): Promise<void> {
  return playSFX('tab_glass_pip');
}

export async function playToggleOn(): Promise<void> {
  return playSFX('toggle_on');
}

export async function playToggleOff(): Promise<void> {
  return playSFX('toggle_off');
}

export async function playSheetOpen(): Promise<void> {
  return playSFX('sheet_open');
}

export async function playSheetClose(): Promise<void> {
  return playSFX('sheet_close');
}

export async function playSetComplete(): Promise<void> {
  return playSFX('set_complete');
}

export async function playRestTick(): Promise<void> {
  return playSFX('rest_tick');
}

export async function playRestDone(): Promise<void> {
  return playSFX('rest_done');
}

export async function playWorkoutComplete(): Promise<void> {
  return playSFX('workout_success');
}

export async function playSoftError(): Promise<void> {
  return playSFX('soft_error');
}
