import type * as SQLite from 'expo-sqlite';
import type { Exercise } from '@/database/db';

export type OnboardingGoal = 'muscle' | 'strength' | 'weight_loss' | 'stay_fit';
export type OnboardingExperience = 'beginner' | 'intermediate' | 'advanced';
export type OnboardingEnvironment = 'gym' | 'home_dumbbells' | 'home_bodyweight';
export type JointLimitation = 'lower_back' | 'shoulder' | 'knee' | 'wrist';

export interface OnboardingPlanInput {
  goal: OnboardingGoal;
  experience: OnboardingExperience;
  environments: OnboardingEnvironment[]; // 1..2 selected environments
  frequency: number; // 2..6
  selectedDays: number[]; // 0 = Mon .. 6 = Sun
  durationMinutes: number; // 30 | 45 | 60 | 75
  priorityMuscles: string[]; // up to 4 e.g. ['Chest', 'Back', 'Shoulders', 'Biceps']
  limitations: JointLimitation[];
  autoGenerateExercises: boolean;
}

export interface PlanMetricsPreview {
  exerciseCount: number;
  setsText: string;
  repsText: string;
  restSeconds: number;
}

export function getPlanMetricsPreview(
  input: Pick<OnboardingPlanInput, 'goal' | 'experience' | 'durationMinutes'>
): PlanMetricsPreview {
  let exerciseCount = 5;
  if (input.durationMinutes <= 30) {
    exerciseCount = input.experience === 'beginner' ? 3 : 4;
  } else if (input.durationMinutes <= 45) {
    exerciseCount = input.experience === 'beginner' ? 4 : 5;
  } else if (input.durationMinutes <= 60) {
    exerciseCount = input.experience === 'beginner' ? 5 : 6;
  } else {
    exerciseCount = input.experience === 'advanced' ? 7 : 6;
  }

  if (input.goal === 'strength') {
    return {
      exerciseCount,
      setsText: input.experience === 'beginner' ? '3 hiệp' : '4 hiệp',
      repsText: '5–6 reps',
      restSeconds: 135,
    };
  }
  if (input.goal === 'muscle') {
    return {
      exerciseCount,
      setsText: input.experience === 'beginner' ? '3 hiệp' : '3–4 hiệp',
      repsText: '8–12 reps',
      restSeconds: 90,
    };
  }
  if (input.goal === 'weight_loss') {
    return {
      exerciseCount,
      setsText: '3 hiệp',
      repsText: '12–15 reps',
      restSeconds: 60,
    };
  }
  return {
    exerciseCount,
    setsText: '3 hiệp',
    repsText: '12–15 reps',
    restSeconds: 50,
  };
}

interface DaySplitBlueprint {
  name: string;
  description: string;
  slots: string[]; // Ordered muscle slots (compound first, isolation last)
}

