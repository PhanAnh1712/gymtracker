import * as SQLite from 'expo-sqlite';
import { calculateLevel } from '../utils/levelSystem';
import exercisesData from '../../assets/exercises-dataset/exercises.json';
import { getExerciseMedia } from '../constants/exerciseMedia';

export interface WorkoutEvaluationMetrics {
  totalWorkouts: number;
  totalVolume: number;
  totalSets: number;
  totalPRs: number;
  currentStreak: number;
  hasPhoto: boolean;
  hasNote: boolean;
}

// ============================================================
// TYPES
// ============================================================

export interface Exercise {
  id?: number;
  name: string;
  primary_muscle: string;
  secondary_muscles: string;
  equipment: string;
  difficulty: string;
  instructions: string;
  common_mistakes: string;
  easier_variation: string;
  harder_variation: string;
  alternatives: string;
  image_url: string;
  measure_type: string;
}

export interface Routine {
  id?: number;
  name: string;
  description: string;
  day_of_week: number; // 0=Mon, 1=Tue, ..., 6=Sun
  is_rest: number;
}

export interface RoutineExercise {
  id?: number;
  routine_id: number;
  exercise_id: number;
  order_index: number;
  sets_target: number;
  reps_target: number;
  rest_seconds: number;
}

export interface WorkoutSession {
  id?: number;
  routine_id: number | null;
  name: string;
  start_time: string;
  end_time: string | null;
  status: string; // active, completed, cancelled
  total_volume: number;
  total_sets: number;
  total_reps: number;
  xp_earned: number;
  fatigue_rating: number | null;
  notes: string | null;
}

export interface SetLog {
  id?: number;
  session_id: number;
  exercise_id: number;
  set_number: number;
  weight: number;
  reps: number;
  completed: number;
  rest_time: number;
  rpe: number | null;
}

export interface UserProfile {
  id?: number;
  name: string;
  athlete_title?: string;
  goal: string;
  experience_level: string;
  height: number;
  weight: number;
  age: number;
  gender: string;
  training_days_per_week: number;
  training_environment: string;
  equipment: string;
  preferred_duration: number;
  priority_muscles: string;
  onboarding_completed: number;
  level: number;
  xp: number;
  streak: number;
  last_workout_date: string | null;
  created_at: string;
  avatar_uri: string | null;
  language: string;
  freeze_days_available?: number;
  last_freeze_grant_month?: string | null;
  total_workouts?: number;
}

export interface Quest {
  id?: number;
  title: string;
  description: string;
  type: string; // daily, weekly
  target: number;
  progress: number;
  xp_reward: number;
  completed: number;
  expires_at: string;
  created_at: string;
}

export interface Badge {
  id?: number;
  name: string;
  description: string;
  icon: string;
  unlocked: number;
  unlocked_at: string | null;
}

export interface PersonalRecord {
  id?: number;
  exercise_id: number;
  exercise_name: string;
  weight: number;
  reps: number;
  date: string;
  previous_weight: number | null;
  previous_reps: number | null;
}

export interface BodyMetric {
  id?: number;
  date: string;
  body_weight: number | null;
  chest: number | null;
  waist: number | null;
  hips: number | null;
  arms: number | null;
  legs: number | null;
}

export interface BodyMeasurement {
  id?: number;
  chest?: number | null;
  waist?: number | null;
  hips?: number | null;
  biceps?: number | null;
  thigh?: number | null;
  foot_length?: number | null;
  foot_width?: number | null;
  calf?: number | null;
  shoulders?: number | null;
  weight?: number | null;
  logged_at: string;
  notes?: string | null;
}

// ============================================================
// DATABASE INSTANCE
// ============================================================

let databaseInstance: SQLite.SQLiteDatabase | null = null;
let databaseInitPromise: Promise<SQLite.SQLiteDatabase> | null = null;

