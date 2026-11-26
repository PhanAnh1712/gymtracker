/**
 * Audio / SFX utility module.
 * SFX sound effects have been disabled per design requirements.
 * Functions remain as non-blocking no-ops to ensure backwards compatibility.
 */

export async function initAudio(): Promise<void> {
  // SFX disabled
}

export async function playSFX(_name?: string): Promise<void> {
  // SFX disabled
}

export async function playPrimaryTap(): Promise<void> {
  // SFX disabled
}

export async function playSecondaryTap(): Promise<void> {
  // SFX disabled
}

export async function playWorkoutComplete(): Promise<void> {
  // SFX disabled
}