export function getRecommendedSplitSummary(frequency: number): {
  splitName: string;
  splitSubtitle: string;
  blueprints: DaySplitBlueprint[];
} {
  switch (frequency) {
    case 2:
      return {
        splitName: 'Full Body × 2',
        splitSubtitle: 'Kích hoạt toàn thân tối ưu cho lịch 2 buổi/tuần',
        blueprints: [
          {
            name: 'Full Body A',
            description: 'Toàn thân trọng tâm Đẩy & Đùi trước',
            slots: ['Chest', 'Back', 'Quads', 'Shoulders', 'Biceps', 'Abs'],
          },
          {
            name: 'Full Body B',
            description: 'Toàn thân trọng tâm Kéo & Đùi sau - Mông',
            slots: ['Back', 'Hamstrings', 'Chest', 'Glutes', 'Triceps', 'Abs'],
          },
        ],
      };
    case 3:
      return {
        splitName: 'Push · Pull · Legs (hoặc Full Body 3x)',
        splitSubtitle: 'Cân bằng hoàn hảo giữa khối lượng tập và thời gian phục hồi',
        blueprints: [
          {
            name: 'Push',
            description: 'Ngực, Vai & Tay sau',
            slots: ['Chest', 'Chest', 'Shoulders', 'Shoulders', 'Triceps', 'Triceps'],
          },
          {
            name: 'Pull',
            description: 'Lưng xô, Lưng trên & Tay trước',
            slots: ['Back', 'Back', 'Back', 'Biceps', 'Biceps', 'Forearms'],
          },
          {
            name: 'Legs',
            description: 'Đùi trước, Đùi sau, Mông & Bụng',
            slots: ['Quads', 'Hamstrings', 'Glutes', 'Quads', 'Calves', 'Abs'],
          },
        ],
      };
    case 4:
      return {
        splitName: 'Upper / Lower × 2',
        splitSubtitle: 'Tần suất chuẩn khoa học: mỗi nhóm cơ được kích thích 2 lần/tuần',
        blueprints: [
          {
            name: 'Upper Body',
            description: 'Thân trên: Trọng tâm Ngực, Lưng xô & Vai',
            slots: ['Chest', 'Back', 'Shoulders', 'Back', 'Triceps', 'Biceps'],
          },
          {
            name: 'Lower Body',
            description: 'Thân dưới: Đùi trước, Đùi sau, Mông & Core',
            slots: ['Quads', 'Hamstrings', 'Glutes', 'Quads', 'Calves', 'Abs'],
          },
          {
            name: 'Upper Body',
            description: 'Thân trên: Đa góc độ Vai, Lưng dày & Tay',
            slots: ['Back', 'Chest', 'Shoulders', 'Chest', 'Biceps', 'Triceps'],
          },
          {
            name: 'Lower Body',
            description: 'Thân dưới: Chuỗi cơ sau, Mông & Bụng',
            slots: ['Hamstrings', 'Quads', 'Glutes', 'Hamstrings', 'Calves', 'Abs'],
          },
        ],
      };
    case 5:
      return {
        splitName: 'Push · Pull · Legs + Upper · Lower',
        splitSubtitle: 'Lịch lai hiệu suất cao cho người tập nghiêm túc 5 buổi/tuần',
        blueprints: [
          {
            name: 'Push',
            description: 'Ngực, Vai & Tay sau',
            slots: ['Chest', 'Chest', 'Shoulders', 'Shoulders', 'Triceps', 'Triceps'],
          },
          {
            name: 'Pull',
            description: 'Lưng xô & Tay trước',
            slots: ['Back', 'Back', 'Back', 'Biceps', 'Biceps', 'Abs'],
          },
          {
            name: 'Legs',
            description: 'Chân, Mông & Bắp chuối',
            slots: ['Quads', 'Hamstrings', 'Glutes', 'Quads', 'Calves', 'Abs'],
          },
          {
            name: 'Upper Body',
            description: 'Thân trên tổng hợp',
            slots: ['Chest', 'Back', 'Shoulders', 'Back', 'Biceps', 'Triceps'],
          },
          {
            name: 'Lower Body',
            description: 'Thân dưới & Core',
            slots: ['Hamstrings', 'Quads', 'Glutes', 'Calves', 'Abs', 'Abs'],
          },
        ],
      };
    case 6:
    default:
      return {
        splitName: 'Push · Pull · Legs × 2',
        splitSubtitle: 'Tối đa hóa khối lượng cơ bắp với chu kỳ lặp lại 2 lần/tuần',
        blueprints: [
          {
            name: 'Push',
            description: 'Đẩy A: Ngực giữa, Vai trước & Tay sau',
            slots: ['Chest', 'Chest', 'Shoulders', 'Shoulders', 'Triceps', 'Triceps'],
          },
          {
            name: 'Pull',
            description: 'Kéo A: Độ rộng xô & Tay trước',
            slots: ['Back', 'Back', 'Back', 'Biceps', 'Biceps', 'Forearms'],
          },
          {
            name: 'Legs',
            description: 'Chân A: Trọng tâm Đùi trước & Mông',
            slots: ['Quads', 'Quads', 'Hamstrings', 'Glutes', 'Calves', 'Abs'],
          },
          {
            name: 'Push',
            description: 'Đẩy B: Ngực trên, Vai ngang & Tay sau',
            slots: ['Chest', 'Shoulders', 'Chest', 'Shoulders', 'Triceps', 'Triceps'],
          },
          {
            name: 'Pull',
            description: 'Kéo B: Độ dày lưng giữa & Tay trước',
            slots: ['Back', 'Back', 'Shoulders', 'Biceps', 'Biceps', 'Abs'],
          },
          {
            name: 'Legs',
            description: 'Chân B: Trọng tâm Đùi sau, Mông & Core',
            slots: ['Hamstrings', 'Glutes', 'Quads', 'Hamstrings', 'Calves', 'Abs'],
          },
        ],
      };
  }
}