export async function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (databaseInstance) return databaseInstance;
  if (databaseInitPromise) return databaseInitPromise;

  databaseInitPromise = (async () => {
    try {
      const db = await SQLite.openDatabaseAsync('core.db');
  
  await db.execAsync(`
    PRAGMA foreign_keys = ON;
    
    CREATE TABLE IF NOT EXISTS exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      primary_muscle TEXT NOT NULL,
      secondary_muscles TEXT DEFAULT '',
      equipment TEXT NOT NULL,
      difficulty TEXT DEFAULT 'intermediate',
      instructions TEXT DEFAULT '',
      common_mistakes TEXT DEFAULT '',
      easier_variation TEXT DEFAULT '',
      harder_variation TEXT DEFAULT '',
      alternatives TEXT DEFAULT '',
      image_url TEXT DEFAULT '',
      measure_type TEXT DEFAULT 'reps'
    );

    CREATE TABLE IF NOT EXISTS routines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      description TEXT DEFAULT '',
      day_of_week INTEGER NOT NULL,
      is_rest INTEGER DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS routine_exercises (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      routine_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      order_index INTEGER NOT NULL,
      sets_target INTEGER DEFAULT 3,
      reps_target INTEGER DEFAULT 10,
      rest_seconds INTEGER DEFAULT 90,
      FOREIGN KEY (routine_id) REFERENCES routines(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS workout_sessions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      routine_id INTEGER,
      name TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT,
      status TEXT DEFAULT 'active',
      total_volume REAL DEFAULT 0,
      total_sets INTEGER DEFAULT 0,
      total_reps INTEGER DEFAULT 0,
      xp_earned INTEGER DEFAULT 0,
      fatigue_rating INTEGER,
      notes TEXT,
      local_date TEXT,
      timezone TEXT,
      FOREIGN KEY (routine_id) REFERENCES routines(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS set_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      session_id INTEGER NOT NULL,
      exercise_id INTEGER NOT NULL,
      set_number INTEGER NOT NULL,
      weight REAL DEFAULT 0,
      reps INTEGER DEFAULT 0,
      completed INTEGER DEFAULT 0,
      rest_time INTEGER DEFAULT 0,
      rpe INTEGER,
      FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS user_profile (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT DEFAULT 'Athlete',
      goal TEXT DEFAULT '',
      experience_level TEXT DEFAULT '',
      height REAL DEFAULT 0,
      weight REAL DEFAULT 0,
      age INTEGER DEFAULT 0,
      gender TEXT DEFAULT '',
      training_days_per_week INTEGER DEFAULT 4,
      training_environment TEXT DEFAULT 'gym',
      equipment TEXT DEFAULT '',
      preferred_duration INTEGER DEFAULT 60,
      priority_muscles TEXT DEFAULT '',
      onboarding_completed INTEGER DEFAULT 0,
      level INTEGER DEFAULT 1,
      xp INTEGER DEFAULT 0,
      streak INTEGER DEFAULT 0,
      last_workout_date TEXT,
      created_at TEXT DEFAULT (datetime('now')),
      avatar_uri TEXT,
      athlete_title TEXT DEFAULT 'Tập Thể Hình',
      language TEXT DEFAULT 'vi',
      freeze_days_available INTEGER DEFAULT 2,
      last_freeze_grant_month TEXT
    );

    CREATE TABLE IF NOT EXISTS quests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT DEFAULT '',
      type TEXT DEFAULT 'daily',
      target INTEGER DEFAULT 1,
      progress INTEGER DEFAULT 0,
      xp_reward INTEGER DEFAULT 40,
      completed INTEGER DEFAULT 0,
      expires_at TEXT NOT NULL,
      created_at TEXT DEFAULT (datetime('now'))
    );

    CREATE TABLE IF NOT EXISTS badges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT UNIQUE NOT NULL,
      description TEXT DEFAULT '',
      icon TEXT DEFAULT 'award',
      unlocked INTEGER DEFAULT 0,
      unlocked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS user_milestones (
      milestone_id TEXT PRIMARY KEY,
      progress REAL DEFAULT 0,
      is_unlocked INTEGER DEFAULT 0,
      unlocked_at TEXT
    );

    CREATE TABLE IF NOT EXISTS workout_session_unlocks (
      session_id INTEGER,
      unlock_type TEXT,
      unlock_id TEXT,
      PRIMARY KEY (session_id, unlock_type, unlock_id),
      FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS weight_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      weight REAL NOT NULL,
      logged_at TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS personal_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      exercise_id INTEGER NOT NULL,
      exercise_name TEXT NOT NULL,
      weight REAL NOT NULL,
      reps INTEGER NOT NULL,
      date TEXT NOT NULL,
      previous_weight REAL,
      previous_reps INTEGER,
      FOREIGN KEY (exercise_id) REFERENCES exercises(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS daily_steps (
      date TEXT PRIMARY KEY,
      steps INTEGER NOT NULL DEFAULT 0,
      goal INTEGER NOT NULL DEFAULT 8000,
      updated_at TEXT NOT NULL
    );
  `);

  // Migrate or create new water/calorie tables if schema mismatch exists
  try {
    await db.execAsync("SELECT amount FROM water_logs LIMIT 1");
  } catch (e) {
    try {
      await db.execAsync("DROP TABLE IF EXISTS water_logs;");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS water_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          amount INTEGER NOT NULL,
          logged_at TEXT NOT NULL
        );
      `);
    } catch (innerErr) {
      console.warn("Failed migrating water_logs:", innerErr);
    }
  }

  try {
    await db.execAsync("SELECT calories FROM calorie_logs LIMIT 1");
  } catch (e) {
    try {
      await db.execAsync("DROP TABLE IF EXISTS calorie_logs;");
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS calorie_logs (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          calories INTEGER NOT NULL,
          category TEXT NOT NULL,
          logged_at TEXT NOT NULL
        );
      `);
    } catch (innerErr) {
      console.warn("Failed migrating calorie_logs:", innerErr);
    }
  }

  // Migration: Add columns if they don't exist
  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN avatar_uri TEXT");
  } catch (e) { /* Ignore if already exists */ }
  
  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN language TEXT DEFAULT 'vi'");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN freeze_days_available INTEGER DEFAULT 2");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN athlete_title TEXT DEFAULT 'Tập Thể Hình'");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN unit TEXT DEFAULT 'kg'");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("UPDATE user_profile SET athlete_title = 'Tập Thể Hình' WHERE athlete_title = 'Hybrid Athlete' OR athlete_title IS NULL");
  } catch (e) { /* Ignore */ }

  try {
    await db.execAsync("ALTER TABLE user_profile ADD COLUMN last_freeze_grant_month TEXT");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE exercises ADD COLUMN image_url TEXT DEFAULT ''");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE exercises ADD COLUMN measure_type TEXT DEFAULT 'reps'");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE workout_sessions ADD COLUMN photo_uri TEXT");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE workout_sessions ADD COLUMN local_date TEXT");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync("ALTER TABLE workout_sessions ADD COLUMN timezone TEXT");
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS workout_session_unlocks (
        session_id INTEGER,
        unlock_type TEXT,
        unlock_id TEXT,
        PRIMARY KEY (session_id, unlock_type, unlock_id),
        FOREIGN KEY (session_id) REFERENCES workout_sessions(id) ON DELETE CASCADE
      )
    `);
  } catch (e) { /* Ignore if already exists */ }

  try {
    await db.execAsync(`
      CREATE TABLE IF NOT EXISTS body_measurements (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        chest REAL,
        waist REAL,
        hips REAL,
        biceps REAL,
        thigh REAL,
        foot_length REAL,
        foot_width REAL,
        calf REAL,
        shoulders REAL,
        weight REAL,
        logged_at TEXT NOT NULL,
        notes TEXT
      )
    `);
  } catch (e) { /* Ignore */ }

  try {
    await db.execAsync("ALTER TABLE body_measurements ADD COLUMN foot_length REAL");
  } catch (e) { /* Ignore if exists */ }

  try {
    await db.execAsync("ALTER TABLE body_measurements ADD COLUMN foot_width REAL");
  } catch (e) { /* Ignore if exists */ }

  try {
    await db.execAsync("ALTER TABLE body_measurements ADD COLUMN calf REAL");
  } catch (e) { /* Ignore if exists */ }

  try {
    await db.execAsync("ALTER TABLE body_measurements ADD COLUMN shoulders REAL");
  } catch (e) { /* Ignore if exists */ }



  // Seed user profile nếu chưa có
  const profileCount = await db.getFirstAsync<{ count: number }>('SELECT COUNT(*) as count FROM user_profile');
  if (profileCount && profileCount.count === 0) {
    await db.runAsync("INSERT INTO user_profile (name, language) VALUES ('Athlete', 'vi')");
  }

  // Seed exercises nếu chưa có hoặc chứa data cũ hoặc chưa đủ số lượng 1,323 bài
  let needsCleanSeed = false;
  try {
    // Nếu có bài tập cũ thì cần dọn sạch
    const oldEx = await db.getFirstAsync<{ count: number }>(
      "SELECT COUNT(*) as count FROM exercises WHERE image_url = '' OR image_url IS NULL OR image_url = 'barbell_bench_press' OR image_url = 'dumbbell_bench_press' OR image_url = 'push_up' OR image_url NOT LIKE '%/%' OR instructions NOT LIKE '%\"vi\":%' OR instructions LIKE '%\"vi\":\"\"%'"
    );
    if (oldEx && oldEx.count > 0) {
      needsCleanSeed = true;
    }
    const countCheck = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM exercises");
    if (!countCheck || countCheck.count !== 1325) {
      needsCleanSeed = true;
    }
    const plankCheck = await db.getFirstAsync<{ measure_type: string }>("SELECT measure_type FROM exercises WHERE name = 'Plank'");
    if (plankCheck && plankCheck.measure_type === 'reps') {
      needsCleanSeed = true;
    }
  } catch (e) {
    needsCleanSeed = true;
  }

  if (needsCleanSeed) {
    console.log('Force cleaning and re-seeding exercises...');
    try {
      await db.execAsync('PRAGMA foreign_keys = OFF;');
      await db.execAsync('DELETE FROM exercises;');
      await db.execAsync("DELETE FROM sqlite_sequence WHERE name='exercises';");
      await db.execAsync('PRAGMA foreign_keys = ON;');
      await seedExercises(db);
    } catch (e) {
      console.error('Error during clean re-seed:', e);
    }
  }

  // Always seed badges to allow auto-upgrades/migrations to 60+ badges
  await seedWeightLogs(db);
  try {
    await seedBadges(db);
  } catch (badgeErr) {
    console.warn('seedBadges non-fatal error:', badgeErr);
  }

      databaseInstance = db;
      return db;
    } catch (err) {
      databaseInitPromise = null;
      throw err;
    }
  })();

  return databaseInitPromise;
}

// ============================================================
// SEED DATA
// ============================================================

const TARGET_TO_MUSCLE_MAP: Record<string, string> = {
  'abs': 'Abs',
  'quads': 'Quads',
  'lats': 'Back',
  'calves': 'Calves',
  'pectorals': 'Chest',
  'glutes': 'Glutes',
  'hamstrings': 'Hamstrings',
  'adductors': 'Legs',
  'triceps': 'Triceps',
  'cardiovascular system': 'Cardio',
  'spine': 'Back',
  'upper back': 'Back',
  'biceps': 'Biceps',
  'delts': 'Shoulders',
  'forearms': 'Forearms',
  'traps': 'Back',
  'serratus anterior': 'Chest',
  'abductors': 'Legs',
  'levator scapulae': 'Neck'
};

function formatExerciseName(str: string): string {
  if (!str) return '';
  return str
    .split(' ')
    .map(word => {
      if (word.includes('-')) {
        return word.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join('-');
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(' ');
}

async function seedExercises(db: SQLite.SQLiteDatabase) {
  console.log('Seeding exercises dataset...');
  
  await db.execAsync('BEGIN TRANSACTION;');
  
  try {
    for (const ex of exercisesData as any[]) {
      // Chỉ seed các bài có hình ảnh/gif tương ứng
      if (!getExerciseMedia(ex.id)) {
        continue;
      }
      const formattedName = formatExerciseName(ex.name);
      
      const primaryMuscle = TARGET_TO_MUSCLE_MAP[ex.target.toLowerCase()] || 
        (ex.body_part ? ex.body_part.charAt(0).toUpperCase() + ex.body_part.slice(1) : 'General');
        
      const secondaryMuscles = ex.secondary_muscles && Array.isArray(ex.secondary_muscles)
        ? ex.secondary_muscles.map((m: string) => m.charAt(0).toUpperCase() + m.slice(1)).join(', ')
        : '';
        
      const equipment = ex.equipment
        ? (ex.equipment === 'body weight' ? 'Bodyweight' : ex.equipment.charAt(0).toUpperCase() + ex.equipment.slice(1))
        : 'Bodyweight';
        
      // Prepare instructions JSON string (both English and Vietnamese)
      const enInstr = ex.instruction_steps && Array.isArray(ex.instruction_steps.en) ? ex.instruction_steps.en.join('\n') : '';
      const viInstr = ex.instruction_steps && Array.isArray(ex.instruction_steps.vi) ? ex.instruction_steps.vi.join('\n') : '';
      const instructions = JSON.stringify({ en: enInstr, vi: viInstr });

      // Prepare common_mistakes JSON string (both English and Vietnamese)
      const enMistakes = ex.common_mistakes && Array.isArray(ex.common_mistakes.en) ? ex.common_mistakes.en.join('\n') : '';
      const viMistakes = ex.common_mistakes && Array.isArray(ex.common_mistakes.vi) ? ex.common_mistakes.vi.join('\n') : '';
      const mistakes = JSON.stringify({ en: enMistakes, vi: viMistakes });
      
      // Check if exercise already exists
      const existing = await db.getFirstAsync<{ id: number }>('SELECT id FROM exercises WHERE name = ?', [formattedName]);
      
      let measureType = 'reps';
      const nameLower = formattedName.toLowerCase();
      if (ex.category === 'cardio' || 
          nameLower.includes('plank') || 
          nameLower.includes('hold') || 
          nameLower.includes('hang') || 
          nameLower.includes('carry') || 
          nameLower.includes('stretch') ||
          nameLower === 'bear crawl') {
        measureType = 'time';
      }

      if (existing) {
        await db.runAsync(
          'UPDATE exercises SET primary_muscle = ?, secondary_muscles = ?, equipment = ?, instructions = ?, common_mistakes = ?, image_url = ?, measure_type = ? WHERE id = ?',
          [primaryMuscle, secondaryMuscles, equipment, instructions, mistakes, ex.id, measureType, existing.id]
        );
      } else {
        await db.runAsync(
          'INSERT INTO exercises (name, primary_muscle, secondary_muscles, equipment, difficulty, instructions, common_mistakes, image_url, measure_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
          [formattedName, primaryMuscle, secondaryMuscles, equipment, 'intermediate', instructions, mistakes, ex.id, measureType]
        );
      }
    }
    
    await db.execAsync('COMMIT;');
    console.log('Successfully seeded exercises!');
  } catch (error) {
    await db.execAsync('ROLLBACK;');
    console.error('Failed to seed exercises dataset:', error);
  }
}

async function seedBadges(db: SQLite.SQLiteDatabase) {
  try {
    const badges = [
    { name: 'Nhập Hội', description: 'Hoàn thành buổi tập đầu tiên. Chào mừng tới đấu trường!', icon: 'play' },
    { name: 'Thử lửa', description: 'Hoàn thành 3 buổi tập. Bắt đầu nóng máy rồi đấy.', icon: 'dumbbell' },
    { name: 'Khởi đầu 5 sao', description: 'Hoàn thành 5 buổi tập. Đã qua giai đoạn bỡ ngỡ.', icon: 'dumbbell' },
    { name: 'Perfect Ten', description: 'Hoàn thành 10 buổi tập. Cơ thể bắt đầu có biến chuyển.', icon: 'dumbbell' },
    { name: 'Khách quen', description: 'Hoàn thành 15 buổi tập. Lịch sinh hoạt mới đã vào form.', icon: 'dumbbell' },
    { name: 'Chiến binh tập sự', description: 'Hoàn thành 20 buổi tập. Kiên trì là chìa khóa.', icon: 'dumbbell' },
    { name: 'Silver Gym Rat', description: 'Hoàn thành 25 buổi tập. Bạn đã là một phần của phòng gym.', icon: 'star' },
    { name: 'Chiến binh thực thụ', description: 'Hoàn thành 30 buổi tập. Nhìn gương xem, nét căng!', icon: 'star' },
    { name: 'Người sắt tập sự', description: 'Hoàn thành 35 buổi tập. Sức bền đang tăng vọt.', icon: 'star' },
    { name: 'Hộ vệ thép', description: 'Hoàn thành 40 buổi tập. Cơ bắp đã cứng cáp hơn hẳn.', icon: 'star' },
    { name: 'Không thể cản phá', description: 'Hoàn thành 45 buổi tập. Tạ nặng giờ chỉ là muỗi.', icon: 'star' },
    { name: 'Iron Mind', description: 'Hoàn thành 50 buổi tập. Ý chí của bạn đã được tôi luyện qua sắt.', icon: 'shield' },
    { name: 'Nhà cách mạng thể chất', description: 'Hoàn thành 60 buổi tập. Phiên bản mới của chính bạn.', icon: 'shield' },
    { name: 'Đại sứ phòng tập', description: 'Hoàn thành 70 buổi tập. Tập như đi làm, đều như vắt chanh.', icon: 'shield' },
    { name: 'Iron Will', description: 'Hoàn thành 75 buổi tập. Kỷ luật thép đánh bại sự lười biếng.', icon: 'shield' },
    { name: 'Thợ săn tạ', description: 'Hoàn thành 80 buổi tập. Mùi sắt thép là mùi hương yêu thích.', icon: 'shield' },
    { name: 'Vượt giới hạn', description: 'Hoàn thành 90 buổi tập. Không gì có thể khiến bạn bỏ cuộc.', icon: 'shield' },
    { name: 'Centurion Athlete', description: 'Hoàn thành 100 buổi tập. Đạt mốc 3 chữ số đầu tiên. Đẳng cấp!', icon: 'trophy' },
    { name: 'Hiệp sĩ thép', description: 'Hoàn thành 110 buổi tập. Bạn đã trở thành tấm gương sáng.', icon: 'trophy' },
    { name: 'Nhà giả kim cơ bắp', description: 'Hoàn thành 120 buổi tập. Biến mồ hôi thành cơ bắp.', icon: 'trophy' },
    { name: 'Kẻ độc hành', description: 'Hoàn thành 130 buổi tập. Lặng lẽ rèn luyện để tỏa sáng.', icon: 'trophy' },
    { name: 'Đấu sĩ phòng gym', description: 'Hoàn thành 140 buổi tập. Sàn tập là sàn đấu của bạn.', icon: 'trophy' },
    { name: 'Platinum Legend', description: 'Hoàn thành 150 buổi tập. Huy hiệu huyền thoại dành cho kẻ kiên trì.', icon: 'trophy' },
    { name: 'Tông đồ của Sắt', description: 'Hoàn thành 175 buổi tập. Lòng tin tuyệt đối vào con đường rèn luyện.', icon: 'trophy' },
    { name: 'Titan of the Gym', description: 'Hoàn thành 200 buổi tập. Kẻ thống trị phòng gym tối thượng.', icon: 'trophy' },
    { name: 'Bén lửa', description: 'Tập 2 ngày liên tiếp. Lửa bắt đầu bén.', icon: 'flame' },
    { name: 'Consistency Rookie', description: 'Tập 3 ngày liên tiếp. Đang trên đà hưng phấn.', icon: 'flame' },
    { name: 'Nóng máy', description: 'Tập 4 ngày liên tiếp. Máy chạy cực êm.', icon: 'flame' },
    { name: 'Five-Alarm Fire', description: 'Tập 5 ngày liên tiếp. Phòng tập đang bốc khói!', icon: 'flame' },
    { name: 'Thiêu rụi', description: 'Tập 6 ngày liên tiếp. Đốt cháy mọi calo dư thừa.', icon: 'flame' },
    { name: 'Weekly Warrior', description: 'Tập liên tục 7 ngày. Chuỗi một tuần hoàn hảo.', icon: 'shield' },
    { name: 'Bền bỉ vô song', description: 'Tập 8 ngày liên tiếp. Vượt qua giới hạn một tuần.', icon: 'shield' },
    { name: 'Ngôi sao kỷ luật', description: 'Tập 9 ngày liên tiếp. Bạn bắt đầu nghiện tập rồi.', icon: 'shield' },
    { name: 'Ngọn lửa vĩnh cửu', description: 'Tập 10 ngày liên tiếp. Sức nóng không thể dập tắt.', icon: 'shield' },
    { name: 'Người giữ lửa', description: 'Tập 12 ngày liên tiếp. Kỷ luật tự giác đã thành bản năng.', icon: 'shield' },
    { name: 'Fortnight Titan', description: 'Tập 14 ngày liên tiếp. Nửa tháng rực lửa.', icon: 'sparkles' },
    { name: 'Chiến binh bền bỉ', description: 'Tập 16 ngày liên tiếp. Ý chí sắt đá không mệt mỏi.', icon: 'sparkles' },
    { name: 'Chuỗi chiến thắng', description: 'Tập 18 ngày liên tiếp. Chiến thắng sự trì trệ mỗi ngày.', icon: 'sparkles' },
    { name: 'Siêu phàm', description: 'Tập 20 ngày liên tiếp. Trạng thái thể chất đỉnh cao.', icon: 'sparkles' },
    { name: 'Consistency Builder', description: 'Tập 21 ngày liên tiếp. Thói quen thép đã được hình thành.', icon: 'sparkles' },
    { name: 'Kỷ luật vô đối', description: 'Tập 25 ngày liên tiếp. Bạn là tấm gương của phòng tập.', icon: 'sparkles' },
    { name: 'Consistency King', description: 'Tập 30 ngày liên tiếp. Đăng quang Vua Kiên Trì của phòng gym.', icon: 'crown' },
    { name: 'Unstoppable Streak', description: 'Tập 45 ngày liên tiếp. Không một thế lực nào có thể cản bạn.', icon: 'crown' },
    { name: 'Unbreakable Spirit', description: 'Tập 60 ngày liên tiếp. Tinh thần thép, cơ thể kim cương.', icon: 'crown' },
    { name: 'Olympian Devotion', description: 'Tập 90 ngày liên tiếp. Sự cống hiến ngang tầm các vị thần.', icon: 'crown' },
    { name: 'Strength Rookie', description: 'Nâng tổng sản lượng 1,000 kg. Khởi đầu của sức mạnh.', icon: 'zap' },
    { name: 'Nhấc bổng chiếc Vespa', description: 'Nâng tổng sản lượng 2,000 kg. Khỏe tương đương nhấc một chiếc xe máy.', icon: 'zap' },
    { name: 'Đại lực sĩ tập sự', description: 'Nâng tổng sản lượng 3,000 kg. Tạ nặng chỉ là thử thách nhỏ.', icon: 'zap' },
    { name: 'Ton Collector', description: 'Nâng tổng sản lượng 5,000 kg. Tích lũy được 5 tấn tạ thép.', icon: 'zap' },
    { name: 'Thách thức trọng lực', description: 'Nâng tổng sản lượng 7,500 kg. Trọng lực đang e sợ bạn.', icon: 'zap' },
    { name: 'Volume Beast', description: 'Nâng tổng sản lượng 10,000 kg. Quái vật thép gầm vang!', icon: 'zap' },
    { name: 'Nhấc bổng con voi', description: 'Nâng tổng sản lượng 15,000 kg. Sức mạnh ngang tầm một chú voi rừng.', icon: 'zap' },
    { name: 'Cơ bắp thủy lực', description: 'Nâng tổng sản lượng 20,000 kg. Nhấc tạ đều như máy nâng thủy lực.', icon: 'zap' },
    { name: 'Gravity Defier', description: 'Nâng tổng sản lượng 25,000 kg. Khinh thường lực hút của Trái Đất.', icon: 'zap' },
    { name: 'Lực sĩ hạng nặng', description: 'Nâng tổng sản lượng 35,000 kg. Một buổi tập khổng lồ.', icon: 'zap' },
    { name: 'Iron Lifter', description: 'Nâng tổng sản lượng 5,0000 kg. Đạt mốc 50 tấn sắt thép.', icon: 'shield' },
    { name: 'Siêu nhân chuyển tạ', description: 'Nâng tổng sản lượng 75,000 kg. Không ngừng khuân vác thép.', icon: 'shield' },
    { name: 'Atlas Apprentice', description: 'Nâng tổng sản lượng 100,000 kg. Đệ tử của thần nâng đỡ bầu trời.', icon: 'gem' },
    { name: 'Năng lượng nguyên tử', description: 'Nâng tổng sản lượng 150,000 kg. Sức bền khủng khiếp vô tận.', icon: 'gem' },
    { name: 'Chúa tể chuyển động', description: 'Nâng tổng sản lượng 200,000 kg. Vượt qua mọi giới hạn thông thường.', icon: 'gem' },
    { name: 'Titanium Loader', description: 'Nâng tổng sản lượng 250,000 kg. Khung xương của bạn làm bằng titan chăng?', icon: 'gem' },
    { name: 'Kẻ san bằng lối đi', description: 'Nâng tổng sản lượng 350,000 kg. Đạp đổ mọi rào cản vật lý.', icon: 'gem' },
    { name: 'Mountain Mover', description: 'Nâng tổng sản lượng 500,000 kg. Nửa triệu kg tạ - Sức mạnh dời núi lấp biển!', icon: 'trophy' },
    { name: 'Sức mạnh tinh tú', description: 'Nâng tổng sản lượng 750,000 kg. Năng lượng vũ trụ hội tụ.', icon: 'trophy' },
    { name: 'Million Ton Legend', description: 'Nâng tổng sản lượng 1,000,000 kg. Một triệu kg! Bạn chính là huyền thoại bất tử!', icon: 'infinity' },
    { name: 'Thần lực vô song', description: 'Nâng tổng sản lượng 1,500,000 kg. Sức mạnh vượt qua mọi sử sách.', icon: 'infinity' },
    { name: 'Nhấc bổng Kim Tự Tháp', description: 'Nâng tổng sản lượng 2,000,000 kg. Nâng khối lượng bằng cả một kỳ quan cổ đại.', icon: 'infinity' },
    { name: 'Bất biến trước thời gian', description: 'Nâng tổng sản lượng 2,500,000 kg. Sức mạnh vững bền như thạch anh.', icon: 'infinity' },
    { name: 'Kẻ kiến tạo lục địa', description: 'Nâng tổng sản lượng 3,000,000 kg. Dịch chuyển các mảng kiến tạo bằng tay trần.', icon: 'infinity' },
    { name: 'Thiên hà xoay chuyển', description: 'Nâng tổng sản lượng 5,000,000 kg. Mức tạ tối thượng ngang tầm lực hút hố đen.', icon: 'infinity' },
    { name: 'Khởi động nhẹ', description: 'Hoàn thành 5 hiệp tập. Bắt đầu nóng người.', icon: 'star' },
    { name: 'Set Starter', description: 'Hoàn thành 10 hiệp tập. Bước đệm đầu tiên.', icon: 'star' },
    { name: 'Bơm máu cơ bắp', description: 'Hoàn thành 25 hiệp tập. Máu đã bơm căng các thớ cơ.', icon: 'star' },
    { name: 'Fifty Sets Club', description: 'Hoàn thành 50 hiệp tập. Thành viên chính thức của câu lạc bộ hiệp tập.', icon: 'star' },
    { name: 'Cày cuốc chăm chỉ', description: 'Hoàn thành 75 hiệp tập. Không bỏ dở giữa chừng.', icon: 'star' },
    { name: 'Set Machine', description: 'Hoàn thành 100 hiệp tập. Cỗ máy đẩy tạ không biết mệt.', icon: 'sword' },
    { name: 'Hiệp tập thép', description: 'Hoàn thành 150 hiệp tập. Cơ bắp thích nghi cực nhanh.', icon: 'sword' },
    { name: 'Không ngại mệt mỏi', description: 'Hoàn thành 200 hiệp tập. Bạn coi mệt mỏi là trò đùa.', icon: 'sword' },
    { name: 'Iron Grinder', description: 'Hoàn thành 250 hiệp tập. Nghiền nát sắt thép qua từng hiệp.', icon: 'sword' },
    { name: 'Chiến binh bền vững', description: 'Hoàn thành 300 hiệp tập. Tinh thần vững như bàn thạch.', icon: 'sword' },
    { name: 'Lao động hăng say', description: 'Hoàn thành 400 hiệp tập. Đổ mồ hôi trên sàn đấu tạ.', icon: 'sword' },
    { name: 'Set Master', description: 'Hoàn thành 500 hiệp tập. Bậc thầy điều phối thể lực.', icon: 'trophy' },
    { name: 'Nguồn lực bất tận', description: 'Hoàn thành 600 hiệp tập. Hồi phục thể lực siêu tốc.', icon: 'trophy' },
    { name: 'Vượt trùng khơi tạ', description: 'Hoàn thành 700 hiệp tập. Vượt qua mọi sóng gió phòng gym.', icon: 'trophy' },
    { name: 'Ý chí kiên cường', description: 'Hoàn thành 800 hiệp tập. Ý chí không bao giờ lung lay.', icon: 'trophy' },
    { name: 'Hiệp tập thần thánh', description: 'Hoàn thành 900 hiệp tập. Tập luyện như một vị thần thực thụ.', icon: 'trophy' },
    { name: 'Grandmaster Setter', description: 'Hoàn thành 1,000 hiệp tập. Đại sư hiệp tập tối cao.', icon: 'crown' },
    { name: 'Đại lực tinh tú', description: 'Hoàn thành 1,500 hiệp tập. Sức bền sánh ngang sao trời.', icon: 'crown' },
    { name: 'Cơ bắp vĩnh cửu', description: 'Hoàn thành 2,000 hiệp tập. Thách thức sự lão hóa.', icon: 'crown' },
    { name: 'Huyền thoại hiệp tập', description: 'Hoàn thành 3,000 hiệp tập. Tên của bạn được khắc lên giá tạ.', icon: 'crown' },
    { name: 'Nóng gân cốt', description: 'Thực hiện 50 reps. Kích hoạt toàn bộ sợi cơ.', icon: 'activity' },
    { name: 'Centennial Reps', description: 'Thực hiện 100 reps. Mốc 100 cái đẩy đầu tiên.', icon: 'activity' },
    { name: 'Liên hoàn cước', description: 'Thực hiện 250 reps. Đẩy tạ nhịp nhàng liên tục.', icon: 'activity' },
    { name: 'Rep Collector', description: 'Thực hiện 500 reps. Nhà sưu tập số lần đẩy tạ.', icon: 'activity' },
    { name: 'Siêu bền bỉ', description: 'Thực hiện 750 reps. Sức chịu đựng đáng nể.', icon: 'activity' },
    { name: 'Millennial Reps', description: 'Thực hiện 1,000 reps. Mốc 1,000 lượt đẩy vĩ đại.', icon: 'sparkles' },
    { name: 'Xả cơ cuồng nhiệt', description: 'Thực hiện 1,500 reps. Đẩy cơ bắp tới giới hạn cực đại.', icon: 'sparkles' },
    { name: 'Cơn lốc đẩy tạ', description: 'Thực hiện 2,000 reps. Tốc độ và sức bền hoàn hảo.', icon: 'sparkles' },
    { name: 'Endurance Cadet', description: 'Thực hiện 2,500 reps. Học viên bền bỉ xuất sắc.', icon: 'sparkles' },
    { name: 'Không thể kiệt sức', description: 'Thực hiện 3,500 reps. Động cơ đốt trong vĩnh cửu.', icon: 'sparkles' },
    { name: 'Rep Champion', description: 'Thực hiện 5,000 reps. Nhà vô địch số lần đẩy.', icon: 'trophy' },
    { name: 'Ý chí thép nguội', description: 'Thực hiện 7,500 reps. Đẩy tạ lạnh lùng và chuẩn xác.', icon: 'trophy' },
    { name: 'Infinite Reps Club', description: 'Thực hiện 10,000 reps. Vượt mốc vạn reps đẩy. Quá dị!', icon: 'infinity' },
    { name: 'Bất tử rep', description: 'Thực hiện 15,000 reps. Các sợi cơ chịu tải vô hạn.', icon: 'infinity' },
    { name: 'Đẩy cả thế giới', description: 'Thực hiện 20,000 reps. Cánh tay đẩy phăng mọi chướng ngại.', icon: 'infinity' },
    { name: 'Lực đẩy vũ trụ', description: 'Thực hiện 30,000 reps. Lực đẩy phá vỡ vận tốc âm thanh.', icon: 'infinity' },
    { name: 'Chúa tể Reps', description: 'Thực hiện 50,000 reps. 5 vạn lượt đẩy tạ huyền thoại!', icon: 'infinity' },
    { name: 'Record Breaker', description: 'Thiết lập 1 kỷ lục cá nhân. Bạn của ngày hôm nay đã mạnh hơn hôm qua.', icon: 'target' },
    { name: 'Đà thăng tiến', description: 'Thiết lập 3 kỷ lục cá nhân. Sự tiến bộ đang tăng nhanh.', icon: 'target' },
    { name: 'PR Hunter', description: 'Thiết lập 5 kỷ lục cá nhân. Người săn tìm những giới hạn mới.', icon: 'target' },
    { name: 'Cột mốc mới', description: 'Thiết lập 8 kỷ lục cá nhân. Không ngừng nâng cấp bản thân.', icon: 'target' },
    { name: 'Limit Pusher', description: 'Thiết lập 10 kỷ lục cá nhân. Kẻ xô đổ những bức tường giới hạn.', icon: 'target' },
    { name: 'Sức mạnh bộc phát', description: 'Thiết lập 15 kỷ lục cá nhân. Thần thái của một chiến binh thực thụ.', icon: 'target' },
    { name: 'Elite Recordist', description: 'Thiết lập 20 kỷ lục cá nhân. Kỷ lục gia ưu tú của thế hệ mới.', icon: 'trophy' },
    { name: 'Kẻ thách thức nhà vô địch', description: 'Thiết lập 25 kỷ lục cá nhân. Tiệm cận đẳng cấp chuyên nghiệp.', icon: 'trophy' },
    { name: 'Legendary Pioneer', description: 'Thiết lập 30 kỷ lục cá nhân. Kẻ tiên phong mở lối đi riêng.', icon: 'trophy' },
    { name: 'Bất bại trước chính mình', description: 'Thiết lập 40 kỷ lục cá nhân. Ngày càng tiến xa hơn mong đợi.', icon: 'trophy' },
    { name: 'Hall of Fame Athlete', description: 'Thiết lập 50 kỷ lục cá nhân. Ghi danh vào Ngôi Đền Huyền Thoại của phòng gym.', icon: 'gem' },
    { name: 'Quái kiệt sức mạnh', description: 'Thiết lập 75 kỷ lục cá nhân. Mỗi buổi tập là một kỷ nguyên mới.', icon: 'gem' },
    { name: 'Độc cô cầu bại', description: 'Thiết lập 100 kỷ lục cá nhân. Một trăm lần chiến thắng chính mình!', icon: 'crown' },
    { name: 'Camera Shy', description: 'Lưu bức ảnh đầu tiên. Đánh dấu cột mốc hình thể.', icon: 'camera' },
    { name: 'Bắt góc cực nghệ', description: 'Lưu 3 bức ảnh. Bắt đầu biết chọn góc ánh sáng đẹp.', icon: 'camera' },
    { name: 'Visual Journal', description: 'Lưu 5 bức ảnh. Cuốn nhật ký hành trình bằng hình ảnh.', icon: 'camera' },
    { name: 'Căng cơ lên hình', description: 'Lưu 8 bức ảnh. Cơ bắp khi pump lên hình cực đẹp.', icon: 'camera' },
    { name: 'Memory Lane', description: 'Lưu 10 bức ảnh. Nhìn lại những ngày đầu bỡ ngỡ.', icon: 'camera' },
    { name: 'Người mẫu phòng gym', description: 'Lưu 15 bức ảnh. Body nét căng, thần thái ngút ngàn.', icon: 'camera' },
    { name: 'Gym Influencer', description: 'Lưu 20 bức ảnh. Truyền cảm hứng tập luyện cho mọi người.', icon: 'sparkles' },
    { name: 'Nhà làm phim tài liệu', description: 'Lưu 30 bức ảnh. Ghi lại từng bước chuyển mình của cơ thể.', icon: 'sparkles' },
    { name: 'Gương thần phòng tập', description: 'Lưu 40 bức ảnh. Chiếc gương phòng gym là người bạn thân thiết.', icon: 'sparkles' },
    { name: 'Đẹp không tì vết', description: 'Lưu 50 bức ảnh. Body đỉnh cao thu hút mọi ánh nhìn.', icon: 'gem' },
    { name: 'Hành trình thế kỷ', description: 'Lưu 75 bức ảnh. Kho lưu trữ khổng lồ của sự nỗ lực.', icon: 'gem' },
    { name: 'Đại sứ hình ảnh', description: 'Lưu 100 bức ảnh. Bộ sưu tập thế kỷ của một huyền thoại.', icon: 'gem' },
    { name: 'Mindful Logger', description: 'Ghi chú đầu tiên. Lắng nghe tiếng nói của cơ thể.', icon: 'brain' },
    { name: 'Học hỏi từ lỗi sai', description: 'Ghi chú 3 lần. Ghi chép để rút kinh nghiệm hiệp sau.', icon: 'brain' },
    { name: 'Thoughtful Lifter', description: 'Ghi chú 5 lần. Người tập luyện có chiều sâu và tư duy.', icon: 'brain' },
    { name: 'Khoa học thể thao', description: 'Ghi chú 8 lần. Ghi chép thông số kỹ thuật tỉ mỉ.', icon: 'brain' },
    { name: 'Gym Philosopher', description: 'Ghi chú 10 lần. Triết lý tập luyện bắt đầu hình thành.', icon: 'brain' },
    { name: 'Kỹ sư cơ học cơ thể', description: 'Ghi chú 15 lần. Tối ưu hóa form tập qua từng dòng viết.', icon: 'brain' },
    { name: 'Detail Specialist', description: 'Ghi chú 20 lần. Chuyên gia phân tích chi tiết buổi tập.', icon: 'brain' },
    { name: 'Nhà nghiên cứu chuyển động', description: 'Ghi chú 30 lần. Thấu hiểu hoàn hảo phản hồi từ cơ bắp.', icon: 'brain' },
    { name: 'Bách khoa toàn thư tạ', description: 'Ghi chú 45 lần. Kho kiến thức tập luyện đồ sộ.', icon: 'brain' },
    { name: 'Lão sư phòng gym', description: 'Ghi chú 60 lần. Mọi kinh nghiệm xương máu đã được đúc kết.', icon: 'sparkles' },
    { name: 'Nhà hiền triết thép', description: 'Ghi chú 100 lần. Đạt tới cảnh giới tối cao của tri thức thể hình.', icon: 'sparkles' },
    { name: 'Leg Day Survivor', description: 'Tập 5 buổi chân. Sống sót qua những ngày đi không vững.', icon: 'skull' },
    { name: 'Đùi đồng vai sắt', description: 'Tập 10 buổi chân. Trụ cột cơ thể vững chắc như bê tông.', icon: 'target' },
    { name: 'Chân to gánh cả giang sơn', description: 'Tập 20 buổi chân. Sức mạnh đôi chân gánh vác mọi thử thách.', icon: 'target' },
    { name: 'Trụ cột vĩnh hằng', description: 'Tập 30 buổi chân. Bệ đỡ hoàn hảo cho một chiến binh.', icon: 'target' },
    { name: 'Pec Major Dominator', description: 'Tập 5 buổi ngực. Xây dựng khuôn ngực dày và vuông vắn.', icon: 'shield' },
    { name: 'Giáp ngực kiên cố', description: 'Tập 10 buổi ngực. Cơ ngực dày như tấm khiên bảo vệ.', icon: 'target' },
    { name: 'Thần ngực lực lưỡng', description: 'Tập 20 buổi ngực. Khuôn ngực hoàn hảo đáng mơ ước.', icon: 'target' },
    { name: 'Tấm khiên kim cương', description: 'Tập 30 buổi ngực. Độ dày và độ nét đạt mức tối đa.', icon: 'target' },
    { name: 'Wings of Steel', description: 'Tập 5 buổi lưng. Bắt đầu xòe cánh lưng xô.', icon: 'sparkles' },
    { name: 'Lưng chữ V đi vào lòng người', description: 'Tập 10 buổi lưng. Độ rộng lưng xô chữ V rõ nét.', icon: 'target' },
    { name: 'Bản đồ cơ sau', description: 'Tập 20 buổi lưng. Cơ lưng chi tiết như một tấm bản đồ địa hình.', icon: 'target' },
    { name: 'Cánh chim đại bàng', description: 'Tập 30 buổi lưng. Đôi cánh cơ lưng xô nâng tầm vóc dáng.', icon: 'target' },
    { name: 'Gun Collector', description: 'Tập 5 buổi tay. Bơm căng bắp tay trước và bắp tay sau.', icon: 'sword' },
    { name: 'Tay to hơn đầu', description: 'Tập 10 buổi tay. Chu vi bắp tay phát triển vượt bậc.', icon: 'target' },
    { name: 'Ụ pháo hai bên', description: 'Tập 20 buổi tay. Bắp tay săn chắc cuồn cuộn.', icon: 'target' },
    { name: 'Cánh tay thần sấm', description: 'Tập 30 buổi tay. Sức mạnh bộc phá từ đôi tay thép.', icon: 'target' },
    { name: 'Boulder Shoulders', description: 'Tập 5 buổi vai. Tạo độ tròn nét cho cầu vai và vai sau.', icon: 'target' },
    { name: 'Bờ vai Thái Bình Dương', description: 'Tập 10 buổi vai. Bờ vai rộng gánh vác mọi sức ép.', icon: 'target' },
    { name: 'Đại bác bả vai', description: 'Tập 20 buổi vai. Khớp vai linh hoạt và dày dặn.', icon: 'target' },
    { name: 'Đỉnh núi kiêu hãnh', description: 'Tập 30 buổi vai. Cầu vai cao rộng, cơ vai cắt nét hoàn hảo.', icon: 'target' },
    { name: 'Early Bird Lifter', description: 'Tập 5 buổi trước 7:00 AM. Thức dậy cùng bình minh thép.', icon: 'sun' },
    { name: 'Bình minh sắt', description: 'Tập 10 buổi trước 7:00 AM. Không gì cản nổi bạn thức dậy rèn luyện.', icon: 'crown' },
    { name: 'Thần tài ngủ sớm', description: 'Tập 20 buổi trước 7:00 AM. Làm chủ buổi sáng, làm chủ cuộc đời.', icon: 'crown' },
    { name: 'Cú đêm chăm chỉ', description: 'Tập 5 buổi sau 9:00 PM. Lặng lẽ tập luyện khi thế giới đang ngủ.', icon: 'moon' },
    { name: 'Bóng đêm phòng gym', description: 'Tập 10 buổi sau 9:00 PM. Kẻ canh gác phòng tạ ban đêm.', icon: 'crown' },
    { name: 'Ma quỷ phòng tạ', description: 'Tập 20 buổi sau 9:00 PM. Năng lượng bộc phát vào lúc nửa đêm.', icon: 'crown' },
    { name: 'Sunday Service', description: 'Tập 5 buổi vào ngày Chủ Nhật. Gym là thánh đường của bạn.', icon: 'coffee' },
    { name: 'Đi lễ phòng gym', description: 'Tập 10 buổi Chủ Nhật. Kỷ luật không có ngày nghỉ.', icon: 'crown' },
    { name: 'Tông đồ ngày nghỉ', description: 'Tập 20 buổi Chủ Nhật. Biến ngày nghỉ thành ngày nâng cấp bản thân.', icon: 'crown' },
    { name: 'No Skip Week', description: 'Hoàn thành 1 tuần không bỏ buổi nào. Kỷ luật thép!', icon: 'calendar' },
    { name: 'Tháng kỷ luật', description: 'Hoàn thành 4 tuần liên tiếp không bỏ buổi tập nào.', icon: 'crown' },
    { name: 'Quý vàng rực rỡ', description: 'Hoàn thành 12 tuần liên tiếp không bỏ buổi tập nào.', icon: 'crown' },
    { name: 'Đại tu cơ thể', description: 'Cập nhật chỉ số cơ thể đầu tiên. Theo dõi sát sao tiến độ.', icon: 'scale' },
    { name: 'Nhà toán học hình thể', description: 'Cập nhật chỉ số cơ thể 5 lần. Thấu hiểu các con số biến đổi.', icon: 'crown' },
    { name: 'Kiểm soát tuyệt đối', description: 'Cập nhật chỉ số cơ thể 10 lần. Làm chủ hoàn toàn quá trình tăng cơ giảm mỡ.', icon: 'crown' },
    { name: 'Độ ta không độ nàng', description: 'Complete 3 heavy dumbbell chest presses at RPE 10.', icon: 'sword' },
    { name: 'Chúa tể tạ đơn', description: 'Perform 100 sets of dumbbell exercises total.', icon: 'crown' },
    { name: 'Cơn thịnh nộ của đùi sau', description: 'Perform 100 deadlifts total.', icon: 'skull' },
    { name: 'Bắp tay bộc phá', description: 'Perform 250 arm bicep curls total.', icon: 'sword' },
    { name: 'Không xương', description: 'Log 50 stretching or mobility core sets.', icon: 'smile' },
    { name: 'Khung lưng hộ pháp', description: 'Complete 100 pullups total.', icon: 'sparkles' },
    { name: 'Trùm cuối phòng tập', description: 'Complete a workout with total volume above 20,000 kg.', icon: 'crown' },
    { name: 'Tập chay không cần tạ', description: 'Complete 50 bodyweight-only workout sessions.', icon: 'footprints' },
    { name: 'Kẻ hủy diệt calo', description: 'Burn massive fatigue points rating over 10 sessions.', icon: 'flame' },
    { name: 'Kỷ lục sinh ra là để phá', description: 'Unlock 3 PRs in a single workout session.', icon: 'gem' },
    { name: 'Chụp ảnh cúng Tổ', description: 'Save a photo memory within 1 minute of finishing workout.', icon: 'camera' },
    { name: 'Học giả phòng gym', description: 'Write a note of over 100 characters in your session.', icon: 'brain' },
    { name: 'Chiến thần cơ bụng', description: 'Perform 1000 abdominal reps total.', icon: 'shield' },
    { name: 'Đôi chân kim cương', description: 'Perform 500 barbell back squats total.', icon: 'skull' },
    { name: 'Vai rộng gánh giang sơn', description: 'Perform 300 military overhead presses total.', icon: 'target' },
    { name: 'Sức mạnh Godzilla', description: 'Lift total volume equivalent to Godzilla weight (100,000 kg).', icon: 'infinity' },
    { name: 'Không trượt phát nào', description: 'Complete every set planned for 5 workouts consecutively.', icon: 'check' },
    { name: 'Độ lỳ lợm tối thượng', description: 'Train on Sunday, write notes, and post photo in same session.', icon: 'sparkles' },
    { name: 'Lão tổ phòng tạ', description: 'Train 5 days per week for 12 consecutive weeks.', icon: 'crown' },
    { name: 'Phá đảo thế giới ảo', description: 'Unlock level 50 in athlete level progression.', icon: 'gem' },
    { name: 'Kẻ đi săn thầm lặng', description: 'Log 15 workouts without any skip or cancellation.', icon: 'shield' },
    { name: 'Sắt thép hòa tan', description: 'Accumulate a single workout duration of over 120 minutes.', icon: 'clock' }
  ];

  // 1. Get currently unlocked badge names
  const unlockedNames: string[] = [];
  try {
    const unlocked = await db.getAllAsync<{ name: string }>('SELECT name FROM badges WHERE unlocked = 1');
    if (unlocked) {
      unlocked.forEach(b => unlockedNames.push(b.name));
    }
  } catch (e) {
    // Table might not exist yet
  }

  // 2. Clear table and re-insert
  await db.execAsync('DELETE FROM badges');

  for (const badge of badges) {
    const isUnlocked = unlockedNames.includes(badge.name) ? 1 : 0;
    const unlockedAt = isUnlocked ? new Date().toISOString() : null;
    await db.runAsync(
      'INSERT OR REPLACE INTO badges (name, description, icon, unlocked, unlocked_at) VALUES (?, ?, ?, ?, ?)',
      [badge.name, badge.description, badge.icon, isUnlocked, unlockedAt]
    );
  }
  } catch (err) {
    console.warn('seedBadges error (non-fatal):', err);
  }
}

async function seedWeightLogs(db: SQLite.SQLiteDatabase) {
  // No mock weight logs seeding, start fresh
}

// ============================================================
// HELPER FUNCTIONS
// ============================================================

export async function getUserProfile(): Promise<UserProfile> {
  const db = await getDatabase();
  let profile = await db.getFirstAsync<UserProfile>('SELECT * FROM user_profile LIMIT 1');
  if (!profile) {
    const currentMonth = new Date().toISOString().substring(0, 7);
    await db.runAsync("INSERT INTO user_profile (name, language, freeze_days_available, last_freeze_grant_month) VALUES ('Athlete', 'vi', 2, ?)", [currentMonth]);
    profile = await db.getFirstAsync<UserProfile>('SELECT * FROM user_profile LIMIT 1');
  } else {
    // Auto-grant Freeze Days monthly
    const currentMonth = new Date().toISOString().substring(0, 7); // "YYYY-MM"
    if (profile.last_freeze_grant_month !== currentMonth) {
      const currentFreezes = profile.freeze_days_available !== undefined ? profile.freeze_days_available : 2;
      const newFreezes = Math.min(3, currentFreezes + 1); // grant +1, max 3
      await db.runAsync(
        'UPDATE user_profile SET freeze_days_available = ?, last_freeze_grant_month = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)',
        [newFreezes, currentMonth]
      );
      profile.freeze_days_available = newFreezes;
      profile.last_freeze_grant_month = currentMonth;
    }
  }
  return profile!;
}

export async function updateUserProfile(data: Partial<UserProfile>): Promise<void> {
  const db = await getDatabase();
  const profile = await db.getFirstAsync('SELECT id FROM user_profile LIMIT 1');
  if (!profile) {
    const keys = Object.keys(data);
    const cols = keys.join(', ');
    const placeholders = keys.map(() => '?').join(', ');
    const values = keys.map(k => (data as any)[k]);
    await db.runAsync(`INSERT INTO user_profile (${cols}) VALUES (${placeholders})`, values);
  } else {
    const keys = Object.keys(data) as (keyof UserProfile)[];
    const setClauses = keys.map(k => `${k} = ?`).join(', ');
    const values = keys.map(k => data[k]);
    await db.runAsync(`UPDATE user_profile SET ${setClauses} WHERE id = (SELECT id FROM user_profile LIMIT 1)`, values as any[]);
  }
}

export async function awardXP(amount: number): Promise<{ leveledUp: boolean; newLevel: number; newXP: number }> {
  const db = await getDatabase();
  const profile = await getUserProfile();
  const newXP = profile.xp + amount;
  const newLevel = calculateLevel(newXP);
  const leveledUp = newLevel > profile.level;

  await db.runAsync('UPDATE user_profile SET level = ?, xp = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)', [newLevel, newXP]);
  return { leveledUp, newLevel, newXP };
}

export async function updateStreak(): Promise<number> {
  const db = await getDatabase();
  const profile = await getUserProfile();
  const today = new Date();
  
  // Format as YYYY-MM-DD local
  const todayStr = `${today.getFullYear()}-${(today.getMonth() + 1).toString().padStart(2, '0')}-${today.getDate().toString().padStart(2, '0')}`;

  const availableFreezes = profile.freeze_days_available !== undefined ? profile.freeze_days_available : 2;

  if (profile.last_workout_date) {
    const lastDateStr = profile.last_workout_date;
    
    if (lastDateStr === todayStr) {
      return profile.streak; // Already trained today
    }

    const d1 = new Date(lastDateStr);
    const d2 = new Date(todayStr);
    const diffTime = d2.getTime() - d1.getTime();
    const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));

    if (diffDays === 1) {
      const newStreak = profile.streak + 1;
      await db.runAsync('UPDATE user_profile SET streak = ?, last_workout_date = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)', [newStreak, todayStr]);
      return newStreak;
    } else if (diffDays > 1) {
      const missedDays = diffDays - 1;
      if (availableFreezes >= missedDays) {
        // Protected by Freeze Days!
        const newFreezes = availableFreezes - missedDays;
        const newStreak = profile.streak + 1;
        await db.runAsync(
          'UPDATE user_profile SET streak = ?, freeze_days_available = ?, last_workout_date = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)',
          [newStreak, newFreezes, todayStr]
        );
        return newStreak;
      } else {
        // Not enough Freeze Days, streak resets
        await db.runAsync(
          'UPDATE user_profile SET streak = 1, freeze_days_available = 0, last_workout_date = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)',
          [todayStr]
        );
        return 1;
      }
    } else {
      return profile.streak;
    }
  } else {
    await db.runAsync('UPDATE user_profile SET streak = 1, last_workout_date = ? WHERE id = (SELECT id FROM user_profile LIMIT 1)', [todayStr]);
    return 1;
  }
}

const getMondayOfCurrentWeek = (): string => {
  const now = new Date();
  const day = now.getDay();
  const diff = now.getDate() - day + (day === 0 ? -6 : 1); // adjust when day is sunday
  const monday = new Date(now.setDate(diff));
  return `${monday.getFullYear()}-${(monday.getMonth() + 1).toString().padStart(2, '0')}-${monday.getDate().toString().padStart(2, '0')}`;
};

export async function completeWorkout(sessionId: number): Promise<{ xpEarned: number; milestoneXpEarned: number; leveledUp: boolean; newLevel: number; newXP: number; prs: any[]; unlockedMilestones: any[]; unlockedBadges?: any[] }> {
  const db = await getDatabase();
  const profileBefore = await getUserProfile();
  const endTime = new Date().toISOString();

  // Clean up incomplete set logs
  await db.runAsync('DELETE FROM set_logs WHERE session_id = ? AND completed = 0', [sessionId]);

  // Tính tổng volume, sets, reps
  const stats = await db.getFirstAsync<{ vol: number; sets: number; reps: number }>(
    'SELECT COALESCE(SUM(weight * reps), 0) as vol, COUNT(*) as sets, COALESCE(SUM(reps), 0) as reps FROM set_logs WHERE session_id = ? AND completed = 1',
    [sessionId]
  );

  const totalVolume = stats?.vol || 0;
  const totalSets = stats?.sets || 0;
  const totalReps = stats?.reps || 0;

  const now = new Date();
  const localDate = `${now.getFullYear()}-${(now.getMonth() + 1).toString().padStart(2, '0')}-${now.getDate().toString().padStart(2, '0')}`;
  const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || '';

  // Tính toán Kỷ lục cá nhân (PR) trong buổi tập này
  const prsCreated: any[] = [];
  try {
    const sessionExercises = await db.getAllAsync<{ exercise_id: number }>(
      'SELECT DISTINCT exercise_id FROM set_logs WHERE session_id = ? AND completed = 1',
      [sessionId]
    );

    for (const ex of sessionExercises) {
      const bestSessionSet = await db.getFirstAsync<{ weight: number; reps: number }>(
        'SELECT weight, reps FROM set_logs WHERE session_id = ? AND exercise_id = ? AND completed = 1 ORDER BY weight DESC, reps DESC LIMIT 1',
        [sessionId, ex.exercise_id]
      );

      if (bestSessionSet) {
        const exerciseInfo = await db.getFirstAsync<{ name: string }>(
          'SELECT name FROM exercises WHERE id = ?',
          [ex.exercise_id]
        );
        const exName = exerciseInfo?.name || 'Exercise';

        let historicalBest = await db.getFirstAsync<{ weight: number; reps: number }>(
          'SELECT weight, reps FROM personal_records WHERE exercise_id = ? ORDER BY weight DESC, reps DESC LIMIT 1',
          [ex.exercise_id]
        );

        if (!historicalBest) {
          historicalBest = await db.getFirstAsync<{ weight: number; reps: number }>(
            `SELECT s.weight, s.reps 
             FROM set_logs s 
             JOIN workout_sessions w ON s.session_id = w.id 
             WHERE s.exercise_id = ? AND s.completed = 1 AND s.session_id != ? 
             ORDER BY s.weight DESC, s.reps DESC LIMIT 1`,
            [ex.exercise_id, sessionId]
          );
        }

        let isNewPR = false;
        if (!historicalBest) {
          if (bestSessionSet.weight > 0 || bestSessionSet.reps > 0) {
            isNewPR = true;
          }
        } else if (
          bestSessionSet.weight > historicalBest.weight ||
          (bestSessionSet.weight === historicalBest.weight && bestSessionSet.reps > historicalBest.reps)
        ) {
          isNewPR = true;
        }

        if (isNewPR) {
          await db.runAsync(
            'INSERT INTO personal_records (exercise_id, exercise_name, weight, reps, date, previous_weight, previous_reps) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
              ex.exercise_id,
              exName,
              bestSessionSet.weight,
              bestSessionSet.reps,
              localDate,
              historicalBest ? historicalBest.weight : null,
              historicalBest ? historicalBest.reps : null
            ]
          );
          prsCreated.push({
            exercise_id: ex.exercise_id,
            exercise_name: exName,
            weight: bestSessionSet.weight,
            reps: bestSessionSet.reps,
            previous_weight: historicalBest ? historicalBest.weight : null,
            previous_reps: historicalBest ? historicalBest.reps : null
          });
        }
      }
    }
  } catch (err) {
    console.error('Error calculating personal records:', err);
  }

  // Cập nhật session với status completed trước để đếm số ngày tập trong tuần
  await db.runAsync(
    "UPDATE workout_sessions SET status = 'completed', end_time = ?, total_volume = ?, total_sets = ?, total_reps = ?, xp_earned = 0, local_date = COALESCE(local_date, ?), timezone = COALESCE(timezone, ?) WHERE id = ?",
    [endTime, totalVolume, totalSets, totalReps, localDate, timezone, sessionId]
  );

  // Cập nhật streak
  await updateStreak();

  const finalProfile = await getUserProfile();

  return {
    xpEarned: 0,
    milestoneXpEarned: 0,
    leveledUp: false,
    newLevel: finalProfile.level || 1,
    newXP: finalProfile.xp || 0,
    prs: prsCreated,
    unlockedMilestones: [],
    unlockedBadges: []
  };
}

async function updateQuestsProgress(
  db: SQLite.SQLiteDatabase,
  stats: { volume: number; sets: number; reps: number; durationMinutes: number }
): Promise<number> {
  return 0;
}


export async function generateDailyQuests(): Promise<void> {
  return;
}

export async function getTodayRoutine(): Promise<Routine | null> {
  const db = await getDatabase();
  const dayOfWeek = new Date().getDay(); // 0=Sunday
  const coreDayIndex = dayOfWeek === 0 ? 6 : dayOfWeek - 1; // Convert: 0=Mon, 6=Sun
  const routine = await db.getFirstAsync<Routine>(
    'SELECT * FROM routines WHERE day_of_week = ?',
    [coreDayIndex]
  );
  return routine || null;
}

export async function getRoutineExercises(routineId: number): Promise<(RoutineExercise & { exercise_name: string; primary_muscle: string; equipment: string; image_url: string; measure_type: string; instructions?: string })[]> {
  const db = await getDatabase();
  return db.getAllAsync<RoutineExercise & { exercise_name: string; primary_muscle: string; equipment: string; image_url: string; measure_type: string; instructions?: string }>(
    `SELECT re.*, e.name as exercise_name, e.primary_muscle, e.equipment, e.image_url, e.measure_type, e.instructions 
     FROM routine_exercises re 
     JOIN exercises e ON re.exercise_id = e.id 
     WHERE re.routine_id = ? 
     ORDER BY re.order_index ASC`,
    [routineId]
  );
}

export async function updateWorkoutSessionPhoto(sessionId: number, photoUri: string): Promise<{ xpEarned: number; leveledUp: boolean; newLevel: number; newXP: number; unlockedMilestones: any[]; unlockedBadges?: any[] }> {
  const db = await getDatabase();
  const profileBefore = await getUserProfile();
  
  // check if already has photo to avoid double XP reward
  const oldSession = await db.getFirstAsync<{ photo_uri: string | null; xp_earned: number }>(
    'SELECT photo_uri, xp_earned FROM workout_sessions WHERE id = ?',
    [sessionId]
  );
  const hadPhoto = !!(oldSession?.photo_uri && oldSession.photo_uri !== '');
  
  await db.runAsync('UPDATE workout_sessions SET photo_uri = ? WHERE id = ?', [photoUri, sessionId]);
  
  let xpAwarded = 0;
  
  if (photoUri && !hadPhoto) {
    xpAwarded = 25;
    // Update session xp_earned
    const currentXp = oldSession?.xp_earned || 0;
    await db.runAsync('UPDATE workout_sessions SET xp_earned = ? WHERE id = ?', [currentXp + xpAwarded, sessionId]);
    await awardXP(xpAwarded);
  }
  
  // Re-evaluate milestones & badges
  const milestoneResult = await evaluateAllMilestones(db, { hasPhoto: !!photoUri }, sessionId);
  const finalProfile = await getUserProfile();
  
  return {
    xpEarned: xpAwarded,
    leveledUp: finalProfile.level > profileBefore.level,
    newLevel: finalProfile.level,
    newXP: finalProfile.xp,
    unlockedMilestones: milestoneResult.unlocked,
    unlockedBadges: milestoneResult.unlockedBadges
  };
}

export async function updateWorkoutSessionNotes(sessionId: number, notes: string): Promise<{ xpEarned: number; leveledUp: boolean; newLevel: number; newXP: number; unlockedMilestones: any[]; unlockedBadges?: any[] }> {
  const db = await getDatabase();
  const finalProfile = await getUserProfile();
  
  await db.runAsync('UPDATE workout_sessions SET notes = ? WHERE id = ?', [notes, sessionId]);
  
  return {
    xpEarned: 0,
    leveledUp: false,
    newLevel: finalProfile.level || 1,
    newXP: finalProfile.xp || 0,
    unlockedMilestones: [],
    unlockedBadges: []
  };
}

export async function evaluateAllMilestones(
  db: SQLite.SQLiteDatabase,
  currentSessionOverrides?: Partial<WorkoutEvaluationMetrics>,
  sessionId?: number
): Promise<{ unlocked: any[]; unlockedBadges: any[]; totalXpEarned: number }> {
  try {
    const profile = await getUserProfile();
    const currentStreak = profile.streak;

    // 1. Query metrics from DB
    const wCount = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed'");
    const totalWorkouts = wCount?.count || 0;

    const wVol = await db.getFirstAsync<{ vol: number }>("SELECT COALESCE(SUM(total_volume), 0) as vol FROM workout_sessions WHERE status = 'completed'");
    const totalVolume = wVol?.vol || 0;

    const wSets = await db.getFirstAsync<{ count: number }>("SELECT COALESCE(SUM(total_sets), 0) as count FROM workout_sessions WHERE status = 'completed'");
    const totalSets = wSets?.count || 0;

    const wReps = await db.getFirstAsync<{ count: number }>("SELECT COALESCE(SUM(total_reps), 0) as count FROM workout_sessions WHERE status = 'completed'");
    const totalReps = wReps?.count || 0;

    const prCount = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM personal_records");
    const totalPRs = prCount?.count || 0;

    const photoCount = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed' AND photo_uri IS NOT NULL AND photo_uri != ''");
    const totalPhotos = photoCount?.count || 0;

    const noteCount = await db.getFirstAsync<{ count: number }>("SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed' AND notes IS NOT NULL AND notes != ''");
    const totalNotes = noteCount?.count || 0;



    // Muscle-specific session counts
    const legRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT s.session_id) as count 
       FROM set_logs s 
       JOIN exercises e ON s.exercise_id = e.id 
       JOIN workout_sessions w ON s.session_id = w.id
       WHERE w.status = 'completed' AND e.primary_muscle IN ('Quads', 'Hamstrings', 'Glutes', 'Calves', 'Legs')`
    );
    const legSessions = legRes?.count || 0;

    const chestRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT s.session_id) as count 
       FROM set_logs s 
       JOIN exercises e ON s.exercise_id = e.id 
       JOIN workout_sessions w ON s.session_id = w.id
       WHERE w.status = 'completed' AND e.primary_muscle = 'Chest'`
    );
    const chestSessions = chestRes?.count || 0;

    const backRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT s.session_id) as count 
       FROM set_logs s 
       JOIN exercises e ON s.exercise_id = e.id 
       JOIN workout_sessions w ON s.session_id = w.id
       WHERE w.status = 'completed' AND e.primary_muscle = 'Back'`
    );
    const backSessions = backRes?.count || 0;

    const armRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT s.session_id) as count 
       FROM set_logs s 
       JOIN exercises e ON s.exercise_id = e.id 
       JOIN workout_sessions w ON s.session_id = w.id
       WHERE w.status = 'completed' AND e.primary_muscle IN ('Biceps', 'Triceps')`
    );
    const armSessions = armRes?.count || 0;

    const shoulderRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT s.session_id) as count 
       FROM set_logs s 
       JOIN exercises e ON s.exercise_id = e.id 
       JOIN workout_sessions w ON s.session_id = w.id
       WHERE w.status = 'completed' AND e.primary_muscle = 'Shoulders'`
    );
    const shoulderSessions = shoulderRes?.count || 0;

    // Time-based workout counts
    const earlyBirdRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed' AND time(replace(start_time, 'T', ' ')) < time('07:00:00')`
    );
    const earlyBirdWorkouts = earlyBirdRes?.count || 0;

    const nightOwlRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed' AND time(replace(start_time, 'T', ' ')) > time('21:00:00')`
    );
    const nightOwlWorkouts = nightOwlRes?.count || 0;

    const sundayRes = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(*) as count FROM workout_sessions WHERE status = 'completed' AND strftime('%w', replace(start_time, 'T', ' ')) = '0'`
    );
    const sundayWorkouts = sundayRes?.count || 0;

    const unlockedNoSkip = totalWorkouts >= 4;

    // Fetch unlocked badges from database to avoid double-unlocking
    const dbBadges = await db.getAllAsync<{ name: string; unlocked: number }>('SELECT name, unlocked FROM badges');
    const unlockedSet = new Set<string>();
    if (dbBadges) {
      dbBadges.forEach(b => {
        if (b.unlocked === 1) unlockedSet.add(b.name);
      });
    }

    // 2. Evaluate each badge's condition
    const badgeChecks = [
      { name: 'Nhập Hội', condition: totalWorkouts >= 1 },
      { name: 'Thử lửa', condition: totalWorkouts >= 3 },
      { name: 'Khởi đầu 5 sao', condition: totalWorkouts >= 5 },
      { name: 'Perfect Ten', condition: totalWorkouts >= 10 },
      { name: 'Khách quen', condition: totalWorkouts >= 15 },
      { name: 'Chiến binh tập sự', condition: totalWorkouts >= 20 },
      { name: 'Silver Gym Rat', condition: totalWorkouts >= 25 },
      { name: 'Chiến binh thực thụ', condition: totalWorkouts >= 30 },
      { name: 'Người sắt tập sự', condition: totalWorkouts >= 35 },
      { name: 'Hộ vệ thép', condition: totalWorkouts >= 40 },
      { name: 'Không thể cản phá', condition: totalWorkouts >= 45 },
      { name: 'Iron Mind', condition: totalWorkouts >= 50 },
      { name: 'Nhà cách mạng thể chất', condition: totalWorkouts >= 60 },
      { name: 'Đại sứ phòng tập', condition: totalWorkouts >= 70 },
      { name: 'Iron Will', condition: totalWorkouts >= 75 },
      { name: 'Thợ săn tạ', condition: totalWorkouts >= 80 },
      { name: 'Vượt giới hạn', condition: totalWorkouts >= 90 },
      { name: 'Centurion Athlete', condition: totalWorkouts >= 100 },
      { name: 'Hiệp sĩ thép', condition: totalWorkouts >= 110 },
      { name: 'Nhà giả kim cơ bắp', condition: totalWorkouts >= 120 },
      { name: 'Kẻ độc hành', condition: totalWorkouts >= 130 },
      { name: 'Đấu sĩ phòng gym', condition: totalWorkouts >= 140 },
      { name: 'Platinum Legend', condition: totalWorkouts >= 150 },
      { name: 'Tông đồ của Sắt', condition: totalWorkouts >= 175 },
      { name: 'Titan of the Gym', condition: totalWorkouts >= 200 },
      
      { name: 'Bén lửa', condition: currentStreak >= 2 },
      { name: 'Consistency Rookie', condition: currentStreak >= 3 },
      { name: 'Nóng máy', condition: currentStreak >= 4 },
      { name: 'Five-Alarm Fire', condition: currentStreak >= 5 },
      { name: 'Thiêu rụi', condition: currentStreak >= 6 },
      { name: 'Weekly Warrior', condition: currentStreak >= 7 },
      { name: 'Bền bỉ vô song', condition: currentStreak >= 8 },
      { name: 'Ngôi sao kỷ luật', condition: currentStreak >= 9 },
      { name: 'Ngọn lửa vĩnh cửu', condition: currentStreak >= 10 },
      { name: 'Người giữ lửa', condition: currentStreak >= 12 },
      { name: 'Fortnight Titan', condition: currentStreak >= 14 },
      { name: 'Chiến binh bền bỉ', condition: currentStreak >= 16 },
      { name: 'Chuỗi chiến thắng', condition: currentStreak >= 18 },
      { name: 'Siêu phàm', condition: currentStreak >= 20 },
      { name: 'Consistency Builder', condition: currentStreak >= 21 },
      { name: 'Kỷ luật vô đối', condition: currentStreak >= 25 },
      { name: 'Consistency King', condition: currentStreak >= 30 },
      { name: 'Unstoppable Streak', condition: currentStreak >= 45 },
      { name: 'Unbreakable Spirit', condition: currentStreak >= 60 },
      { name: 'Olympian Devotion', condition: currentStreak >= 90 },

      { name: 'Strength Rookie', condition: totalVolume >= 1000 },
      { name: 'Nhấc bổng chiếc Vespa', condition: totalVolume >= 2000 },
      { name: 'Đại lực sĩ tập sự', condition: totalVolume >= 3000 },
      { name: 'Ton Collector', condition: totalVolume >= 5000 },
      { name: 'Thách thức trọng lực', condition: totalVolume >= 7500 },
      { name: 'Volume Beast', condition: totalVolume >= 10000 },
      { name: 'Nhấc bổng con voi', condition: totalVolume >= 15000 },
      { name: 'Cơ bắp thủy lực', condition: totalVolume >= 20000 },
      { name: 'Gravity Defier', condition: totalVolume >= 25000 },
      { name: 'Lực sĩ hạng nặng', condition: totalVolume >= 35000 },
      { name: 'Iron Lifter', condition: totalVolume >= 50000 },
      { name: 'Siêu nhân chuyển tạ', condition: totalVolume >= 75000 },
      { name: 'Atlas Apprentice', condition: totalVolume >= 100000 },
      { name: 'Năng lượng nguyên tử', condition: totalVolume >= 150000 },
      { name: 'Chúa tể chuyển động', condition: totalVolume >= 200000 },
      { name: 'Titanium Loader', condition: totalVolume >= 250000 },
      { name: 'Kẻ san bằng lối đi', condition: totalVolume >= 350000 },
      { name: 'Mountain Mover', condition: totalVolume >= 500000 },
      { name: 'Sức mạnh tinh tú', condition: totalVolume >= 750000 },
      { name: 'Million Ton Legend', condition: totalVolume >= 1000000 },
      
      { name: 'Khởi động nhẹ', condition: totalSets >= 5 },
      { name: 'Set Starter', condition: totalSets >= 10 },
      { name: 'Bơm máu cơ bắp', condition: totalSets >= 25 },
      { name: 'Fifty Sets Club', condition: totalSets >= 50 },
      { name: 'Cày cuốc chăm chỉ', condition: totalSets >= 75 },
      { name: 'Set Machine', condition: totalSets >= 100 },
      { name: 'Hiệp tập thép', condition: totalSets >= 150 },
      { name: 'Không ngại mệt mỏi', condition: totalSets >= 200 },
      { name: 'Iron Grinder', condition: totalSets >= 250 },
      { name: 'Chiến binh bền vững', condition: totalSets >= 300 },
      { name: 'Set Master', condition: totalSets >= 500 },
      { name: 'Grandmaster Setter', condition: totalSets >= 1000 },

      { name: 'Nóng gân cốt', condition: totalReps >= 50 },
      { name: 'Centennial Reps', condition: totalReps >= 100 },
      { name: 'Liên hoàn cước', condition: totalReps >= 250 },
      { name: 'Rep Collector', condition: totalReps >= 500 },
      { name: 'Millennial Reps', condition: totalReps >= 1000 },
      { name: 'Rep Champion', condition: totalReps >= 5000 },
      { name: 'Infinite Reps Club', condition: totalReps >= 10000 },

      { name: 'Record Breaker', condition: totalPRs >= 1 },
      { name: 'Đà thăng tiến', condition: totalPRs >= 3 },
      { name: 'PR Hunter', condition: totalPRs >= 5 },
      { name: 'Cột mốc mới', condition: totalPRs >= 8 },
      { name: 'Limit Pusher', condition: totalPRs >= 10 },
      { name: 'Elite Recordist', condition: totalPRs >= 20 },
      { name: 'Hall of Fame Athlete', condition: totalPRs >= 50 },
      { name: 'Độc cô cầu bại', condition: totalPRs >= 100 },

      { name: 'Camera Shy', condition: totalPhotos >= 1 },
      { name: 'Visual Journal', condition: totalPhotos >= 5 },
      { name: 'Gym Influencer', condition: totalPhotos >= 20 },
      { name: 'Đại sứ hình ảnh', condition: totalPhotos >= 100 },

      { name: 'Mindful Logger', condition: totalNotes >= 1 },
      { name: 'Thoughtful Lifter', condition: totalNotes >= 5 },
      { name: 'Gym Philosopher', condition: totalNotes >= 10 },
      { name: 'Nhà hiền triết thép', condition: totalNotes >= 100 },

      { name: 'Leg Day Survivor', condition: legSessions >= 5 },
      { name: 'Đùi đồng vai sắt', condition: legSessions >= 10 },
      { name: 'Chân to gánh cả giang sơn', condition: legSessions >= 20 },

      { name: 'Pec Major Dominator', condition: chestSessions >= 5 },
      { name: 'Giáp ngực kiên cố', condition: chestSessions >= 10 },
      { name: 'Thần ngực lực lưỡng', condition: chestSessions >= 20 },

      { name: 'Wings of Steel', condition: backSessions >= 5 },
      { name: 'Lưng chữ V đi vào lòng người', condition: backSessions >= 10 },

      { name: 'Gun Collector', condition: armSessions >= 5 },
      { name: 'Tay to hơn đầu', condition: armSessions >= 10 },

      { name: 'Boulder Shoulders', condition: shoulderSessions >= 5 },
      { name: 'Bờ vai Thái Bình Dương', condition: shoulderSessions >= 10 },

      { name: 'Early Bird Lifter', condition: earlyBirdWorkouts >= 5 },
      { name: 'Thần tài ngủ sớm', condition: earlyBirdWorkouts >= 20 },

      { name: 'Cú đêm chăm chỉ', condition: nightOwlWorkouts >= 5 },
      { name: 'Bóng đêm phòng gym', condition: nightOwlWorkouts >= 10 },

      { name: 'Sunday Service', condition: sundayWorkouts >= 5 },

      { name: 'No Skip Week', condition: unlockedNoSkip },
      { name: 'Tháng kỷ luật', condition: totalWorkouts >= 16 },
      { name: 'Quý vàng rực rỡ', condition: totalWorkouts >= 48 },


      { name: 'Trùm cuối phòng tập', condition: totalVolume >= 20000 },
      { name: 'Tập chay không cần tạ', condition: totalWorkouts >= 50 },
      { name: 'Kỷ lục sinh ra là để phá', condition: totalPRs >= 3 },
      { name: 'Lão tổ phòng tạ', condition: totalWorkouts >= 60 },
      { name: 'Kẻ đi săn thầm lặng', condition: totalWorkouts >= 15 }
    ];

    const newlyUnlocked: any[] = [];
    const unlockedAt = new Date().toISOString();

    for (const b of badgeChecks) {
      if (b.condition && !unlockedSet.has(b.name)) {
        await db.runAsync('UPDATE badges SET unlocked = 1, unlocked_at = ? WHERE name = ?', [unlockedAt, b.name]);
        
        const badgeInfo = await db.getFirstAsync<any>('SELECT * FROM badges WHERE name = ?', [b.name]);
        if (badgeInfo) {
          newlyUnlocked.push(badgeInfo);
        }
      }
    }

    let totalXpEarned = newlyUnlocked.length * 50;
    if (totalXpEarned > 0) {
      await awardXP(totalXpEarned);
    }

    return {
      unlocked: newlyUnlocked,
      unlockedBadges: newlyUnlocked,
      totalXpEarned
    };
  } catch (err) {
    console.error('Error evaluating milestones:', err);
    return { unlocked: [], unlockedBadges: [], totalXpEarned: 0 };
  }
}

export async function getRollingConsistencyScore(): Promise<{ score: number; completedCount: number; plannedCount: number }> {
  try {
    const db = await getDatabase();
    const profile = await getUserProfile();
    const targetDaysPerWeek = profile.training_days_per_week || 4;
    
    const plannedCount = Math.round(targetDaysPerWeek * 4.3);
    
    // Query local date for workouts in the last 30 days
    const completedResult = await db.getFirstAsync<{ count: number }>(
      `SELECT COUNT(DISTINCT local_date) as count 
       FROM workout_sessions 
       WHERE status = 'completed' AND date(replace(local_date, 'T', ' ')) >= date('now', '-30 days')`
    );
    
    const completedCount = completedResult?.count || 0;
    
    let score = 100;
    if (plannedCount > 0) {
      score = Math.min(100, Math.round((completedCount / plannedCount) * 100));
    }
    
    return {
      score,
      completedCount,
      plannedCount
    };
  } catch (e) {
    console.error('Error getting rolling consistency score:', e);
    return { score: 100, completedCount: 0, plannedCount: 16 };
  }
}

export interface StrengthProgressEntry {
  exercise_name: string;
  current_weight: number;
  current_reps: number;
  current_1rm: number;
  previous_weight: number | null;
  previous_reps: number | null;
  previous_1rm: number | null;
  percent_improvement: number;
}

export async function getStrengthProgress(): Promise<StrengthProgressEntry[]> {
  try {
    const db = await getDatabase();
    const exercisesToTrack = ['Barbell Bench Press', 'Deadlift', 'Barbell Back Squat', 'Overhead Press'];
    const results: StrengthProgressEntry[] = [];
    
    for (const exName of exercisesToTrack) {
      const record = await db.getFirstAsync<any>(
        `SELECT * FROM personal_records WHERE exercise_name = ? ORDER BY weight DESC, reps DESC LIMIT 1`,
        [exName]
      );
      
      if (record) {
        const weight = record.weight || 0;
        const reps = record.reps || 0;
        const current_1rm = Math.round(weight * (1 + reps / 30));
        
        const prev_weight = record.previous_weight;
        const prev_reps = record.previous_reps;
        let previous_1rm = null;
        let percent_improvement = 0;
        
        if (prev_weight && prev_reps) {
          previous_1rm = Math.round(prev_weight * (1 + prev_reps / 30));
          if (previous_1rm > 0) {
            percent_improvement = Math.round(((current_1rm - previous_1rm) / previous_1rm) * 100);
          }
        }
        
        results.push({
          exercise_name: exName,
          current_weight: weight,
          current_reps: reps,
          current_1rm,
          previous_weight: prev_weight,
          previous_reps: prev_reps,
          previous_1rm,
          percent_improvement
        });
      }
    }
    
    return results;
  } catch (e) {
    console.error('Error getting strength progress:', e);
    return [];
  }
}

export interface CompletedWorkout {
  id: number;
  name: string;
  start_time: string;
  end_time: string | null;
  total_volume: number;
  total_sets: number;
  total_reps: number;
  xp_earned: number;
  photo_uri: string | null;
  local_date: string | null;
  notes: string | null;
}

export async function getCompletedWorkouts(): Promise<CompletedWorkout[]> {
  const db = await getDatabase();
  return db.getAllAsync<CompletedWorkout>(
    "SELECT id, name, start_time, end_time, total_volume, total_sets, total_reps, xp_earned, photo_uri, local_date, notes FROM workout_sessions WHERE status = 'completed' ORDER BY start_time DESC"
  );
}

export async function getActiveWorkoutSession(): Promise<WorkoutSession | null> {
  const db = await getDatabase();
  const session = await db.getFirstAsync<WorkoutSession>(
    "SELECT * FROM workout_sessions WHERE status = 'active' ORDER BY id DESC LIMIT 1"
  );
  return session || null;
}

export async function createCustomExercise(
  name: string,
  primaryMuscle: string,
  equipment: string,
  measureType: string = 'reps',
  instructions: string = ''
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO exercises (name, primary_muscle, equipment, image_url, measure_type, instructions) VALUES (?, ?, ?, NULL, ?, ?)',
    [name, primaryMuscle, equipment, measureType, instructions]
  );
}

export interface WeightLog {
  id: number;
  weight: number;
  logged_at: string;
}

export async function getWeightLogs(): Promise<WeightLog[]> {
  const db = await getDatabase();
  return db.getAllAsync<WeightLog>(
    'SELECT id, weight, logged_at FROM weight_logs ORDER BY logged_at DESC LIMIT 30'
  );
}

export async function logWeight(weight: number, loggedAt: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT OR REPLACE INTO weight_logs (weight, logged_at) VALUES (?, ?)',
    [weight, loggedAt]
  );
  // Cập nhật luôn cân nặng hiện tại trong hồ sơ người dùng nếu là ngày mới nhất
  const latest = await db.getFirstAsync<{ logged_at: string }>('SELECT logged_at FROM weight_logs ORDER BY logged_at DESC LIMIT 1');
  if (latest && latest.logged_at <= loggedAt) {
    await db.runAsync('UPDATE user_profile SET weight = ?', [weight]);
  }
}

export async function deleteWeightLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM weight_logs WHERE id = ?', [id]);
}

export interface WaterLog {
  id: number;
  amount: number;
  logged_at: string;
}

export interface CalorieLog {
  id: number;
  calories: number;
  category: 'breakfast' | 'lunch' | 'dinner' | 'snack' | 'supplement';
  logged_at: string;
}

export async function getDailyWaterIntake(dateStr: string): Promise<number> {
  const db = await getDatabase();
  const res = await db.getFirstAsync<{ total: number }>(
    "SELECT COALESCE(SUM(amount), 0) as total FROM water_logs WHERE logged_at LIKE ?",
    [`${dateStr}%`]
  );
  return res ? res.total : 0;
}

export async function logWater(amount: number, loggedAt: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO water_logs (amount, logged_at) VALUES (?, ?)',
    [amount, loggedAt]
  );
}

export async function deleteWaterLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM water_logs WHERE id = ?', [id]);
}

export async function getWaterLogsForDate(dateStr: string): Promise<WaterLog[]> {
  const db = await getDatabase();
  return db.getAllAsync<WaterLog>(
    "SELECT * FROM water_logs WHERE logged_at LIKE ? ORDER BY logged_at DESC",
    [`${dateStr}%`]
  );
}

export async function getDailyCalorieIntake(dateStr: string): Promise<number> {
  const db = await getDatabase();
  const res = await db.getFirstAsync<{ total: number }>(
    "SELECT COALESCE(SUM(calories), 0) as total FROM calorie_logs WHERE logged_at LIKE ?",
    [`${dateStr}%`]
  );
  return res ? res.total : 0;
}

export async function getCalorieLogsForDate(dateStr: string): Promise<CalorieLog[]> {
  const db = await getDatabase();
  return db.getAllAsync<CalorieLog>(
    "SELECT * FROM calorie_logs WHERE logged_at LIKE ? ORDER BY logged_at DESC",
    [`${dateStr}%`]
  );
}

export async function logCalories(calories: number, category: string, loggedAt: string): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    'INSERT INTO calorie_logs (calories, category, logged_at) VALUES (?, ?, ?)',
    [calories, category, loggedAt]
  );
}

export async function deleteCalorieLog(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM calorie_logs WHERE id = ?', [id]);
}

// ============================================================
// BODY MEASUREMENTS
// ============================================================

export async function getLatestBodyMeasurement(): Promise<BodyMeasurement | null> {
  const db = await getDatabase();
  const res = await db.getFirstAsync<BodyMeasurement>(
    'SELECT * FROM body_measurements ORDER BY logged_at DESC LIMIT 1'
  );
  return res || null;
}

export async function getBodyMeasurementHistory(limit: number = 30): Promise<BodyMeasurement[]> {
  const db = await getDatabase();
  return db.getAllAsync<BodyMeasurement>(
    'SELECT * FROM body_measurements ORDER BY logged_at DESC LIMIT ?',
    [limit]
  );
}

export async function saveBodyMeasurement(data: Omit<BodyMeasurement, 'id'>): Promise<number> {
  const db = await getDatabase();
  const result = await db.runAsync(
    `INSERT INTO body_measurements (
      chest, waist, hips, biceps, thigh, foot_length, foot_width, calf, shoulders, weight, logged_at, notes
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      data.chest ?? null,
      data.waist ?? null,
      data.hips ?? null,
      data.biceps ?? null,
      data.thigh ?? null,
      data.foot_length ?? null,
      data.foot_width ?? null,
      data.calf ?? null,
      data.shoulders ?? null,
      data.weight ?? null,
      data.logged_at,
      data.notes ?? null,
    ]
  );

  if (data.weight && data.weight > 0) {
    try {
      await db.runAsync(
        'INSERT OR REPLACE INTO weight_logs (weight, logged_at) VALUES (?, ?)',
        [data.weight, data.logged_at]
      );
      await db.runAsync('UPDATE user_profile SET weight = ?', [data.weight]);
    } catch (e) {
      console.warn('Failed to sync weight from body measurement:', e);
    }
  }

  return result.lastInsertRowId;
}

