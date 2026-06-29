const fs = require('fs');
const path = require('path');

const content = fs.readFileSync(path.join(__dirname, '../src/context/LanguageContext.tsx'), 'utf8');

// Use regex to extract en and vi objects
const enMatch = content.match(/en:\s*\{([\s\S]*?)\},\s*vi:/);
const viMatch = content.match(/vi:\s*\{([\s\S]*?)\}\s*\}\s*;/);

if (!enMatch || !viMatch) {
  console.error("Failed to parse translations");
  process.exit(1);
}

function parseObj(str) {
  const result = {};
  // Regex to match 'key': 'value' or "key": "value"
  const regex = /(?:'|")([^'"]+)(?:'|")\s*:\s*(?:'|")([\s\S]*?)(?:'|"),?/g;
  let match;
  while ((match = regex.exec(str)) !== null) {
    result[match[1]] = match[2].replace(/\\'/g, "'").replace(/\\"/g, '"');
  }
  return result;
}

const en = parseObj(enMatch[1]);
const vi = parseObj(viMatch[1]);

// Ensure directory exists
fs.mkdirSync(path.join(__dirname, '../src/locales'), { recursive: true });

fs.writeFileSync(path.join(__dirname, '../src/locales/en.arb'), JSON.stringify(en, null, 2), 'utf8');
fs.writeFileSync(path.join(__dirname, '../src/locales/vi.arb'), JSON.stringify(vi, null, 2), 'utf8');

console.log("Successfully synchronized en.arb and vi.arb!");
console.log("English keys count:", Object.keys(en).length);
console.log("Vietnamese keys count:", Object.keys(vi).length);
