const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const SOURCE_DIR = path.join(PROJECT_ROOT, 'ExerciseGymGifsDB-main');
const SOURCE_JSON_PATH = path.join(SOURCE_DIR, 'api', 'en', 'exercises.json');
const DEST_ASSET_DIR = path.join(PROJECT_ROOT, 'assets', 'ExerciseGymGifsDB-main');
const DEST_JSON_DIR = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset');
const DEST_JSON_PATH = path.join(DEST_JSON_DIR, 'exercises.json');
const DEST_MEDIA_PATH = path.join(PROJECT_ROOT, 'src', 'constants', 'exerciseMedia.ts');

// Concurrency limit for FFmpeg tasks
const CONCURRENCY_LIMIT = 16;

// Muscle mapping to match app's existing TARGET_TO_MUSCLE_MAP keys
const MUSCLE_MAPPING = {
  'cardio': 'cardiovascular system',
  'upper-back': 'upper back',
  'serratus-anterior': 'serratus anterior',
  'levator-scapulae': 'levator scapulae'
};

function runCommand(cmd) {
  return new Promise((resolve) => {
    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        resolve({ success: false, cmd, error: error.message });
      } else {
        resolve({ success: true, cmd });
      }
    });
  });
}

async function main() {
  console.log('--- Starting Dataset Migration & Inversion (High Quality Sharp WebP) ---');

  if (!fs.existsSync(SOURCE_JSON_PATH)) {
    console.error(`Source exercises.json not found at: ${SOURCE_JSON_PATH}`);
    process.exit(1);
  }

  // Load the new exercises metadata
  const sourceData = JSON.parse(fs.readFileSync(SOURCE_JSON_PATH, 'utf-8'));
  const exercises = sourceData.exercises || [];
  console.log(`Loaded ${exercises.length} exercises from new dataset.`);

  // Create destination directories if they don't exist
  if (!fs.existsSync(DEST_ASSET_DIR)) {
    fs.mkdirSync(DEST_ASSET_DIR, { recursive: true });
  }
  if (!fs.existsSync(DEST_JSON_DIR)) {
    fs.mkdirSync(DEST_JSON_DIR, { recursive: true });
  }

  // First, download/recreate ExerciseGymGifsDB-main in assets if it was deleted
  // Wait! The user's ExerciseGymGifsDB-main is in the project root: F:\Iphone App\ExerciseGymGifsDB-main.
  // We deleted F:\Iphone App\exercises-dataset-main but NOT ExerciseGymGifsDB-main.
  if (!fs.existsSync(SOURCE_DIR)) {
    console.error(`Source ExerciseGymGifsDB-main folder not found at: ${SOURCE_DIR}`);
    process.exit(1);
  }

  const tasks = [];
  const mappedExercises = [];
  const mediaMapEntries = [];

  for (const ex of exercises) {
    // 1. Map target muscle names to match TARGET_TO_MUSCLE_MAP keys
    const target = MUSCLE_MAPPING[ex.muscle.toLowerCase()] || ex.muscle.toLowerCase();

    // 2. Prepare metadata for assets/exercises-dataset/exercises.json
    mappedExercises.push({
      id: ex.id,
      name: ex.name.toLowerCase(),
      category: ex.category || 'strength',
      body_part: ex.bodyPart || 'general',
      equipment: ex.equipment === 'band' ? 'bands' : (ex.equipment || 'bodyweight'),
      target: target,
      secondary_muscles: ex.secondaryMuscles || [],
      instruction_steps: {
        en: ex.instructions || []
      }
    });

    // 3. Setup asset paths
    const muscleSubdir = ex.muscle.toLowerCase();
    const animFilename = `${ex.slug}.webp`; // Use modern .webp for animated files too
    const thumbFilename = `${ex.slug}.thumb.webp`;

    const srcGifPath = path.join(SOURCE_DIR, muscleSubdir, `${ex.slug}.gif`);
    const destAnimPath = path.join(DEST_ASSET_DIR, muscleSubdir, animFilename);
    const destThumbPath = path.join(DEST_ASSET_DIR, muscleSubdir, thumbFilename);

    // Create subdir in assets
    const destSubdir = path.join(DEST_ASSET_DIR, muscleSubdir);
    if (!fs.existsSync(destSubdir)) {
      fs.mkdirSync(destSubdir, { recursive: true });
    }

    // 4. Queue inversion & sharpening commands using FFmpeg
    if (fs.existsSync(srcGifPath)) {
      // Task 1: Scale to 480x480, invert, apply unsharp, save as animated WebP
      tasks.push({
        cmd: `ffmpeg -y -i "${srcGifPath}" -vf "scale=480:480:flags=lanczos,negate,unsharp=5:5:1.5" -loop 0 "${destAnimPath}"`
      });
      // Task 2: Scale to 480x480, invert, apply unsharp, save first frame as static WebP thumbnail
      tasks.push({
        cmd: `ffmpeg -y -i "${srcGifPath}" -vframes 1 -vf "scale=480:480:flags=lanczos,negate,unsharp=5:5:1.5" "${destThumbPath}"`
      });
    } else {
      console.warn(`Warning: Gif not found at ${srcGifPath}`);
    }

    // 5. Create TS require entries
    // Path relative from src/constants/exerciseMedia.ts to assets/ExerciseGymGifsDB-main/
    const relativeAnimPath = `../../assets/ExerciseGymGifsDB-main/${muscleSubdir}/${animFilename}`;
    const relativeThumbPath = `../../assets/ExerciseGymGifsDB-main/${muscleSubdir}/${thumbFilename}`;

    mediaMapEntries.push(
      `  "${ex.id}": {\n` +
      `    image: require("${relativeThumbPath}"),\n` +
      `    gif: require("${relativeAnimPath}")\n` +
      `  }`
    );
  }

  // Save the new metadata json
  fs.writeFileSync(DEST_JSON_PATH, JSON.stringify(mappedExercises, null, 2), 'utf-8');
  console.log(`Saved exercises metadata to ${DEST_JSON_PATH}`);

  // Save the new TS require file
  const tsContent = `// Auto-generated static requires map for ExerciseGymGifsDB\n` +
    `export const EXERCISE_MEDIA: Record<string, { image: any, gif: any }> = {\n` +
    mediaMapEntries.join(',\n') +
    `\n};\n\n` +
    `export function getExerciseMedia(id: string | null | undefined) {\n` +
    `  if (!id) return null;\n` +
    `  return EXERCISE_MEDIA[id] || null;\n` +
    `}\n`;

  fs.writeFileSync(DEST_MEDIA_PATH, tsContent, 'utf-8');
  console.log(`Saved static require map to ${DEST_MEDIA_PATH}`);

  // Run FFmpeg tasks with concurrency control
  const totalTasks = tasks.length;
  console.log(`Running color inversion & sharpening on ${totalTasks} files...`);
  const startTime = Date.now();
  let completedCount = 0;

  async function worker() {
    while (tasks.length > 0) {
      const task = tasks.shift();
      if (!task) break;

      const res = await runCommand(task.cmd);
      completedCount++;
      if (!res.success) {
        console.error(`Error processing task:`, res.error);
      }

      if (completedCount % 50 === 0 || completedCount === totalTasks) {
        const percent = ((completedCount / totalTasks) * 100).toFixed(1);
        console.log(`[Progress] Processed ${completedCount} / ${totalTasks} files (${percent}%)`);
      }
    }
  }

  const workers = [];
  for (let i = 0; i < CONCURRENCY_LIMIT; i++) {
    workers.push(worker());
  }

  await Promise.all(workers);
  const elapsed = ((Date.now() - startTime) / 1000).toFixed(1);
  console.log(`--- Finished processing assets in ${elapsed}s! ---`);
}

main().catch(console.error);
