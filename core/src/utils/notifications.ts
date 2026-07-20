import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

// Configure how notifications are handled when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
    shouldShowBanner: true,
    shouldList: true,
  } as any),
});

/**
 * Requests permission to send local notifications
 */
export async function requestNotificationPermissions() {
  if (Platform.OS === 'web') return false;
  try {
    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;
    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync({
        ios: {
          allowAlert: true,
          allowBadge: true,
          allowSound: true,
          allowCriticalAlerts: true,
        },
      });
      finalStatus = status;
    }
    
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync('default', {
        name: 'default',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#FF231F7C',
      });
    }

    return finalStatus === 'granted';
  } catch (error) {
    console.warn('Failed to get notification permissions:', error);
    return false;
  }
}

/**
 * Schedules daily reminder reminders for specified workout days
 * @param hour Hour of the day (0-23)
 * @param minute Minute of the hour (0-59)
 * @param daysOfWeek Array of workout days (0 = Monday, 6 = Sunday)
 */
export async function scheduleWorkoutReminder(
  hour: number,
  minute: number,
  daysOfWeek: number[]
) {
  if (Platform.OS === 'web') return;
  try {
    // 1. Clear any previously scheduled reminders to prevent duplicates
    await Notifications.cancelAllScheduledNotificationsAsync();

    // 2. Check/Request permissions
    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    // 3. Map our day indices (0 = Mon, 6 = Sun) to Expo day indices (1 = Sun, 2 = Mon, ..., 7 = Sat)
    const mapToExpoDay = (ourDayIndex: number) => {
      if (ourDayIndex === 6) return 1; // Sun -> 1
      return ourDayIndex + 2; // Mon (0) -> 2, Tue (1) -> 3, etc.
    };

    // 4. Schedule notification for each day
    for (const day of daysOfWeek) {
      const expoDay = mapToExpoDay(day);
      await Notifications.scheduleNotificationAsync({
        content: {
          title: "Kỷ luật tập luyện",
          body: "Đã đến giờ thực hiện buổi tập. Mở CORE để ghi nhận hiệu suất hôm nay.",
          sound: true,
          channelId: 'default',
        },
        trigger: {
          type: 'calendar',
          weekday: expoDay,
          hour: hour,
          minute: minute,
          repeats: true,
        } as any,
      });
    }
  } catch (error) {
    console.warn('Failed to schedule notifications:', error);
  }
}

/**
 * Cancels all scheduled reminder notifications
 */
export async function cancelAllReminders() {
  if (Platform.OS === 'web') return;
  try {
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch (error) {
    console.warn('Failed to cancel notifications:', error);
  }
}
