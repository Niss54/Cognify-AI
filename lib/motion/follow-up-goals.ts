export const MOTION_FOLLOW_UP_GOALS = new Map<string, string>([
  [
    'compare',
    'Draw two distance graphs with equal slopes and different starting distances. Ask who is ahead and who is faster.',
  ],
  [
    'units',
    'Use a tank filling problem to distinguish litres from litres per minute. Ask for both changes over the same interval.',
  ],
  [
    'delayed',
    'Tomorrow, ask students to compare two plants that start at different heights. Have them explain which grows faster without a graph.',
  ],
]);

/** Read a preset Motion Lab teaching goal from a query string without auto-submitting. */
export function readMotionFollowUp(search: { get(name: string): string | null }): string | null {
  const key = search.get('motion')?.trim();
  if (!key) return null;
  return MOTION_FOLLOW_UP_GOALS.get(key) ?? null;
}