export async function deleteBodyMeasurement(id: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM body_measurements WHERE id = ?', [id]);
}

// ============================================================
// DAILY STEPS TRACKING
// ============================================================

export interface DailyStepRecord {
  date: string;
  steps: number;
  goal: number;
  updated_at: string;
}

export async function upsertDailyStepsBatch(
  entries: { date: string; steps: number; goal: number }[]
): Promise<void> {
  if (!entries.length) return;
  const db = await getDatabase();
  const nowIso = new Date().toISOString();

  await db.withTransactionAsync(async () => {
    for (const entry of entries) {
      await db.runAsync(
        `INSERT INTO daily_steps (date, steps, goal, updated_at)
         VALUES (?, ?, ?, ?)
         ON CONFLICT(date) DO UPDATE SET
           steps = CASE WHEN excluded.steps > daily_steps.steps THEN excluded.steps ELSE daily_steps.steps END,
           goal = excluded.goal,
           updated_at = excluded.updated_at`,
        [entry.date, Math.max(0, Math.round(entry.steps)), entry.goal, nowIso]
      );
    }
  });
}

export async function getDailyStepsRange(
  startDate: string,
  endDate: string
): Promise<Record<string, { steps: number; goal: number }>> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<DailyStepRecord>(
    `SELECT date, steps, goal, updated_at
     FROM daily_steps
     WHERE date >= ? AND date <= ?
     ORDER BY date ASC`,
    [startDate, endDate]
  );

  const map: Record<string, { steps: number; goal: number }> = {};
  rows.forEach((row) => {
    map[row.date] = { steps: row.steps, goal: row.goal };
  });
  return map;
}