function isEquipmentAllowedForSingle(equipmentRaw: string, env: OnboardingEnvironment): boolean {
  const eq = (equipmentRaw || '').toLowerCase();
  if (env === 'home_bodyweight') {
    return (
      eq === 'bodyweight' ||
      eq === 'body weight' ||
      eq === 'none' ||
      eq === '' ||
      eq.includes('assisted')
    );
  }
  if (env === 'home_dumbbells') {
    return (
      eq.includes('dumbbell') ||
      eq === 'bodyweight' ||
      eq === 'body weight' ||
      eq.includes('band') ||
      eq.includes('kettlebell') ||
      eq === 'none' ||
      eq === ''
    );
  }
  return true;
}

function isEquipmentAllowed(equipmentRaw: string, environments: OnboardingEnvironment[]): boolean {
  const activeEnvs: OnboardingEnvironment[] = environments.length > 0 ? environments : ['gym'];
  return activeEnvs.some((env) => isEquipmentAllowedForSingle(equipmentRaw, env));
}

function isSafeForLimitations(ex: Exercise, limitations: JointLimitation[]): boolean {
  if (!limitations.length) return true;
  const name = (ex.name || '').toLowerCase();
  const eq = (ex.equipment || '').toLowerCase();

  if (limitations.includes('lower_back')) {
    if (
      (name.includes('deadlift') && !name.includes('dumbbell')) ||
      name.includes('good morning') ||
      (name.includes('bent over') && eq.includes('barbell')) ||
      name.includes('hyperextension')
    ) {
      return false;
    }
  }

  if (limitations.includes('shoulder')) {
    if (
      name.includes('upright row') ||
      name.includes('behind the neck') ||
      (name.includes('dip') && ex.primary_muscle === 'Chest') ||
      name.includes('arnold press')
    ) {
      return false;
    }
  }

  if (limitations.includes('knee')) {
    if (
      name.includes('jump') ||
      name.includes('pistol') ||
      name.includes('sissy') ||
      name.includes('leg extension')
    ) {
      return false;
    }
  }

  if (limitations.includes('wrist')) {
    if (
      (name.includes('curl') && eq.includes('barbell') && !name.includes('ez')) ||
      name.includes('front squat') ||
      name.includes('handstand')
    ) {
      return false;
    }
  }

  return true;
}

function scoreExercisePriority(
  ex: Exercise,
  slotIndex: number,
  environments: OnboardingEnvironment[],
  priorityMuscles: string[]
): number {
  const name = (ex.name || '').toLowerCase();
  const eq = (ex.equipment || '').toLowerCase();
  let score = 0;

  // Compound movements should appear earlier in the workout
  const isCompound =
    name.includes('bench press') ||
    name.includes('squat') ||
    name.includes('deadlift') ||
    name.includes('row') ||
    name.includes('pull-up') ||
    name.includes('pull up') ||
    name.includes('pulldown') ||
    name.includes('shoulder press') ||
    name.includes('overhead press') ||
    name.includes('incline') ||
    name.includes('leg press') ||
    name.includes('lunge') ||
    name.includes('hip thrust') ||
    name.includes('push-up') ||
    name.includes('push up') ||
    name.includes('dip');

  if (slotIndex < 3 && isCompound) score += 25;
  if (slotIndex >= 3 && !isCompound) score += 12;

  // Prefer reliable staple equipment
  if (eq.includes('barbell') || eq.includes('dumbbell') || eq.includes('cable') || eq.includes('leverage')) {
    score += 8;
  }

  // Hybrid Gym + Home mode slightly favors versatile free-weight / bodyweight staples
  if (environments.length > 1 && (eq.includes('dumbbell') || eq.includes('bodyweight') || eq === 'body weight')) {
    score += 5;
  }

  if (matchesPriorityMuscle(ex.primary_muscle, priorityMuscles)) {
    score += 6;
  }

  return score;
}

