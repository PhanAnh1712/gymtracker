import * as Notifications from 'expo-notifications';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';
import { getDatabase } from '@/database/db';

// Configure how notifications are handled when the app is in the foreground
Notifications.setNotificationHandler({
  handleNotification: async () =>
    ({
      shouldShowAlert: true,
      shouldPlaySound: true,
      shouldSetBadge: false,
      shouldShowBanner: true,
      shouldList: true,
    } as any),
});

const ID_PREFIX_WORKOUT = 'core-workout-day-';
const ID_PREFIX_REST = 'core-rest-day-';
const ID_WEEKLY_REVIEW = 'core-weekly-review';
const ID_STREAK_GUARD = 'core-streak-guard';
const ID_HYDRATION_AM = 'core-hydration-am';
const ID_HYDRATION_PM = 'core-hydration-pm';
const ID_MEASUREMENT_CHECKIN = 'core-measurement-checkin';

/**
 * Requests permission to send local notifications
 */
export async function requestNotificationPermissions(): Promise<boolean> {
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
        name: 'CORE Notifications',
        importance: Notifications.AndroidImportance.MAX,
        vibrationPattern: [0, 250, 250, 250],
        lightColor: '#38BDF8',
      });
    }

    return finalStatus === 'granted';
  } catch (error) {
    console.warn('Failed to get notification permissions:', error);
    return false;
  }
}

async function cancelByPrefixes(prefixes: string[]) {
  if (Platform.OS === 'web') return;
  try {
    const scheduled = await Notifications.getAllScheduledNotificationsAsync();
    for (const item of scheduled) {
      if (prefixes.some((p) => item.identifier.startsWith(p))) {
        await Notifications.cancelScheduledNotificationAsync(item.identifier);
      }
    }
  } catch (e) {
    console.warn('Failed to cancel notifications by prefix:', e);
  }
}

const mapToExpoDay = (ourDayIndex: number) => {
  // ourDayIndex: 0 = Mon ... 6 = Sun
  // Expo weekday: 1 = Sun, 2 = Mon ... 7 = Sat
  return ourDayIndex === 6 ? 1 : ourDayIndex + 2;
};

function getFriendlyWorkoutCopy(
  routineName: string,
  userName: string,
  dayIdx: number,
  lang: string
): { title: string; body: string } {
  const firstName = userName && userName !== 'Athlete' ? userName.split(' ').pop() || userName : '';
  const greeting = firstName ? `${firstName} ơi, ` : '';

  if (lang !== 'vi') {
    const enCopies = [
      {
        title: `Time for ${routineName}`,
        body: `Warm up for 5 minutes and crush your first working set today.`,
      },
      {
        title: `${routineName} on the schedule`,
        body: `Grab your water bottle and keep your form locked in today.`,
      },
      {
        title: `Ready for ${routineName}?`,
        body: `Just start the first set — momentum will handle the rest.`,
      },
    ];
    return enCopies[dayIdx % enCopies.length];
  }

  const viCopies = [
    {
      title: `Đến giờ tập ${routineName} rồi`,
      body: `${greeting}hôm nay là lịch ${routineName}. Khởi động kỹ 5 phút rồi vào hiệp đầu nhé!`,
    },
    {
      title: `Lịch ${routineName} hôm nay`,
      body: `${greeting}chuẩn bị bình nước và tập trung cảm nhận cơ thật tốt trong buổi ${routineName} nhé.`,
    },
    {
      title: `Bắt đầu buổi ${routineName} thôi`,
      body: `Chỉ cần hoàn thành set khởi động, phần còn lại cứ để nhịp tập dẫn dắt bạn.`,
    },
    {
      title: `Hẹn tập ${routineName}`,
      body: `${greeting}đừng quên lịch ${routineName} hôm nay. Giữ phong độ đều đặn chính là chìa khóa!`,
    },
  ];
  return viCopies[dayIdx % viCopies.length];
}

function getFriendlyRestCopy(dayIdx: number, lang: string): { title: string; body: string } {
  if (lang !== 'vi') {
    return {
      title: 'Recovery & Rest Day',
      body: 'Muscles grow when you rest. Prioritize protein, hydration, and good sleep today.',
    };
  }
  const copies = [
    {
      title: 'Ngày nghỉ phục hồi',
      body: 'Cơ bắp phát triển khi bạn nghỉ ngơi. Hôm nay nhớ ăn đủ đạm và ngủ sớm nhé!',
    },
    {
      title: 'Phục hồi chủ động',
      body: 'Hôm nay không có lịch tạ — uống đủ nước và giãn cơ nhẹ 10 phút để buổi sau sung sức hơn.',
    },
  ];
  return copies[dayIdx % copies.length];
}

/**
 * Schedules smart, personalized workout reminders based on actual weekly routines.
 * Also supports legacy signature (hour, minute, daysOfWeek).
 */
