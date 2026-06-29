const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const MAIN_FILE_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'exercises.json');
const TRANSLATED_FILE_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'translated_vi.json');

function main() {
  if (!fs.existsSync(MAIN_FILE_PATH)) {
    console.error('exercises.json not found!');
    process.exit(1);
  }

  if (!fs.existsSync(TRANSLATED_FILE_PATH)) {
    console.error(`\nERROR: translated_vi.json not found!`);
    console.error(`Please save your external AI translations into: ${TRANSLATED_FILE_PATH}\n`);
    process.exit(1);
  }

  const exercises = JSON.parse(fs.readFileSync(MAIN_FILE_PATH, 'utf-8'));
  const translations = JSON.parse(fs.readFileSync(TRANSLATED_FILE_PATH, 'utf-8'));

  console.log(`Loaded ${exercises.length} total exercises.`);
  console.log(`Loaded ${translations.length} translated entries from translated_vi.json.`);

  let mergedCount = 0;

  // Build a lookup map of translations for instant access
  const translationMap = new Map();
  if (Array.isArray(translations)) {
    translations.forEach(t => {
      if (t.id) {
        translationMap.set(t.id, t.vi || t);
      }
    });
  } else {
    // If translations is an object map
    Object.keys(translations).forEach(id => {
      translationMap.set(id, translations[id].vi || translations[id]);
    });
  }

  // Merge translations
  for (const ex of exercises) {
    const trans = translationMap.get(ex.id);
    if (trans) {
      const instructionsVi = trans.instructions || trans.instruction_steps;
      const mistakesVi = trans.mistakes || trans.common_mistakes;

      if (instructionsVi && Array.isArray(instructionsVi)) {
        if (!ex.instruction_steps) ex.instruction_steps = { en: [] };
        ex.instruction_steps.vi = instructionsVi;
      }

      if (mistakesVi && Array.isArray(mistakesVi)) {
        if (!ex.common_mistakes) ex.common_mistakes = { en: [] };
        ex.common_mistakes.vi = mistakesVi;
      }

      mergedCount++;
    }
  }

  if (mergedCount > 0) {
    fs.writeFileSync(MAIN_FILE_PATH, JSON.stringify(exercises, null, 2), 'utf-8');
    console.log(`\nSuccessfully merged ${mergedCount} translations into ${MAIN_FILE_PATH}!`);
    console.log(`Reload the app to synchronize the database.\n`);
  } else {
    console.warn('\nWarning: No matching exercise IDs found to merge. Check that exercise IDs match exactly.');
  }
}

main();
