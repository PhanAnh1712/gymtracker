import * as SQLite from 'expo-sqlite';
import { getDatabase, type Routine, type Exercise } from './db';

interface PlanConfig {
  goal: string;
  experience: string;
  trainingDays: number;
  equipment: string;
  duration: number; // phút
  priorityMuscles: string;
  selectedDays?: number[];
}

type SplitType = 'ppl' | 'upper_lower' | 'full_body' | 'bro_split';

// ============================================================
// PLAN GENERATOR
// ============================================================

export async function generateWorkoutPlan(config: PlanConfig): Promise<void> {
  const db = await getDatabase();

  // Xóa plan cũ
  await db.execAsync('DELETE FROM routine_exercises');
  await db.execAsync('DELETE FROM routines');

  // Chọn kiểu split dựa trên số buổi tập
  const splitType = getSplitType(config.trainingDays, config.experience);
  
  // Tạo routines (lịch tuần)
  let splits = generateSplits(splitType, config.trainingDays);

  // Phân bổ các ngày tập thực tế theo thứ tự người dùng đã chọn
  if (config.selectedDays && config.selectedDays.length > 0) {
    const activeSplits = splits.filter(s => !s.isRest);
    const rest: DaySplit = { name: 'Rest Day', description: '', muscles: [], isRest: true };
    const customSplits: DaySplit[] = Array(7).fill(null).map(() => ({ ...rest }));
    
    // Gán các routine tập luyện không nghỉ vào các ngày tập được chọn
    config.selectedDays.forEach((dayIdx, i) => {
      if (dayIdx >= 0 && dayIdx < 7 && activeSplits[i]) {
        customSplits[dayIdx] = activeSplits[i];
      }
    });
    splits = customSplits;
  } else {
    // Logic cũ: Shift schedule so that the first workout day aligns with TODAY
    const today = new Date().getDay();
    const todayIndex = today === 0 ? 6 : today - 1; // 0=Mon, 6=Sun
    const firstWorkoutIdx = splits.findIndex(s => !s.isRest);
    if (firstWorkoutIdx !== -1) {
      const shift = (todayIndex - firstWorkoutIdx + 7) % 7;
      splits = [...splits.slice(7 - shift), ...splits.slice(0, 7 - shift)];
    }
  }

  for (let day = 0; day < 7; day++) {
    const split = splits[day];
    if (split.isRest) {
      await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 1)',
        [split.name, '', day]
      );
    } else {
      const result = await db.runAsync(
        'INSERT INTO routines (name, description, day_of_week, is_rest) VALUES (?, ?, ?, 0)',
        [split.name, split.description, day]
      );

      // Chọn bài tập cho buổi này
      const exercises = await selectExercisesForSplit(db, split.muscles, config);
      
      for (let i = 0; i < exercises.length; i++) {
        const ex = exercises[i];
        const sets = getSetsForExperience(config.experience, ex.isCompound);
        const reps = getRepsForGoal(config.goal, ex.isCompound);
        const rest = getRestSeconds(config.goal, ex.isCompound);

        await db.runAsync(
          'INSERT INTO routine_exercises (routine_id, exercise_id, order_index, sets_target, reps_target, rest_seconds) VALUES (?, ?, ?, ?, ?, ?)',
          [result.lastInsertRowId, ex.id, i, sets, reps, rest]
        );
      }
    }
  }
}

function getSplitType(days: number, experience: string): SplitType {
  if (days <= 3) return experience === 'beginner' ? 'full_body' : 'upper_lower';
  if (days === 4) return 'upper_lower';
  if (days >= 5) return 'ppl';
  return 'upper_lower';
}

interface DaySplit {
  name: string;
  description: string;
  muscles: string[];
  isRest: boolean;
}

