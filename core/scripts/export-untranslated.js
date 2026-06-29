const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const FILE_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'exercises.json');
const OUTPUT_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'untranslated_exercises.json');

function main() {
  if (!fs.existsSync(FILE_PATH)) {
    console.error('exercises.json not found!');
    process.exit(1);
  }

  const exercises = JSON.parse(fs.readFileSync(FILE_PATH, 'utf-8'));
  
  // Filter only exercises that do NOT have Vietnamese translations yet
  const untranslated = exercises
    .filter(ex => !ex.common_mistakes || !ex.common_mistakes.vi || !ex.instruction_steps || !ex.instruction_steps.vi)
    .map(ex => ({
      id: ex.id,
      name: ex.name,
      target: ex.target,
      equipment: ex.equipment,
      instructions_en: ex.instruction_steps && ex.instruction_steps.en ? ex.instruction_steps.en : []
    }));

  fs.writeFileSync(OUTPUT_PATH, JSON.stringify(untranslated, null, 2), 'utf-8');
  console.log(`Successfully exported ${untranslated.length} untranslated exercises to ${OUTPUT_PATH}`);
}

main();
