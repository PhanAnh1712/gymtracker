/**
 * Curated Anime/Manga Hero Background Media
 * Categorized by training style (Push, Pull, Legs, Upper/Full, Rest)
 * for context-aware + randomized hero card illustrations.
 */

export const REST_IMAGES = [
  require('../../assets/images/anime_bg/1.png'), // Vinland Saga - Sitting calmly by the sea
  require('../../assets/images/anime_bg/2.png'), // Vinland Saga - Resting in open grass
  require('../../assets/images/anime_bg/14.png'), // Looking out at peaceful mountain valley
  require('../../assets/images/rest_day_bg_1.jpg'),
  require('../../assets/images/rest_day_bg_2.jpg'),
];

export const PUSH_IMAGES = [
  require('../../assets/images/anime_bg/17.png'), // One-arm push-up intense chest/delts/triceps
  require('../../assets/images/anime_bg/8.png'),  // One-arm handstand push-up
  require('../../assets/images/anime_bg/16.png'), // Handstand push-up outdoors
  require('../../assets/images/anime_bg/10.png'), // Shredded chest & abs
  require('../../assets/images/workout_day_bg_1.jpg'),
];

export const PULL_IMAGES = [
  require('../../assets/images/anime_bg/13.png'), // Garou back & lats shredded
  require('../../assets/images/anime_bg/6.png'),  // Metal Bat back view facing giant threat
  require('../../assets/images/anime_bg/9.png'),  // Post-workout towel, upper back/arms
  require('../../assets/images/workout_day_bg_2.jpg'),
];

export const LEGS_IMAGES = [
  require('../../assets/images/anime_bg/11.png'), // Rock Lee pure leg drive & grit
  require('../../assets/images/anime_bg/15.png'), // Sprinting forward conditioning
  require('../../assets/images/anime_bg/5.png'),  // Vagabond wide-stance leg drive
  require('../../assets/images/workout_day_bg_3.jpg'),
];

export const UPPER_FULL_IMAGES = [
  require('../../assets/images/anime_bg/3.png'),  // Berserk Guts heavy strength aura
  require('../../assets/images/anime_bg/4.png'),  // Vagabond Musashi stoic upper stance
  require('../../assets/images/anime_bg/7.png'),  // Saitama serious intensity
  require('../../assets/images/anime_bg/12.png'), // Deku fist raised determination
  require('../../assets/images/workout_day_bg_4.jpg'),
  require('../../assets/images/workout_day_bg_5.jpg'),
];

export type HeroCategory = 'rest' | 'push' | 'pull' | 'legs' | 'upper_full';

export function detectRoutineCategory(
  name: string = '',
  desc: string = '',
  isRest: boolean = false
): HeroCategory {
  if (isRest) return 'rest';

  const text = `${name} ${desc}`.toLowerCase();

  if (/(rest|nghỉ|phục hồi|recovery)/.test(text)) {
    return 'rest';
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
  seed: number = 0
) {
  const category = detectRoutineCategory(name, desc, isRest);
  return getHeroImageByCategory(category, dayIndex, seed);
}
