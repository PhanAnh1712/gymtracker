// Auto-generated mapping for local exercise illustrations
export const EXERCISE_IMAGES: Record<string, any> = {
  barbell_bench_press: require('@/assets/images/exercises/barbell_bench_press.jpg'),
  dumbbell_bench_press: require('@/assets/images/exercises/dumbbell_bench_press.jpg'),
  push_up: require('@/assets/images/exercises/push_up.jpg'),
  deadlift: require('@/assets/images/exercises/deadlift.jpg'),
  pull_up: require('@/assets/images/exercises/pull_up.jpg'),
  barbell_back_squat: require('@/assets/images/exercises/barbell_back_squat.jpg'),
  overhead_press: require('@/assets/images/exercises/overhead_press.jpg'),
  barbell_curl: require('@/assets/images/exercises/barbell_curl.jpg'),
  plank: require('@/assets/images/exercises/plank.jpg'),
  ab_crunch: require('@/assets/images/exercises/ab_crunch.jpg'),
};

export const getExerciseImage = (key: string | null | undefined): any => {
  if (!key) return null;
  return EXERCISE_IMAGES[key] || null;
};