function generateSplits(splitType: SplitType, trainingDays: number): DaySplit[] {
  const rest: DaySplit = { name: 'Rest Day', description: '', muscles: [], isRest: true };

  switch (splitType) {
    case 'ppl': {
      // Push/Pull/Legs — 5-6 ngày
      const push: DaySplit = { name: 'Push', description: 'Chest, Shoulders, Triceps', muscles: ['Chest', 'Shoulders', 'Triceps'], isRest: false };
      const pull: DaySplit = { name: 'Pull', description: 'Back, Biceps', muscles: ['Back', 'Biceps'], isRest: false };
      const legs: DaySplit = { name: 'Legs', description: 'Quads, Hamstrings, Glutes, Calves', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves'], isRest: false };

      if (trainingDays >= 6) {
        return [push, pull, legs, push, pull, legs, rest]; // Mon-Sat + Sunday rest
      }
      return [push, pull, legs, rest, push, pull, rest]; // PPL rest Push Pull rest
    }

    case 'upper_lower': {
      const upper: DaySplit = { name: 'Upper Body', description: 'Chest, Back, Shoulders, Arms', muscles: ['Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps'], isRest: false };
      const lower: DaySplit = { name: 'Lower Body', description: 'Quads, Hamstrings, Glutes, Calves, Core', muscles: ['Quads', 'Hamstrings', 'Glutes', 'Calves', 'Core'], isRest: false };

      if (trainingDays >= 4) {
        return [upper, lower, rest, upper, lower, rest, rest];
      }
      return [upper, rest, lower, rest, upper, rest, rest];
    }

    case 'full_body': {
      const fb1: DaySplit = { name: 'Full Body A', description: 'Squat Focus + Push + Pull', muscles: ['Quads', 'Chest', 'Back', 'Shoulders', 'Core'], isRest: false };
      const fb2: DaySplit = { name: 'Full Body B', description: 'Hinge Focus + Push + Pull', muscles: ['Hamstrings', 'Glutes', 'Chest', 'Back', 'Biceps', 'Triceps'], isRest: false };
      const fb3: DaySplit = { name: 'Full Body C', description: 'Balanced', muscles: ['Quads', 'Hamstrings', 'Chest', 'Back', 'Shoulders', 'Core'], isRest: false };

      if (trainingDays >= 3) {
        return [fb1, rest, fb2, rest, fb3, rest, rest];
      }
      return [fb1, rest, rest, fb2, rest, rest, rest];
    }

    default:
      return [rest, rest, rest, rest, rest, rest, rest];
  }
}

async function selectExercisesForSplit(
  db: SQLite.SQLiteDatabase,
  muscles: string[],
  config: PlanConfig
): Promise<{ id: number; name: string; isCompound: boolean }[]> {
  // Tính số bài tập dựa trên thời lượng (khoảng 5-8 phút/bài)
  const maxExercises = Math.min(Math.floor(config.duration / 7), 8);
  const selected: { id: number; name: string; isCompound: boolean }[] = [];
  
  // Lọc theo equipment
  let equipmentFilter = '';
  if (config.equipment === 'bodyweight') {
    equipmentFilter = "AND equipment = 'Bodyweight'";
  } else if (config.equipment === 'dumbbells') {
    equipmentFilter = "AND equipment IN ('Dumbbell', 'Bodyweight')";
  }
  // 'gym' = tất cả equipment

  const compoundMoves = ['Barbell Bench Press', 'Dumbbell Bench Press', 'Barbell Back Squat', 'Deadlift', 'Barbell Row', 'Overhead Press', 'Pull-Up', 'Romanian Deadlift', 'Hip Thrust', 'Leg Press', 'Close Grip Bench Press'];

  for (const muscle of muscles) {
    const exercises = await db.getAllAsync<Exercise>(
      `SELECT * FROM exercises WHERE primary_muscle = ? ${equipmentFilter} ORDER BY RANDOM()`,
      [muscle]
    );

    // Chọn 1-2 bài per muscle group
    const count = selected.length < maxExercises - 2 ? 2 : 1;
    for (let i = 0; i < Math.min(count, exercises.length); i++) {
      if (selected.length >= maxExercises) break;
      const ex = exercises[i];
      if (ex.id && !selected.find(s => s.id === ex.id)) {
        selected.push({
          id: ex.id,
          name: ex.name,
          isCompound: compoundMoves.includes(ex.name),
        });
      }
    }
  }

  // Sắp xếp: compound trước, isolation sau
  selected.sort((a, b) => (b.isCompound ? 1 : 0) - (a.isCompound ? 1 : 0));
  return selected;
}

function getSetsForExperience(experience: string, isCompound: boolean): number {
  switch (experience) {
    case 'beginner': return isCompound ? 3 : 2;
    case 'intermediate': return isCompound ? 4 : 3;
    case 'advanced': return isCompound ? 5 : 4;
    default: return 3;
  }
}

function getRepsForGoal(goal: string, isCompound: boolean): number {
  switch (goal) {
    case 'strength': return isCompound ? 5 : 8;
    case 'muscle': return isCompound ? 8 : 12;
    case 'endurance': return isCompound ? 12 : 15;
    case 'weight_loss': return isCompound ? 10 : 15;
    default: return 10;
  }
}

function getRestSeconds(goal: string, isCompound: boolean): number {
  switch (goal) {
    case 'strength': return isCompound ? 180 : 120;
    case 'muscle': return isCompound ? 120 : 90;
    case 'endurance': return isCompound ? 60 : 45;
    case 'weight_loss': return isCompound ? 90 : 60;
    default: return 90;
  }
}
