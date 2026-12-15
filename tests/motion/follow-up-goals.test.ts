import { describe, expect, it } from 'vitest';
import { MOTION_FOLLOW_UP_GOALS, readMotionFollowUp } from '@/lib/motion/follow-up-goals';

describe('readMotionFollowUp', () => {
  it.each(['compare', 'units', 'delayed'] as const)('resolves %s to its preset goal', (key) => {
    const params = new URLSearchParams(`motion=${key}`);
    expect(readMotionFollowUp(params)).toBe(MOTION_FOLLOW_UP_GOALS.get(key));
  });

  it('ignores missing, blank, and unknown motion keys', () => {
    expect(readMotionFollowUp(new URLSearchParams())).toBeNull();
    expect(readMotionFollowUp(new URLSearchParams('motion=   '))).toBeNull();
    expect(readMotionFollowUp(new URLSearchParams('motion=arbitrary-user-text'))).toBeNull();
  });
});
