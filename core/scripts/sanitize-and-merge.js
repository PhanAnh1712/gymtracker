const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const MAIN_FILE_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'exercises.json');
const INPUT_FILE_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'Aidadichj.txt');

function sanitizeJsonString(rawText) {
  let inString = false;
  let escaped = false;
  let result = '';
  
  for (let i = 0; i < rawText.length; i++) {
    const char = rawText[i];
    
    if (char === '\\') {
      result += char;
      // If we see backslash, toggle escaped state for the next character
      escaped = !escaped;
    } else if (char === '"') {
      result += char;
      if (!escaped) {
        inString = !inString;
      }
      escaped = false;
    } else if (inString && (char === '\n' || char === '\r')) {
      // Replace raw newline inside string literal with a space
      if (result[result.length - 1] !== ' ') {
        result += ' ';
      }
      escaped = false;
    } else {
      result += char;
      escaped = false;
    }
  }
  return result;
}

function main() {
  if (!fs.existsSync(MAIN_FILE_PATH)) {
    console.error('exercises.json not found!');
    process.exit(1);
  }

  if (!fs.existsSync(INPUT_FILE_PATH)) {
    console.error(`Aidadichj.txt not found at: ${INPUT_FILE_PATH}`);
    process.exit(1);
  }

  const rawText = fs.readFileSync(INPUT_FILE_PATH, 'utf-8');
  console.log('Sanitizing file formatting...');
  const sanitizedText = sanitizeJsonString(rawText);

  let translations;
  try {
    translations = JSON.parse(sanitizedText);
    console.log('Successfully parsed sanitized JSON.');
  } catch (e) {
    console.error('Failed to parse JSON even after sanitization:', e.message);
    // Write out the sanitized text so we can inspect it if needed
    fs.writeFileSync(path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'sanitized_debug.json'), sanitizedText);
    process.exit(1);
  }

  const exercises = JSON.parse(fs.readFileSync(MAIN_FILE_PATH, 'utf-8'));
  console.log(`Loaded ${exercises.length} total exercises.`);
  console.log(`Loaded ${translations.length} translated entries.`);

  let mergedCount = 0;
  const translationMap = new Map();

  translations.forEach(t => {
    if (t.id) {
      translationMap.set(t.id, t.vi || t);
      
      // Also update EN instructions and mistakes if they are provided and more detailed
      if (t.en) {
        translationMap.set(t.id + '_en', t.en);
      }
    }
  });

  // Merge translations
  for (const ex of exercises) {
    const trans = translationMap.get(ex.id);
    if (trans) {
      const instructionsVi = trans.instructions || trans.instruction_steps;
      const mistakesVi = trans.mistakes || trans.common_mistakes;

      if (instructionsVi && Array.isArray(instructionsVi)) {
        if (!ex.instruction_steps) ex.instruction_steps = { en: [] };
        ex.instruction_steps.vi = instructionsVi.map(s => s.trim());
      }

      if (mistakesVi && Array.isArray(mistakesVi)) {
        if (!ex.common_mistakes) ex.common_mistakes = { en: [] };
        ex.common_mistakes.vi = mistakesVi.map(s => s.trim());
      }

      // Also merge updated EN instructions and mistakes if available
      const enTrans = translationMap.get(ex.id + '_en');
      if (enTrans) {
        const instructionsEn = enTrans.instructions || enTrans.instruction_steps;
        const mistakesEn = enTrans.mistakes || enTrans.common_mistakes;

        if (instructionsEn && Array.isArray(instructionsEn)) {
          ex.instruction_steps.en = instructionsEn.map(s => s.trim());
        }
        if (mistakesEn && Array.isArray(mistakesEn)) {
          ex.common_mistakes.en = mistakesEn.map(s => s.trim());
        }
      }

      mergedCount++;
    }
  }

  if (mergedCount > 0) {
    fs.writeFileSync(MAIN_FILE_PATH, JSON.stringify(exercises, null, 2), 'utf-8');
    console.log(`\nSuccessfully merged ${mergedCount} translations into ${MAIN_FILE_PATH}!`);
    console.log(`Reload the app to synchronize the database.\n`);
  } else {
    console.warn('\nWarning: No matching exercise IDs found to merge.');
  }
}

main();