function matchesMuscleSlot(exMuscle: string, slot: string): boolean {
  const m = (exMuscle || '').toLowerCase();
  const s = slot.toLowerCase();
  if (m === s) return true;
  if (s === 'quads' || s === 'hamstrings' || s === 'glutes' || s === 'calves') {
    return m === s || m === 'legs';
  }
  if (s === 'arms') {
    return m === 'biceps' || m === 'triceps' || m === 'forearms';
  }
  if (s === 'biceps' || s === 'triceps') {
    return m === s || m === 'arms';
  }
  if (s === 'abs') {
    return m === 'abs' || m === 'core';
  }
  return m.includes(s);
}

function matchesPriorityMuscle(exMuscle: string, priorities: string[]): boolean {
  if (!priorities.length) return false;
  const m = (exMuscle || '').toLowerCase();
  return priorities.some((p) => {
    const pl = p.toLowerCase();
    if (pl === 'arms') return m === 'biceps' || m === 'triceps' || m === 'arms';
    if (pl === 'legs') return m === 'quads' || m === 'hamstrings' || m === 'glutes' || m === 'legs' || m === 'calves';
    if (pl === 'abs') return m === 'abs' || m === 'core';
    if (pl === 'biceps' || pl === 'triceps') return m === pl || m === 'arms';
    if (pl === 'quads' || pl === 'hamstrings' || pl === 'glutes' || pl === 'calves') {
      return m === pl || m === 'legs';
    }
    return m.includes(pl);
  });
}

