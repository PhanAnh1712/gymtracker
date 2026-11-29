import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { requireOptionalNativeModule } from 'expo';
import type { LiveActivity, LiveActivityFactory, UserInteractionEvent } from 'expo-widgets';
import type { WorkoutLiveActivityProps } from './WorkoutLiveActivityWidget';

const DEEP_LINK_URL = 'core://active-workout';

let cachedFactory: LiveActivityFactory<WorkoutLiveActivityProps> | null = null;
let currentActivity: LiveActivity<WorkoutLiveActivityProps> | null = null;
let activitySessionGeneration = 0;

/**
 * Returns true ONLY on iOS standalone / development builds that embed the
 * compiled ExpoWidgets native module & WidgetKit extension (`Core.ipa`).
 * Returns false inside Expo Go (`storeClient`), Android, or Web so the app never crashes.
 */
export function isNativeLiveActivitySupported(): boolean {
  if (Platform.OS !== 'ios') return false;
  if (Constants.executionEnvironment === 'storeClient') return false;
  try {
    return Boolean(requireOptionalNativeModule('ExpoWidgets'));
  } catch {
    return false;
  }
}

function getFactory(): LiveActivityFactory<WorkoutLiveActivityProps> | null {
  if (!isNativeLiveActivitySupported()) return null;
  if (cachedFactory) return cachedFactory;

  try {
    // Lazy-require so Expo Go never evaluates requireNativeModule('ExpoWidgets')
    const mod = require('./WorkoutLiveActivityWidget') as {
      CoreWorkoutLiveActivity: LiveActivityFactory<WorkoutLiveActivityProps>;
    };
    cachedFactory = mod.CoreWorkoutLiveActivity;
    return cachedFactory;
  } catch (err) {
    console.warn('[LiveActivity] Failed to load WorkoutLiveActivityWidget:', err);
    return null;
  }
}

/**
 * Starts or updates the single active iOS Live Activity on Lock Screen & Dynamic Island.
 */
export async function startOrUpdateNativeLiveActivity(
  props: WorkoutLiveActivityProps
): Promise<boolean> {
  const factory = getFactory();
  if (!factory) return false;

  const gen = activitySessionGeneration;
  try {
    if (!currentActivity) {
      const existing = factory.getInstances();
      if (existing.length > 0) {
        currentActivity = existing[0];
        for (let i = 1; i < existing.length; i++) {
          existing[i].end('immediate').catch(() => {});
        }
      }
    }

    if (gen !== activitySessionGeneration) return false;

    if (currentActivity) {
      try {
        await currentActivity.update(props);
        return true;
      } catch {
        currentActivity = null;
      }
    }

    if (gen !== activitySessionGeneration) return false;
    currentActivity = factory.start(props, DEEP_LINK_URL);
    return true;
  } catch (err) {
    console.warn('[LiveActivity] Failed to start/update native Live Activity:', err);
    return false;
  }
}

/**
 * Immediately ends all active Core workout Live Activities on iOS Lock Screen & Dynamic Island.
 */
export async function endNativeLiveActivity(): Promise<void> {
  activitySessionGeneration += 1;
  const factory = getFactory();
  if (!factory) return;

  try {
    const inst = currentActivity;
    currentActivity = null;
    if (inst) {
      await inst.end('immediate').catch(() => {});
    }
    const remaining = factory.getInstances();
    await Promise.all(remaining.map((item) => item.end('immediate').catch(() => {})));
  } catch (err) {
    console.warn('[LiveActivity] Failed to end native Live Activity:', err);
  }
}

/**
 * Subscribes to interactive SwiftUI Button presses from Lock Screen / Dynamic Island
 * (`rest_add_15s`, `rest_skip`, `complete_set`).
 */
export function subscribeNativeLiveActivityInteractions(
  onTargetPress: (target: string) => void
): () => void {
  if (!isNativeLiveActivitySupported()) {
    return () => {};
  }

  try {
    const widgetsMod = require('expo-widgets') as {
      addUserInteractionListener: (
        listener: (event: UserInteractionEvent) => void
      ) => { remove: () => void };
    };
    const sub = widgetsMod.addUserInteractionListener((event) => {
      if (event?.target) {
        onTargetPress(event.target);
      }
    });
    return () => {
      try {
        sub.remove();
      } catch {}
    };
  } catch (err) {
    console.warn('[LiveActivity] Failed to subscribe to interactions:', err);
    return () => {};
  }
}
