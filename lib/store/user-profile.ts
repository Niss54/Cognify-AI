/**
 * User Profile Store
 *
 * Persists avatar, nickname, bio, and classroom personalization through the
 * `@cognify-ai/storage` KVStore in the `account` scope: this is the learner's
 * own identity, carried cleanly across devices when server-backed.
 */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { createKVPersistStorage, purgeLegacyPersistKey } from '@/lib/store/kv-persist';

const recovery: { rehydrate?: () => void | Promise<void> } = {};

/** Predefined avatar options */
export const AVATAR_OPTIONS = [
  '/avatars/user.png',
  '/avatars/teacher-2.png',
  '/avatars/assist-2.png',
  '/avatars/clown-2.png',
  '/avatars/curious-2.png',
  '/avatars/note-taker-2.png',
  '/avatars/thinker-2.png',
] as const;

export type ClassroomRole = 'student' | 'teacher' | 'learner';
export type LearningStyle = 'interactive' | 'visual' | 'socratic';
export type ExperienceLevel = 'beginner' | 'intermediate' | 'advanced';

export interface UserProfileState {
  /** Local avatar path or data-URL (for custom uploads) */
  avatar: string;
  nickname: string;
  bio: string;
  classroomRole: ClassroomRole;
  focusTopic: string;
  learningStyle: LearningStyle;
  experienceLevel: ExperienceLevel;
  onboardingCompleted: boolean;
  setAvatar: (avatar: string) => void;
  setNickname: (nickname: string) => void;
  setBio: (bio: string) => void;
  setClassroomRole: (classroomRole: ClassroomRole) => void;
  setFocusTopic: (focusTopic: string) => void;
  setLearningStyle: (learningStyle: LearningStyle) => void;
  setExperienceLevel: (experienceLevel: ExperienceLevel) => void;
  setOnboardingCompleted: (completed: boolean) => void;
}

export function roleLabelFor(role: ClassroomRole): string {
  switch (role) {
    case 'teacher':
      return 'Teacher';
    case 'student':
      return 'Student';
    default:
      return 'Self-Learner';
  }
}

export function effectiveUserBio(
  state: Pick<
    UserProfileState,
    'bio' | 'classroomRole' | 'focusTopic' | 'learningStyle' | 'experienceLevel'
  >,
): string | undefined {
  const parts: string[] = [];
  if (state.classroomRole) parts.push(`Role: ${roleLabelFor(state.classroomRole)}`);
  if (state.focusTopic.trim()) parts.push(`Focus: ${state.focusTopic.trim()}`);
  if (state.learningStyle) parts.push(`Style: ${state.learningStyle}`);
  if (state.experienceLevel) parts.push(`Level: ${state.experienceLevel}`);
  const summary = parts.join(' | ');
  const custom = state.bio.trim();
  if (custom && summary) return `${custom}\n[${summary}]`;
  return custom || (summary ? `[${summary}]` : undefined);
}

export const useUserProfileStore = create<UserProfileState>()(
  persist(
    (set) => ({
      avatar: AVATAR_OPTIONS[0],
      nickname: '',
      bio: '',
      classroomRole: 'learner',
      focusTopic: '',
      learningStyle: 'interactive',
      experienceLevel: 'intermediate',
      onboardingCompleted: false,
      setAvatar: (avatar) => set({ avatar }),
      setNickname: (nickname) => set({ nickname }),
      setBio: (bio) => set({ bio }),
      setClassroomRole: (classroomRole) => set({ classroomRole }),
      setFocusTopic: (focusTopic) => set({ focusTopic }),
      setLearningStyle: (learningStyle) => set({ learningStyle }),
      setExperienceLevel: (experienceLevel) => set({ experienceLevel }),
      setOnboardingCompleted: (onboardingCompleted) => set({ onboardingCompleted }),
    }),
    {
      name: 'user-profile-storage',
      storage: createKVPersistStorage<UserProfileState>('account', {
        onWriteRefused: () => recovery.rehydrate?.(),
      }),
    },
  ),
);

recovery.rehydrate = () => useUserProfileStore.persist.rehydrate();
purgeLegacyPersistKey('user-profile-storage');