export async function buildPersonalizedWeeklyPlan(
  db: SQLite.SQLiteDatabase,
  input: OnboardingPlanInput
): Promise<void> {
  const dayNames = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
  const sortedSelectedDays = [...input.selectedDays].sort((a, b) => a - b);
  const { blueprints } = getRecommendedSplitSummary(input.frequency);

  const activeEnvs: OnboardingEnvironment[] = input.environments.length > 0 ? input.environments : ['gym'];
  const allExercises = await db.getAllAsync<Exercise>('SELECT * FROM exercises');
  const safePool = allExercises.filter(
    (ex) => isEquipmentAllowed(ex.equipment, activeEnvs) && isSafeForLimitations(ex, input.limitations)
  );
  const effectivePool =
    safePool.length >= 12
      ? safePool
      : allExercises.filter((ex) => isEquipmentAllowed(ex.equipment, activeEnvs));

  // Exercise count per workout based on session duration & experience
  const metrics = getPlanMetricsPreview(input);
  const exerciseCount = metrics.exerciseCount;

  // Base sets, reps, and rest based on goal & experience
  let baseSets = 3;
  let baseReps = 10;
  let baseRest = 90;

  if (input.goal === 'strength') {
    baseSets = input.experience === 'beginner' ? 3 : 4;
    baseReps = 6;
    baseRest = 135;
  } else if (input.goal === 'muscle') {
    baseSets = input.experience === 'beginner' ? 3 : 4;
    baseReps = 10;
    baseRest = 90;
  } else if (input.goal === 'weight_loss') {
    baseSets = 3;
    baseReps = 13;
    baseRest = 60;
  } else {
    baseSets = 3;
    baseReps = 15;
    baseRest = 50;
  }

  // Track globally used exercises across the week to keep variety high
  const weeklyUsageCount = new Map<number, number>();

  for (let dayIdx = 0; dayIdx < 7; dayIdx++) {
    const activeSlotIdx = sortedSelectedDays.indexOf(dayIdx);

    if (activeSlotIdx === -1) {
      await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 1)',
        [dayNames[dayIdx], 'Nghỉ ngơi & Phục hồi cơ bắp', dayIdx]
      );
      continue;
    }

    const bp = blueprints[activeSlotIdx % blueprints.length];

    if (!input.autoGenerateExercises || effectivePool.length === 0) {
      await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
        [bp.name, bp.description, dayIdx]
      );
      continue;
    }

    const routineResult = await db.runAsync(
      'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
      [bp.name, bp.description, dayIdx]
    );
    const routineId = routineResult.lastInsertRowId;

    // Build slots list (cycle through priority muscles if present, injecting extra slots where needed)
    const targetSlots = [...bp.slots];
    if (input.priorityMuscles.length > 0 && targetSlots.length >= 2) {
      const rotatedPriority =
        input.priorityMuscles[(activeSlotIdx + 1) % input.priorityMuscles.length];
      if (!targetSlots.slice(0, exerciseCount).some((s) => matchesMuscleSlot(rotatedPriority, s))) {
        targetSlots[Math.min(exerciseCount - 1, targetSlots.length - 1)] = rotatedPriority;
      }
    }
    let extraIdx = activeSlotIdx;
    while (targetSlots.length < exerciseCount) {
      const fallbackPriority =
        input.priorityMuscles.length > 0
          ? input.priorityMuscles[extraIdx % input.priorityMuscles.length]
          : bp.slots[extraIdx % bp.slots.length] || 'Abs';
      targetSlots.push(fallbackPriority);
      extraIdx++;
    }

    const chosenExercises: Exercise[] = [];
    const chosenIds = new Set<number>();

    for (let sIdx = 0; sIdx < exerciseCount; sIdx++) {
      const slotMuscle = targetSlots[sIdx];
      let candidates = effectivePool.filter(
        (ex) => !chosenIds.has(ex.id!) && matchesMuscleSlot(ex.primary_muscle, slotMuscle)
      );

      if (candidates.length === 0) {
        candidates = effectivePool.filter((ex) => !chosenIds.has(ex.id!));
      }
      if (candidates.length === 0) break;

      // Rank candidates: prefer unused this week + compound first + priority affinity
      candidates.sort((a, b) => {
        const usagePenaltyA = (weeklyUsageCount.get(a.id!) || 0) * 18;
        const usagePenaltyB = (weeklyUsageCount.get(b.id!) || 0) * 18;
        const scoreA =
          scoreExercisePriority(a, sIdx, activeEnvs, input.priorityMuscles) - usagePenaltyA;
        const scoreB =
          scoreExercisePriority(b, sIdx, activeEnvs, input.priorityMuscles) - usagePenaltyB;
        return scoreB - scoreA;
      });

      // Pick from top 3 candidates for natural variety without sacrificing exercise quality
      const topSlice = candidates.slice(0, Math.min(3, candidates.length));
      const picked = topSlice[sIdx % topSlice.length];

      chosenExercises.push(picked);
      chosenIds.add(picked.id!);
      weeklyUsageCount.set(picked.id!, (weeklyUsageCount.get(picked.id!) || 0) + 1);
    }

    // Reorder so priority muscles get prime focus right after main opener if applicable
    for (let orderIdx = 0; orderIdx < chosenExercises.length; orderIdx++) {
      const ex = chosenExercises[orderIdx];
      const isTimed = ex.measure_type === 'time';
      const isPriority = matchesPriorityMuscle(ex.primary_muscle, input.priorityMuscles);

      let setsTarget = baseSets;
      if (isPriority && input.experience !== 'beginner') {
        setsTarget = Math.min(5, baseSets + 1);
      } else if (orderIdx >= 4 && baseSets >= 4) {
        setsTarget = 3; // Isolation finishers stay crisp at 3 sets
      }

      const repsTarget = isTimed ? 45 : baseReps;
      const restSeconds = orderIdx === 0 && input.goal === 'strength' ? 150 : baseRest;

      await db.runAsync(
        `INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [routineId, ex.id!, orderIdx, setsTarget, repsTarget, restSeconds]
      );
    }
  }
}
