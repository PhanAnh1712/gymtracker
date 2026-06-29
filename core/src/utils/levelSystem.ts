export const calculateLevel = (xp: number): number => {
  // Formula: XP required for Level L = 100 * L * (L - 1)
  // Therefore: xp / 100 = L^2 - L
  // L^2 - L - (xp/100) = 0
  // L = (1 + sqrt(1 + 4 * xp / 100)) / 2
  
  if (xp < 0) return 1;
  const level = Math.floor((1 + Math.sqrt(1 + 4 * (xp / 100))) / 2);
  return Math.max(1, level);
};

export const getXPRequiredForLevel = (level: number): number => {
  return 100 * level * (level - 1);
};

export const getRankTitle = (level: number): string => {
  if (level < 5) return 'Starter';
  if (level < 15) return 'Consistent';
  if (level < 30) return 'Builder';
  if (level < 50) return 'Strength Builder';
  if (level < 80) return 'Performer';
  return 'Elite';
};

export const getLevelProgress = (xp: number): { currentLevel: number; currentXPInLevel: number; xpNeededForNext: number; progress: number } => {
  const currentLevel = calculateLevel(xp);
  const xpForCurrent = getXPRequiredForLevel(currentLevel);
  const xpForNext = getXPRequiredForLevel(currentLevel + 1);
  
  const currentXPInLevel = xp - xpForCurrent;
  const xpNeededForNext = xpForNext - xpForCurrent;
  const progress = Math.max(0, Math.min(1, currentXPInLevel / xpNeededForNext));
  
  return {
    currentLevel,
    currentXPInLevel,
    xpNeededForNext,
    progress
  };
};
