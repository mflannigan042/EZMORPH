/** Picture shapes the AI model accepts. Keep in step with AI_ASPECTS in functions/src/aiRules.ts. */
export const AI_ASPECTS = [
  { id: '1:1', ratio: 1 },
  { id: '4:5', ratio: 4 / 5 },
  { id: '5:4', ratio: 5 / 4 },
  { id: '3:2', ratio: 3 / 2 },
  { id: '2:3', ratio: 2 / 3 },
  { id: '4:3', ratio: 4 / 3 },
  { id: '3:4', ratio: 3 / 4 },
  { id: '16:9', ratio: 16 / 9 },
  { id: '9:16', ratio: 9 / 16 },
] as const;

/** The supported shape closest to width ÷ height, compared on a log scale so 2:1 and 1:2 are equally far from 1:1. */
export function closestAspect(width: number, height: number): string {
  const target = Math.log(Math.max(1, width) / Math.max(1, height));
  let best: (typeof AI_ASPECTS)[number] = AI_ASPECTS[0];
  for (const a of AI_ASPECTS) {
    if (Math.abs(Math.log(a.ratio) - target) < Math.abs(Math.log(best.ratio) - target)) best = a;
  }
  return best.id;
}
