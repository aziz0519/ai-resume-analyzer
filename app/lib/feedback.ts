const isRecord = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const isScore = (value: unknown): value is number =>
  typeof value === 'number' && Number.isFinite(value);

export const isFeedback = (value: unknown): value is Feedback => {
  if (!isRecord(value) || !isScore(value.overallScore)) return false;

  const categories = ['ATS', 'toneAndStyle', 'content', 'structure', 'skills'] as const;
  return categories.every((key) => {
    const category = value[key];
    return isRecord(category) &&
      isScore(category.score) &&
      Array.isArray(category.tips) &&
      category.tips.every((tip: unknown) =>
        isRecord(tip) &&
        (tip.type === 'good' || tip.type === 'improve') &&
        typeof tip.tip === 'string' &&
        (key === 'ATS' || typeof tip.explanation === 'string')
      );
  });
};
