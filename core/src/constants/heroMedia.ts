/**
 * Curated 3D Anatomical Mannequin Hero Background Media
 * Categorized by training style (Push, Pull, Legs, Upper/Full, Rest)
 * for context-aware + randomized hero card illustrations.
 */

export const REST_IMAGES = [
  require('../../assets/images/hero_3d/rest_1.jpg'),
  require('../../assets/images/hero_3d/rest_2.jpg'),
  require('../../assets/images/hero_3d/rest_3.jpg'),
];

export const PUSH_IMAGES = [
  require('../../assets/images/hero_3d/push_1.jpg'),
  require('../../assets/images/hero_3d/push_2.jpg'),
  require('../../assets/images/hero_3d/push_3.jpg'),
];

export const PULL_IMAGES = [
  require('../../assets/images/hero_3d/pull_1.jpg'),
  require('../../assets/images/hero_3d/pull_2.jpg'),
  require('../../assets/images/hero_3d/pull_3.jpg'),
];

export const LEGS_IMAGES = [
  require('../../assets/images/hero_3d/legs_1.jpg'),
  require('../../assets/images/hero_3d/legs_2.jpg'),
  require('../../assets/images/hero_3d/legs_3.jpg'),
];

export const UPPER_FULL_IMAGES = [
  require('../../assets/images/hero_3d/upper_1.jpg'),
  require('../../assets/images/hero_3d/upper_2.jpg'),
  require('../../assets/images/hero_3d/upper_3.jpg'),
];

export type HeroCategory = 'rest' | 'push' | 'pull' | 'legs' | 'upper_full';

export function detectRoutineCategory(
  name: string = '',
  desc: string = '',
  isRest: boolean = false,
  targetMuscles: string[] = []
): HeroCategory {
  if (isRest) return 'rest';

  const title = name.toLowerCase();
  const text = `${name} ${desc}`.toLowerCase();

  // Only check title for rest keywords so descriptions mentioning "nghỉ 90s" don't misclassify workout days
  if (/(rest|nghỉ|phục hồi|recovery)/.test(title)) {
    return 'rest';
  }
  if (/(upper|thân trên|full body|toàn thân)/.test(title)) {
    return 'upper_full';
  }
  if (/(lower|thân dưới|leg|chân|đùi|mông|squat)/.test(title)) {
    return 'legs';
  }
  if (/(push|đẩy|ngực|chest|vai|shoulder|tay sau|tricep|bench)/.test(title)) {
    return 'push';
  }
  if (/(pull|kéo|lưng|xô|back|lat|tay trước|bicep|row|deadlift)/.test(title)) {
    return 'pull';
  }
  if (/(push|đẩy|ngực|chest|vai|shoulder|tay sau|tricep|bench)/.test(text)) {
    return 'push';
  }
  if (/(pull|kéo|lưng|xô|back|lat|tay trước|bicep|row|deadlift)/.test(text)) {
    return 'pull';
  }
  if (/(leg|chân|đùi|mông|squat|quad|hamstring|glute|calf|bắp chân|cardio|core|bụng)/.test(text)) {
    return 'legs';
  }

  // Fallback to actual targeted muscles if routine has a generic name (e.g. "Day 1")
  if (targetMuscles.length > 0) {
    const mText = targetMuscles.join(' ').toLowerCase();
    if (/(back|lat|bicep|trap|forearm|rear delt|lưng|xô|tay trước)/.test(mText)) return 'pull';
    if (/(chest|pec|shoulder|delt|tricep|ngực|vai|tay sau)/.test(mText)) return 'push';
    if (/(leg|quad|hamstring|glute|calf|calves|chân|đùi|mông)/.test(mText)) return 'legs';
  }

  return 'upper_full';
}

export function getHeroImageByCategory(
  category: HeroCategory,
  indexOffset: number = 0,
  seed: number = 0
) {
  const pool =
    category === 'rest'
      ? REST_IMAGES
      : category === 'push'
      ? PUSH_IMAGES
      : category === 'pull'
      ? PULL_IMAGES
      : category === 'legs'
      ? LEGS_IMAGES
      : UPPER_FULL_IMAGES;

  const idx = Math.abs(seed + indexOffset) % pool.length;
  return pool[idx];
}

export function getHeroImageForRoutine(
  name: string,
  desc: string,
  isRest: boolean,
  dayIndex: number,
  seed: number = 0,
  targetMuscles: string[] = []
) {
  const category = detectRoutineCategory(name, desc, isRest, targetMuscles);
  return getHeroImageByCategory(category, dayIndex, seed);
}
