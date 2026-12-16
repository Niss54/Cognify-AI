// @vitest-environment jsdom
import { act, createElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  effectiveUserBio,
  roleLabelFor,
  useUserProfileStore,
} from '@/lib/store/user-profile';
import { AuthForm } from '@/components/auth/AuthForm';

(
  globalThis as typeof globalThis & { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const roots: Root[] = [];

afterEach(() => {
  for (const root of roots.splice(0)) act(() => root.unmount());
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('user-profile classroom role & personalization', () => {
  beforeEach(() => {
    useUserProfileStore.setState({
      classroomRole: 'learner',
      focusTopic: '',
      learningStyle: 'interactive',
      experienceLevel: 'intermediate',
      onboardingCompleted: false,
      bio: '',
      nickname: '',
    });
  });

  it('formats role labels and embeds personalization into effectiveUserBio', () => {
    expect(roleLabelFor('student')).toBe('Student');
    expect(roleLabelFor('teacher')).toBe('Teacher');
    expect(roleLabelFor('learner')).toBe('Self-Learner');

    const bio = effectiveUserBio({
      bio: 'High school physics',
      classroomRole: 'teacher',
      focusTopic: 'Kinematics',
      learningStyle: 'visual',
      experienceLevel: 'advanced',
    });
    expect(bio).toContain('High school physics');
    expect(bio).toContain('Role: Teacher');
    expect(bio).toContain('Focus: Kinematics');
    expect(bio).toContain('Style: visual');
    expect(bio).toContain('Level: advanced');
  });
});

describe('AuthForm ChatGPT UI, private demo access, and OTP flow', () => {
  it('renders Google, GitHub, email-first step, OTP mode, without exposing demo credentials', async () => {
    const fetchMock = vi.fn(async (input: RequestInfo | URL) => {
      if (String(input).includes('/api/auth/session')) {
        return new Response(
          JSON.stringify({
            googleEnabled: true,
            googleLoginUrl: '/api/auth/google',
            githubEnabled: true,
            githubLoginUrl: '/api/auth/github',
            judgeEnabled: true,
            emailAuthEnabled: true,
            resendEnabled: true,
            authenticated: false,
            provider: null,
            email: null,
            name: null,
            avatarUrl: null,
            ownerId: null,
          }),
          { status: 200 },
        );
      }
      return new Response(JSON.stringify({ ok: true }), { status: 200 });
    });
    vi.stubGlobal('fetch', fetchMock);

    const container = document.createElement('div');
    document.body.append(container);
    const root = createRoot(container);
    roots.push(root);

    await act(async () => {
      root.render(createElement(AuthForm, { initialMode: 'signin', variant: 'modal' }));
    });
    await act(async () => {
      await Promise.resolve();
    });

    expect(container.querySelector('[data-testid="auth-google-btn"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="auth-github-btn"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="auth-email-input"]')).toBeTruthy();

    // Judge demo credentials must NOT be rendered anywhere in the public auth UI
    expect(container.querySelector('[data-testid="auth-judge-toggle"]')).toBeNull();
    expect(container.querySelector('[data-testid="auth-judge-box"]')).toBeNull();

    expect(container.querySelector('input[type=email]')?.getAttribute('value') || '').toBe('');
    expect(container.querySelector('input[type=password]')).toBeNull();
    // Enter an email and click Continue to reach Password / Email OTP tabs
    const emailInput = container.querySelector<HTMLInputElement>(
      '[data-testid="auth-email-input"]',
    )!;
    await act(async () => {
      const setter = Object.getOwnPropertyDescriptor(
        window.HTMLInputElement.prototype,
        'value',
      )?.set;
      setter?.call(emailInput, 'learner@example.com');
      emailInput.dispatchEvent(new Event('input', { bubbles: true }));
    });
    await act(async () => {
      container.querySelector<HTMLFormElement>('form')?.dispatchEvent(
        new Event('submit', { bubbles: true, cancelable: true }),
      );
    });

    // Switch to OTP tab and verify OTP controls render
    await act(async () => {
      container.querySelector<HTMLButtonElement>('[data-testid="auth-tab-otp"]')?.click();
    });
    expect(container.querySelector('[data-testid="auth-otp-input"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="auth-send-otp-btn"]')).toBeTruthy();
  });
});