// ============================================================
// WORKOUT BURNED CALORIES ANALYTICS
// ============================================================

export interface WorkoutBurnSessionItem {
  id: number;
  name: string;
  date: string;
  durationMinutes: number;
  kcal: number;
}

export interface WorkoutBurnDaySummary {
  date: string;
  workoutKcal: number;
  workoutCount: number;
  workoutMinutes: number;
  sessions: WorkoutBurnSessionItem[];
}

export async function getWorkoutBurnedCaloriesByDateRange(
  startDate: string,
  endDate: string,
  userWeightKg?: number | null
): Promise<Record<string, WorkoutBurnDaySummary>> {
  const db = await getDatabase();
  const weightKg = userWeightKg && userWeightKg > 30 ? userWeightKg : 75;

  const rows = await db.getAllAsync<{
    id: number;
    name: string;
    start_time: string;
    end_time: string | null;
    total_volume: number | null;
    total_sets: number | null;
    notes: string | null;
    local_date: string | null;
  }>(
    `SELECT id, name, start_time, end_time, total_volume, total_sets, notes, local_date
     FROM workout_sessions
     WHERE status = 'completed'
       AND COALESCE(local_date, substr(start_time, 1, 10)) >= ?
       AND COALESCE(local_date, substr(start_time, 1, 10)) <= ?
     ORDER BY start_time ASC`,
    [startDate, endDate]
  );

  const map: Record<string, WorkoutBurnDaySummary> = {};

  for (const row of rows) {
    const dateKey = row.local_date || row.start_time.slice(0, 10);
    if (!dateKey) continue;

    let durationMinutes = 45;
    if (row.start_time && row.end_time) {
      const startMs = new Date(row.start_time).getTime();
      const endMs = new Date(row.end_time).getTime();
      if (Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs) {
        durationMinutes = Math.max(5, Math.min(240, Math.round((endMs - startMs) / 60000)));
      }
    }

    const totalVolume = row.total_volume || 0;
    const totalSets = row.total_sets || 0;

    let sessionKcal = 0;
    if (totalVolume === 0 && totalSets === 0 && row.notes) {
      const match = row.notes.match(/~?(\d+)\s*kcal/i);
      if (match) {
        sessionKcal = parseInt(match[1], 10) || 0;
      }
    }

    if (sessionKcal <= 0) {
      const met = 6.0;
      const baseKcal = ((met * 3.5 * weightKg) / 200) * durationMinutes;
      const volumeBonus = totalVolume * 0.005;
      sessionKcal = Math.max(5, Math.round(baseKcal + volumeBonus));
    }

    if (!map[dateKey]) {
      map[dateKey] = {
        date: dateKey,
        workoutKcal: 0,
        workoutCount: 0,
        workoutMinutes: 0,
        sessions: [],
      };
    }

    map[dateKey].workoutKcal += sessionKcal;
    map[dateKey].workoutCount += 1;
    map[dateKey].workoutMinutes += durationMinutes;
    map[dateKey].sessions.push({
      id: row.id,
      name: row.name,
      date: dateKey,
      durationMinutes,
      kcal: sessionKcal,
    });
  }

  return map;
}





