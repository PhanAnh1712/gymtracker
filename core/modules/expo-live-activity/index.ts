import { requireNativeModule } from 'expo-modules-core';

const ExpoLiveActivityModule = requireNativeModule('ExpoLiveActivityModule');

export function startActivity(exerciseName: string, setInfo: string, durationSeconds: number) {
  try {
    ExpoLiveActivityModule.startActivity(exerciseName, setInfo, durationSeconds);
  } catch (e) {
    console.warn('Failed to start Live Activity:', e);
  }
}

export function endActivity() {
  try {
    ExpoLiveActivityModule.endActivity();
  } catch (e) {
    console.warn('Failed to end Live Activity:', e);
  }
}
