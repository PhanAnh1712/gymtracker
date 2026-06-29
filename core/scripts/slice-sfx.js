const { exec } = require('child_process');
const path = require('path');
const fs = require('fs');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const INPUT_FILE = path.join(PROJECT_ROOT, 'Modern User Interface Sound Effects (Copyright Free) (MP3).mp3');
const OUTPUT_DIR = path.join(PROJECT_ROOT, 'assets', 'sounds');

if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
}

// 15 sound effect segments
const SFX_SEGMENTS = [
  { id: 1,  start: 0.39,  dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_bloop_low' },
  { id: 2,  start: 2.54,  dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_bop_high' },
  { id: 3,  start: 4.69,  dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_clack_mechanical' },
  { id: 4,  start: 6.85,  dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_bam_error' },
  { id: 5,  start: 9.00,  dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_bading_success' },
  { id: 6,  start: 11.17, dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_dingdong_timer_end' },
  { id: 7,  start: 13.36, dur: 2.0, fadeStart: 1.7, fadeDur: 0.3, name: 'sfx_badading_celebration' },
  { id: 8,  start: 15.66, dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_boop_subtle' },
  { id: 9,  start: 17.80, dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_thump_countdown' },
  { id: 10, start: 19.99, dur: 2.0, fadeStart: 1.7, fadeDur: 0.3, name: 'sfx_ding_long' },
  { id: 11, start: 22.25, dur: 1.7, fadeStart: 1.4, fadeDur: 0.3, name: 'sfx_badum_welcome' },
  { id: 12, start: 24.45, dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_badoo_swipe' },
  { id: 13, start: 26.64, dur: 1.5, fadeStart: 1.2, fadeDur: 0.3, name: 'sfx_beew_expand' },
  { id: 14, start: 28.76, dur: 1.7, fadeStart: 1.4, fadeDur: 0.3, name: 'sfx_retro_achievement' },
  { id: 15, start: 30.97, dur: 0.67, fadeStart: 0.47, fadeDur: 0.2, name: 'sfx_dingdoo_skip' }
];

function runCommand(cmd) {
  return new Promise((resolve) => {
    exec(cmd, (error, stdout, stderr) => {
      if (error) {
        resolve({ success: false, error: error.message });
      } else {
        resolve({ success: true });
      }
    });
  });
}

async function main() {
  console.log('--- Slicing Sound Effects File ---');
  if (!fs.existsSync(INPUT_FILE)) {
    console.error(`Input file not found at: ${INPUT_FILE}`);
    process.exit(1);
  }

  const tasks = [];
  for (const sfx of SFX_SEGMENTS) {
    const outputFilename = `${sfx.name}.mp3`;
    const outputPath = path.join(OUTPUT_DIR, outputFilename);

    // FFmpeg command to slice, apply volume/negate equivalent, and apply smooth fadeout
    const cmd = `ffmpeg -y -ss ${sfx.start} -t ${sfx.dur} -i "${INPUT_FILE}" -af "afade=t=out:st=${sfx.fadeStart}:d=${sfx.fadeDur}" "${outputPath}"`;
    tasks.push({ sfx, cmd, outputPath });
  }

  console.log(`Processing ${tasks.length} sound slices in parallel...`);
  const results = await Promise.all(tasks.map(async (task) => {
    const res = await runCommand(task.cmd);
    if (res.success) {
      console.log(`   [Success] Sliced: ${path.basename(task.outputPath)}`);
    } else {
      console.error(`   [Error] Failed to slice ${task.sfx.name}:`, res.error);
    }
    return res;
  }));

  const failedCount = results.filter(r => !r.success).length;
  console.log(`\nSlicing finished. Success: ${results.length - failedCount}, Failed: ${failedCount}`);
}

main().catch(console.error);
