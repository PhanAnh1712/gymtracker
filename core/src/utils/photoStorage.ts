import { Platform } from 'react-native';
import * as FileSystem from 'expo-file-system/legacy';

/**
 * Copies a temporary camera/gallery URI into persistent app document storage
 * so workout memory photos and avatars survive cache evictions on iOS/Android.
 */
export async function persistWorkoutPhoto(
  sourceUri: string,
  tag?: string | number
): Promise<string> {
  if (Platform.OS === 'web' || !sourceUri || !FileSystem.documentDirectory) {
    return sourceUri;
  }

  // Already inside permanent app documents directory
  if (sourceUri.startsWith(FileSystem.documentDirectory)) {
    return sourceUri;
  }

  try {
    const photosDir = `${FileSystem.documentDirectory}workout_photos/`;
    await FileSystem.makeDirectoryAsync(photosDir, { intermediates: true });

    const cleanPath = sourceUri.split('?')[0].split('#')[0];
    const extMatch = cleanPath.match(/\.([a-zA-Z0-9]{2,5})$/);
    const ext = extMatch ? extMatch[1].toLowerCase() : 'jpg';
    const safeTag = String(tag ?? 'session').replace(/[^a-zA-Z0-9_-]/g, '');
    const destUri = `${photosDir}photo_${safeTag}_${Date.now()}.${ext}`;

    await FileSystem.copyAsync({
      from: sourceUri,
      to: destUri,
    });

    return destUri;
  } catch (err) {
    console.warn('persistWorkoutPhoto fallback to sourceUri:', err);
    return sourceUri;
  }
}
