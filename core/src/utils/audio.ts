import { Audio } from 'expo-av';

const sfxRequires: Record<string, any> = {
  bloop_low: require('../../assets/sounds/sfx_bloop_low.mp3'),
  bop_high: require('../../assets/sounds/sfx_bop_high.mp3'),
  clack_mechanical: require('../../assets/sounds/sfx_clack_mechanical.mp3'),
  bam_error: require('../../assets/sounds/sfx_bam_error.mp3'),
  bading_success: require('../../assets/sounds/sfx_bading_success.mp3'),
  dingdong_timer_end: require('../../assets/sounds/sfx_dingdong_timer_end.mp3'),
  badading_celebration: require('../../assets/sounds/sfx_badading_celebration.mp3'),
  boop_subtle: require('../../assets/sounds/sfx_boop_subtle.mp3'),
  thump_countdown: require('../../assets/sounds/sfx_thump_countdown.mp3'),
  ding_long: require('../../assets/sounds/sfx_ding_long.mp3'),
  badum_welcome: require('../../assets/sounds/sfx_badum_welcome.mp3'),
  badoo_swipe: require('../../assets/sounds/sfx_badoo_swipe.mp3'),
  beew_expand: require('../../assets/sounds/sfx_beew_expand.mp3'),
  retro_achievement: require('../../assets/sounds/sfx_retro_achievement.mp3'),
  dingdoo_skip: require('../../assets/sounds/sfx_dingdoo_skip.mp3'),
};

const sfxSounds: Record<string, Audio.Sound | null> = {
  bloop_low: null,
  bop_high: null,
  clack_mechanical: null,
  bam_error: null,
  bading_success: null,
  dingdong_timer_end: null,
  badading_celebration: null,
  boop_subtle: null,
  thump_countdown: null,
  ding_long: null,
  badum_welcome: null,
  badoo_swipe: null,
  beew_expand: null,
  retro_achievement: null,
  dingdoo_skip: null,
};

// Tracks playing state to prevent overlapping same sounds
const playingStates: Record<string, boolean> = {};

/**
 * Initializes and preloads the audio files in memory to ensure instant playback (0ms latency).
 */
export async function initAudio() {
  try {
    // 1. Set global audio configurations for fast response and background permissions
    await Audio.setAudioModeAsync({
      playsInSilentModeIOS: false,
      staysActiveInBackground: false,
      playThroughEarpieceAndroid: false,
    });

    // 2. Preload all SFX in parallel
    const preloadPromises = Object.keys(sfxRequires).map(async (key) => {
      try {
        if (!sfxSounds[key]) {
          const { sound } = await Audio.Sound.createAsync(
            sfxRequires[key],
            { shouldPlay: false, volume: 0.5 }
          );
          sfxSounds[key] = sound;
          sound.setOnPlaybackStatusUpdate((status) => {
            if (status.isLoaded) {
              playingStates[key] = status.isPlaying;
            }
          });
        }
      } catch (err) {
        console.warn(`Failed to preload SFX ${key}:`, err);
      }
    });

    await Promise.all(preloadPromises);
  } catch (error) {
    console.warn('Failed to pre-load audio assets:', error);
  }
}

/**
 * Plays a specific sound effect instantly using the preloaded sound cache.
 */
export async function playSFX(name: string) {
  try {
    // Stop all other playing sounds to prevent overlap
    for (const key of Object.keys(sfxSounds)) {
      if (key !== name && sfxSounds[key] && playingStates[key]) {
        sfxSounds[key]!.stopAsync().catch(() => {});
        playingStates[key] = false;
      }
    }

    const sound = sfxSounds[name];
    if (sound) {
      // replayAsync resets position to 0 and plays instantly
      await sound.replayAsync();
    } else {
      // Fallback if initAudio wasn't completed yet
      const req = sfxRequires[name];
      if (req) {
        const { sound: newSound } = await Audio.Sound.createAsync(req, { shouldPlay: true, volume: 0.5 });
        sfxSounds[name] = newSound;
        newSound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded) {
            playingStates[name] = status.isPlaying;
          }
        });
      }
    }
  } catch (error) {
    console.warn(`Failed to play SFX ${name}:`, error);
  }
}

// Backwards compatibility functions to avoid breaking other files immediately
export async function playPrimaryTap() {
  await playSFX('bloop_low');
}

export async function playSecondaryTap() {
  await playSFX('bop_high');
}

export async function playWorkoutComplete() {
  await playSFX('badading_celebration');
}