export async function scheduleWorkoutReminder(
  hour: number,
  minute: number,
  daysOfWeek?: number[],
  lang: string = 'vi'
) {
  if (Platform.OS === 'web') return;
  try {
    await cancelByPrefixes([ID_PREFIX_WORKOUT, ID_PREFIX_REST]);

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    const db = await getDatabase();
    const profile = await db.getFirstAsync<{ name: string; language: string }>(
      'SELECT name, language FROM user_profile LIMIT 1'
    );
    const activeLang = profile?.language || lang || 'vi';
    const userName = profile?.name || 'Athlete';

    const routines = await db.getAllAsync<{
      day_of_week: number;
      name: string;
      is_rest: number;
    }>('SELECT day_of_week, name, is_rest FROM routines WHERE day_of_week >= 0 AND day_of_week <= 6');

    const routineByDay: Record<number, { name: string; is_rest: number }> = {};
    routines.forEach((r) => {
      routineByDay[r.day_of_week] = { name: r.name, is_rest: r.is_rest };
    });

    const targetDays =
      daysOfWeek && daysOfWeek.length > 0 ? daysOfWeek : [0, 1, 2, 3, 4, 5, 6];

    for (const day of targetDays) {
      const expoDay = mapToExpoDay(day);
      const r = routineByDay[day];

      if (r && r.is_rest === 1) {
        // Gentle rest day check-in at 10:30 AM (or user hour if earlier)
        const copy = getFriendlyRestCopy(day, activeLang);
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX_REST}${day}`,
          content: {
            title: copy.title,
            body: copy.body,
            sound: true,
          },
          trigger: {
            type: 'calendar',
            weekday: expoDay,
            hour: Math.min(hour, 10),
            minute: 30,
            repeats: true,
          } as any,
        });
      } else {
        const routineName = r?.name || (activeLang === 'vi' ? 'tập luyện' : 'Workout');
        const copy = getFriendlyWorkoutCopy(routineName, userName, day, activeLang);
        await Notifications.scheduleNotificationAsync({
          identifier: `${ID_PREFIX_WORKOUT}${day}`,
          content: {
            title: copy.title,
            body: copy.body,
            sound: true,
          },
          trigger: {
            type: 'calendar',
            weekday: expoDay,
            hour,
            minute,
            repeats: true,
          } as any,
        });
      }
    }
  } catch (error) {
    console.warn('Failed to schedule workout reminders:', error);
  }
}

/**
 * Schedules Weekly Performance Review every Sunday at 20:00
 */
export async function scheduleWeeklyReviewNotification(enabled: boolean, lang: string = 'vi') {
  if (Platform.OS === 'web') return;
  try {
    await cancelByPrefixes([ID_WEEKLY_REVIEW]);
    if (!enabled) return;

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    const isVi = lang === 'vi';
    await Notifications.scheduleNotificationAsync({
      identifier: ID_WEEKLY_REVIEW,
      content: {
        title: isVi ? 'Tổng kết tuần tập luyện' : 'Weekly Performance Summary',
        body: isVi
          ? 'Một tuần nữa vừa khép lại! Mở CORE xem tổng khối lượng tạ và các kỷ lục bạn đã chinh phục nhé.'
          : 'Another training week wrapped up. Check your total volume and new PRs in CORE.',
        sound: true,
      },
      trigger: {
        type: 'calendar',
        weekday: 1, // Sunday
        hour: 20,
        minute: 0,
        repeats: true,
      } as any,
    });
  } catch (e) {
    console.warn('Failed to schedule weekly review:', e);
  }
}

/**
 * Schedules/Refreshes a 48-hour Streak Protection nudge from the latest completed workout
 */
export async function refreshStreakGuardNotification(
  enabled?: boolean,
  currentStreak?: number,
  lang: string = 'vi'
) {
  if (Platform.OS === 'web') return;
  try {
    await cancelByPrefixes([ID_STREAK_GUARD]);

    let isEnabled = enabled;
    if (isEnabled === undefined) {
      const saved = await AsyncStorage.getItem('streak_alerts_enabled');
      isEnabled = saved !== 'false'; // default enabled
    }
    if (!isEnabled) return;

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    let streak = currentStreak;
    let activeLang = lang;
    if (streak === undefined) {
      const db = await getDatabase();
      const profile = await db.getFirstAsync<{ streak: number; language: string }>(
        'SELECT streak, language FROM user_profile LIMIT 1'
      );
      streak = profile?.streak || 0;
      activeLang = profile?.language || lang;
    }

    const isVi = activeLang === 'vi';
    const title =
      streak > 0
        ? isVi
          ? `Giữ vững chuỗi ${streak} ngày nhé`
          : `Protect your ${streak}-day streak`
        : isVi
        ? 'Quay lại nhịp tập nào'
        : 'Time to get back in rhythm';

    const body = isVi
      ? 'Đã 2 ngày chưa thấy bạn lên tạ. Tranh thủ một buổi tập ngắn hoặc giãn cơ hôm nay để giữ nhịp nhé!'
      : 'It has been 2 days since your last session. A quick workout today keeps your momentum alive!';

    await Notifications.scheduleNotificationAsync({
      identifier: ID_STREAK_GUARD,
      content: {
        title,
        body,
        sound: true,
      },
      trigger: {
        type: 'timeInterval',
        seconds: 48 * 60 * 60, // 48 hours from now (well before 72h streak expiry)
        repeats: false,
      } as any,
    });
  } catch (e) {
    console.warn('Failed to schedule streak guard:', e);
  }
}

/**
 * Schedules daily Hydration & Nutrition nudges (10:00 AM & 15:30 PM)
 */
export async function scheduleHydrationNotifications(enabled: boolean, lang: string = 'vi') {
  if (Platform.OS === 'web') return;
  try {
    await cancelByPrefixes([ID_HYDRATION_AM, ID_HYDRATION_PM]);
    if (!enabled) return;

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    const isVi = lang === 'vi';

    await Notifications.scheduleNotificationAsync({
      identifier: ID_HYDRATION_AM,
      content: {
        title: isVi ? 'Nạp nước & Dinh dưỡng' : 'Hydration & Protein Check',
        body: isVi
          ? 'Khởi động ngày mới với một ly nước đầy và nhớ bổ sung đủ đạm cho cơ bắp phục hồi nhé.'
          : 'Start strong with a full glass of water and stay on top of your protein intake today.',
        sound: false,
      },
      trigger: {
        type: 'calendar',
        hour: 10,
        minute: 0,
        repeats: true,
      } as any,
    });

    await Notifications.scheduleNotificationAsync({
      identifier: ID_HYDRATION_PM,
      content: {
        title: isVi ? 'Uống thêm nước nhé' : 'Afternoon Hydration',
        body: isVi
          ? 'Nửa ngày rồi — bổ sung thêm nước để cơ thể đủ tỉnh táo và sung sức cho buổi tập chiều.'
          : 'Midday check-in — drink water now so you stay energized for your session.',
        sound: false,
      },
      trigger: {
        type: 'calendar',
        hour: 15,
        minute: 30,
        repeats: true,
      } as any,
    });
  } catch (e) {
    console.warn('Failed to schedule hydration notifications:', e);
  }
}

/**
 * Schedules Sunday morning Body Measurement & Weight Check-in (Sunday 08:30 AM)
 */
export async function scheduleMeasurementReminder(enabled: boolean, lang: string = 'vi') {
  if (Platform.OS === 'web') return;
  try {
    await cancelByPrefixes([ID_MEASUREMENT_CHECKIN]);
    if (!enabled) return;

    const hasPermission = await requestNotificationPermissions();
    if (!hasPermission) return;

    const isVi = lang === 'vi';
    await Notifications.scheduleNotificationAsync({
      identifier: ID_MEASUREMENT_CHECKIN,
      content: {
        title: isVi ? 'Cập nhật số đo cuối tuần' : 'Weekly Body Check-in',
        body: isVi
          ? 'Sáng cuối tuần lúc bụng đói là thời điểm chuẩn nhất để cân nặng và đo lại các vòng cơ thể trên CORE.'
          : 'Sunday morning fasting is the best time to log your weight and body measurements.',
        sound: true,
      },
      trigger: {
        type: 'calendar',
        weekday: 1, // Sunday
        hour: 8,
        minute: 30,
        repeats: true,
      } as any,
    });
  } catch (e) {
    console.warn('Failed to schedule measurement reminder:', e);
  }
}

/**
 * Synchronizes all notification channels from AsyncStorage + SQLite
 */
export async function syncAllNotifications(lang: string = 'vi') {
  if (Platform.OS === 'web') return;
  try {
    const [
      remindersEnabled,
      reminderTime,
      weeklyEnabled,
      streakEnabled,
      hydrationEnabled,
      measurementEnabled,
    ] = await Promise.all([
      AsyncStorage.getItem('reminders_enabled'),
      AsyncStorage.getItem('reminder_time'),
      AsyncStorage.getItem('weekly_review_enabled'),
      AsyncStorage.getItem('streak_alerts_enabled'),
      AsyncStorage.getItem('hydration_alerts_enabled'),
      AsyncStorage.getItem('measurement_alerts_enabled'),
    ]);

    if (remindersEnabled !== 'false') {
      const timeStr = reminderTime || '18:00';
      const [hStr, mStr] = timeStr.split(':');
      const h = parseInt(hStr, 10) || 18;
      const m = parseInt(mStr, 10) || 0;
      await scheduleWorkoutReminder(h, m, [0, 1, 2, 3, 4, 5, 6], lang);
    } else {
      await cancelByPrefixes([ID_PREFIX_WORKOUT, ID_PREFIX_REST]);
    }

    await scheduleWeeklyReviewNotification(weeklyEnabled !== 'false', lang);
    await refreshStreakGuardNotification(streakEnabled !== 'false', undefined, lang);
    await scheduleHydrationNotifications(hydrationEnabled === 'true', lang);
    await scheduleMeasurementReminder(measurementEnabled === 'true', lang);
  } catch (e) {
    console.warn('Failed to sync all notifications:', e);
  }
}

/**
 * Cancels only workout/rest schedule reminders (preserves other channels if needed)
 */
export async function cancelWorkoutReminders() {
  await cancelByPrefixes([ID_PREFIX_WORKOUT, ID_PREFIX_REST]);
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
