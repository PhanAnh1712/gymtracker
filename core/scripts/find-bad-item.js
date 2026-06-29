const fs = require('fs');
const path = require('path');

function sanitizeJsonString(rawText) {
  let inString = false;
  let escaped = false;
  let result = '';
  
  for (let i = 0; i < rawText.length; i++) {
    const char = rawText[i];
    
    if (char === '\\') {
      result += char;
      escaped = !escaped;
    } else if (char === '"') {
      result += char;
      if (!escaped) {
        inString = !inString;
      }
      escaped = false;
    } else if (inString && (char === '\n' || char === '\r')) {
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

const file = path.join(__dirname, '..', 'assets', 'exercises-dataset', 'Aidadichj.txt');
const raw = fs.readFileSync(file, 'utf-8');
const sanitized = sanitizeJsonString(raw);

// Find individual items by scanning balance of braces
let items = [];
let braceCount = 0;
let currentItem = '';
let inString = false;
let escaped = false;

for (let i = 0; i < sanitized.length; i++) {
  const char = sanitized[i];
  
  if (char === '\\') {
    currentItem += char;
    escaped = !escaped;
  } else if (char === '"') {
    currentItem += char;
    if (!escaped) inString = !inString;
    escaped = false;
  } else {
    currentItem += char;
    escaped = false;
    
    if (!inString) {
      if (char === '{') {
        braceCount++;
      } else if (char === '}') {
        braceCount--;
        if (braceCount === 0) {
          items.push(currentItem);
          currentItem = '';
        }
      }
    }
  }
}

console.log(`Found ${items.length} items to inspect.`);
for (let i = 0; i < items.length; i++) {
  let itemText = items[i].trim();
  if (itemText.startsWith('[')) itemText = itemText.substring(1).trim();
  if (itemText.endsWith(']')) itemText = itemText.substring(0, itemText.length - 1).trim();
  if (itemText.startsWith(',')) itemText = itemText.substring(1).trim();
  if (itemText.endsWith(',')) itemText = itemText.substring(0, itemText.length - 1).trim();
  
  try {
    JSON.parse(itemText);
  } catch (err) {
    console.log(`\nItem ${i} failed to parse!`);
    console.log(`Content snippet:`, itemText.substring(0, 300));
    console.error(`Error:`, err.message);
    break;
  }
}
