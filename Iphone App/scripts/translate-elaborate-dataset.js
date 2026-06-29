const fs = require('fs');
const path = require('path');

const PROJECT_ROOT = path.resolve(__dirname, '..');
const MAIN_JSON_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'exercises.json');
const TEMP_JSON_PATH = path.join(PROJECT_ROOT, 'assets', 'exercises-dataset', 'exercises_elaborated.json');

// User's API Key
const API_KEY = process.env.GEMINI_API_KEY || process.argv[2] || 'AQ.Ab8RN6KyVXacQceR7ScRUfb9OhUl0FdAUk_Z-s56-Bj_Xbb8yg';

// Models in order from lowest to highest (excluding Pro versions)
const MODELS = [
  'gemini-2.0-flash-lite',
  'gemini-2.5-flash-lite',
  'gemini-2.0-flash',
  'gemini-2.5-flash',
  'gemini-3.1-flash-lite',
  'gemini-3-flash-preview',
  'gemini-3.5-flash'
];

// Request delay in milliseconds (e.g. 4000ms = 15 requests per minute, perfect for Free Tier)
const REQUEST_DELAY = 4200;

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

async function callGemini(model, promptText) {
  try {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${API_KEY}`;
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              {
                text: promptText
              }
            ]
          }
        ],
        generationConfig: {
          responseMimeType: 'application/json'
        }
      })
    });

    if (!response.ok) {
      const errText = await response.text();
      // Throwing error so we fall back to the next model
      throw new Error(`Model ${model} returned ${response.status}: ${errText}`);
    }

    const data = await response.json();
    const rawJsonText = data.candidates[0].content.parts[0].text;
    return JSON.parse(rawJsonText);
  } catch (error) {
    console.error(`   [Error] ${error.message}`);
    return null;
  }
}

async function callGeminiWithFallback(promptText) {
  for (let i = 0; i < MODELS.length; i++) {
    const model = MODELS[i];
    console.log(`   Trying model: "${model}" ...`);
    const result = await callGemini(model, promptText);
    if (result && result.en && result.vi) {
      console.log(`   [Success] Using model: "${model}"`);
      return result;
    }
  }
  return null;
}

async function main() {
  console.log('--- Starting Exercise Detail Elaboration & Translation ---');
  console.log(`API Key: ${API_KEY.substring(0, 10)}...`);

  let exercises = [];
  let savePath = TEMP_JSON_PATH;

  // Load state: Resume from temp file if it exists, otherwise start from main json
  if (fs.existsSync(TEMP_JSON_PATH)) {
    console.log(`Resuming progress from: ${TEMP_JSON_PATH}`);
    exercises = JSON.parse(fs.readFileSync(TEMP_JSON_PATH, 'utf-8'));
  } else {
    console.log(`Starting new run from: ${MAIN_JSON_PATH}`);
    exercises = JSON.parse(fs.readFileSync(MAIN_JSON_PATH, 'utf-8'));
  }

  const total = exercises.length;
  let processed = exercises.filter(ex => ex.common_mistakes && ex.common_mistakes.vi).length;
  console.log(`Progress: ${processed} / ${total} exercises already processed.\n`);

  for (let i = 0; i < total; i++) {
    const ex = exercises[i];

    // Check if this exercise is already processed (has elaborated EN and VI instructions & mistakes)
    if (ex.common_mistakes && ex.common_mistakes.vi && ex.instruction_steps && ex.instruction_steps.vi) {
      continue;
    }

    console.log(`[${processed + 1}/${total}] Processing: "${ex.name}" (${ex.id}) ...`);

    // Prepare existing instructions description
    const shortInstructions = ex.instruction_steps && ex.instruction_steps.en
      ? ex.instruction_steps.en.map(s => `- ${s}`).join('\n')
      : '';

    // Token-efficient, concise prompt
    const prompt = `
Act as an elite fitness coach.
Provide concise, easy-to-follow, and practical step-by-step instructions (4-5 steps) and common mistakes (2-3 items) for the exercise below in English and Vietnamese.
Use short, direct bullet points. Avoid wordy explanations to save tokens. Keep terms natural for gym-goers (e.g. "siết cơ bụng", "gập người").

Exercise: "${ex.name}"
Target Muscle: "${ex.target}"
Equipment: "${ex.equipment}"
Existing Short Guide:
${shortInstructions}

Return the result STRICTLY as a JSON object with this exact schema:
{
  "en": {
    "instructions": [
      "Step 1...",
      "Step 2..."
    ],
    "mistakes": [
      "Mistake 1...",
      "Mistake 2..."
    ]
  },
  "vi": {
    "instructions": [
      "Bước 1...",
      "Bước 2..."
    ],
    "mistakes": [
      "Lỗi 1...",
      "Lỗi 2..."
    ]
  }
}
`;

    let success = false;
    let retries = 2;

    while (!success && retries > 0) {
      const result = await callGeminiWithFallback(prompt);
      if (result) {
        // Update the exercise metadata properties
        ex.instruction_steps = {
          en: result.en.instructions,
          vi: result.vi.instructions
        };
        ex.common_mistakes = {
          en: result.en.mistakes,
          vi: result.vi.mistakes
        };
        success = true;
      } else {
        retries--;
        if (retries > 0) {
          console.warn(`   Retrying all models in 10s... (${retries} retries left)`);
          await sleep(10000);
        }
      }
    }

    if (success) {
      processed++;
      // Save progress to the temporary file
      fs.writeFileSync(TEMP_JSON_PATH, JSON.stringify(exercises, null, 2), 'utf-8');
      console.log(`   Saved progress.`);
    } else {
      console.error(`   Failed to process "${ex.name}" after all models and retries. Pausing script.`);
      break;
    }

    // Delay to respect Rate Limit
    if (i < total - 1) {
      await sleep(REQUEST_DELAY);
    }
  }

  if (processed === total) {
    console.log('\nAll exercises elaborated successfully!');
    // Overwrite the main file and clean up the temp file
    fs.copyFileSync(TEMP_JSON_PATH, MAIN_JSON_PATH);
    fs.unlinkSync(TEMP_JSON_PATH);
    console.log(`Overwrote ${MAIN_JSON_PATH} and deleted temporary file.`);
    console.log('--- Migration & Elaboration completed! ---');
  } else {
    console.log(`\nScript paused. Completed ${processed} / ${total} exercises.`);
    console.log(`Run the script again to resume.`);
  }
}

main().catch(console.error);
