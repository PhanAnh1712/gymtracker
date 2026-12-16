import type { Exercise } from '@/database/db';

const EXOTIC_MODIFIERS = [
  'exercise ball',
  'stability ball',
  'bosu',
  'medicine ball',
  'resistance band',
  'band ',
  'assisted',
  'smith',
  'suspended',
  'trx',
  'kneeling',
  'single leg',
  'one leg',
  'with leg raise',
  'on ball',
  'over ball',
  'plyo',
  'clap',
  'archer',
  'typewriter',
  'spiderman',
  'handstand',
  'wall ',
];

/**
 * Normalize text for forgiving search matching:
 * - Lowercases
 * - Removes Vietnamese diacritics
 * - Turns hyphens/slashes/punctuation into spaces and collapses whitespace
 */
export function normalizeSearchText(str: string): string {
  return (str || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[-_/(),.]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Compact form without spaces so "pushup", "push-up", "push up" all match identically.
 */
function compactText(str: string): string {
  return str.replace(/\s+/g, '');
}

/**
 * Smart relevance-ranked exercise search.
 * Canonical / exact / short base movements (e.g. "Push-Up", "Bench Press", "Pull-Up")
 * always rank first ahead of exotic variations ("Assisted Push-Up on Exercise Ball").
 */
export function searchAndRankExercises<T extends Pick<Exercise, 'name' | 'primary_muscle' | 'equipment'>>(
  exercises: T[],
  rawQuery: string
): T[] {
  const normQuery = normalizeSearchText(rawQuery);
  if (!normQuery) return exercises;

  const compactQuery = compactText(normQuery);
  const queryTokens = normQuery.split(' ').filter(Boolean);

  const scored: Array<{ item: T; score: number }> = [];

  for (const ex of exercises) {
    const normName = normalizeSearchText(ex.name);
    const compactName = compactText(normName);
    const normMuscle = normalizeSearchText(ex.primary_muscle || '');
    const normEquip = normalizeSearchText(ex.equipment || '');

    let score = 0;

    // 1. Exact canonical match ("push up" === "push-up" === "pushup")
    if (normName === normQuery || compactName === compactQuery) {
      score = 1200;
    }
    // 2. Starts with exact query phrase ("push-up (wide grip)", "push up plus")
    else if (normName.startsWith(normQuery + ' ') || compactName.startsWith(compactQuery)) {
      score = 860;
    }
    // 3. Ends with exact query phrase ("incline push up", "diamond push up", "barbell bench press")
    else if (normName.endsWith(' ' + normQuery)) {
      score = 720;
    }
    // 4. Contains exact phrase as whole word boundary
    else if ((' ' + normName + ' ').includes(' ' + normQuery + ' ')) {
      score = 580;
    }
    // 5. Contains compact phrase (handles "pushup" inside "diamond pushup")
    else if (compactName.includes(compactQuery)) {
      score = 500;
    }
    // 6. All query tokens appear in the exercise name
    else if (queryTokens.length > 1 && queryTokens.every((tk) => normName.includes(tk))) {
      score = 380;
    }
    // 7. All query tokens match across name + primary muscle + equipment
    else if (
      queryTokens.every(
        (tk) => normName.includes(tk) || normMuscle.includes(tk) || normEquip.includes(tk)
      )
    ) {
      score = 180;
    } else {
      continue; // Not a match
    }

    // Simplicity bonus: fewer extra words = more canonical base exercise
    const nameWords = normName.split(' ').filter(Boolean);
    const extraWords = Math.max(0, nameWords.length - queryTokens.length);
    score -= extraWords * 16;

    // Penalize exotic / niche modifiers unless the user explicitly searched for them
    for (const mod of EXOTIC_MODIFIERS) {
      if (normName.includes(mod) && !normQuery.includes(mod.trim())) {
        score -= 48;
      }
    }

    // Small bonus for shorter character length as tiebreaker
    score -= Math.min(30, normName.length * 0.4);

    scored.push({ item: ex, score });
  }

  scored.sort((a, b) => {
    if (b.score !== a.score) return b.score - a.score;
    return a.item.name.localeCompare(b.item.name);
  });

  return scored.map((s) => s.item);
}
