'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import {
  BookOpen,
  Check,
  Compass,
  FlaskConical,
  GraduationCap,
  Library,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  SquarePlus,
  UserRound,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { WorkbenchShellExtensionsProvider } from '@/lib/workbench/shell-extensions';
import { AuthForm, type AuthSessionStatus } from '@/components/auth/AuthForm';
import TrueFocus from '@/components/ui/true-focus';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { UserProfileCard } from '@/components/user-profile';
import {
  roleLabelFor,
  useUserProfileStore,
  type ClassroomRole,
  type ExperienceLevel,
  type LearningStyle,
} from '@/lib/store/user-profile';

interface HostAuthContextValue {
  readonly session: AuthSessionStatus | null;
  readonly openAuthModal: (mode?: 'signin' | 'signup') => void;
  readonly openPersonalization: () => void;
  readonly openProfileModal: () => void;
  readonly openOnboarding: () => void;
  readonly signOut: () => Promise<void>;
  readonly refreshSession: () => Promise<void>;
}

const HostAuthContext = createContext<HostAuthContextValue | null>(null);

export function useCognifyHostAuth(): HostAuthContextValue | null {
  return useContext(HostAuthContext);
}

const ROLE_CARDS: ReadonlyArray<{
  readonly id: ClassroomRole;
  readonly title: string;
  readonly desc: string;
  readonly icon: typeof GraduationCap;
}> = [
  {
    id: 'student',
    title: 'Student',
    desc: 'Interactive explanations, practice quizzes, and guided problem solving.',
    icon: GraduationCap,
  },
  {
    id: 'teacher',
    title: 'Teacher / Educator',
    desc: 'Design live multi-agent classrooms, lesson slides, and diagnostic labs.',
    icon: Users,
  },
  {
    id: 'learner',
    title: 'Self-Learner',
    desc: 'Deep exploration, visual whiteboard walkthroughs, and self-paced labs.',
    icon: BookOpen,
  },
];

const TOPIC_SUGGESTIONS = [
  'Physics & Motion',
  'Mathematics',
  'Computer Science',
  'Biology & Chemistry',
  'Economics & History',
  'Languages',
] as const;

const STYLE_OPTIONS: ReadonlyArray<{
  readonly id: LearningStyle;
  readonly title: string;
  readonly desc: string;
}> = [
  {
    id: 'interactive',
    title: 'Interactive Lab',
    desc: 'Experiments, predictions, and hands-on simulations first.',
  },
  {
    id: 'visual',
    title: 'Visual Whiteboard & Slides',
    desc: 'Step-by-step diagrams, annotated formulas, and clear structure.',
  },
  {
    id: 'socratic',
    title: 'Multi-Agent Class Discussion',
    desc: 'Learn alongside an AI teacher and questioning classmates.',
  },
];

const LEVEL_OPTIONS: ReadonlyArray<{ readonly id: ExperienceLevel; readonly label: string }> = [
  { id: 'beginner', label: 'Foundations' },
  { id: 'intermediate', label: 'Intermediate' },
  { id: 'advanced', label: 'Advanced' },
];

export function CognifyHostShellProvider({ children }: { readonly children: ReactNode }) {
  const [session, setSession] = useState<AuthSessionStatus | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'signin' | 'signup'>('signin');
  const [personalizationOpen, setPersonalizationOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [onboardingOpen, setOnboardingOpen] = useState(false);

  const avatar = useUserProfileStore((s) => s.avatar);
  const nickname = useUserProfileStore((s) => s.nickname);
  const classroomRole = useUserProfileStore((s) => s.classroomRole);
  const focusTopic = useUserProfileStore((s) => s.focusTopic);
  const onboardingCompleted = useUserProfileStore((s) => s.onboardingCompleted);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/session', { cache: 'no-store' });
      if (!res.ok) return;
      const data = (await res.json()) as AuthSessionStatus;
      setSession(data);

      if (data.authenticated) {
        let shouldShowOnboarding = false;
        try {
          if (sessionStorage.getItem('cognify.needsOnboarding') === '1') {
            shouldShowOnboarding = true;
            sessionStorage.removeItem('cognify.needsOnboarding');
          }
        } catch {
          // ignore
        }
        if (shouldShowOnboarding && !useUserProfileStore.getState().onboardingCompleted) {
          setOnboardingOpen(true);
        }
      }
    } catch {
      // keep previous session snapshot
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/auth/session', { cache: 'no-store', signal: controller.signal })
      .then((res) => (res.ok ? res.json() : null))
      .then((data: AuthSessionStatus | null) => {
        if (!data) return;
        setSession(data);
        if (data.authenticated) {
          let shouldShowOnboarding = false;
          try {
            if (sessionStorage.getItem('cognify.needsOnboarding') === '1') {
              shouldShowOnboarding = true;
              sessionStorage.removeItem('cognify.needsOnboarding');
            }
          } catch {
            // ignore
          }
          if (shouldShowOnboarding && !useUserProfileStore.getState().onboardingCompleted) {
            setOnboardingOpen(true);
          }
        }
      })
      .catch(() => undefined);
    const handleAuthChange = () => void refreshSession();
    window.addEventListener('auth-change', handleAuthChange);
    return () => {
      controller.abort();
      window.removeEventListener('auth-change', handleAuthChange);
    };
  }, [refreshSession]);

  const openAuthModal = useCallback((mode: 'signin' | 'signup' = 'signin') => {
    setAuthModalMode(mode);
    setAuthModalOpen(true);
  }, []);

  const signOut = useCallback(async () => {
    try {
      await fetch('/api/auth/email', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'signout' }),
      });
    } finally {
      setSession((prev) =>
        prev
          ? { ...prev, authenticated: false, provider: null, email: null, name: null, ownerId: null }
          : null,
      );
      window.dispatchEvent(new Event('auth-change'));
      window.location.href = '/';
    }
  }, []);

  const openPersonalization = useCallback(() => setPersonalizationOpen(true), []);
  const openProfileModal = useCallback(() => setProfileOpen(true), []);
  const openOnboarding = useCallback(() => setOnboardingOpen(true), []);

  const ctxValue = useMemo<HostAuthContextValue>(
    () => ({
      session,
      openAuthModal,
      openPersonalization,
      openProfileModal,
      openOnboarding,
      signOut,
      refreshSession,
    }),
    [
      session,
      openAuthModal,
      openPersonalization,
      openProfileModal,
      openOnboarding,
      signOut,
      refreshSession,
    ],
  );

  const roleText = roleLabelFor(classroomRole);

  const extensions = useMemo(() => {
    const signedIn = Boolean(session?.authenticated);
    const resolvedName =
      (signedIn ? session?.name || session?.email?.split('@')[0] : undefined) ||
      nickname ||
      roleText;
    const providerTag =
      session?.provider === 'judge'
        ? 'Hackathon Judge'
        : session?.provider === 'github'
          ? 'GitHub'
          : session?.provider === 'google'
            ? 'Google'
            : session?.provider === 'email'
              ? 'Email'
              : null;

    return {
      identity: {
        signedIn,
        name: resolvedName,
        avatarUrl: (signedIn ? session?.avatarUrl : null) || avatar || undefined,
        detail: session?.email || (signedIn ? providerTag || roleText : undefined),
        signIn: {
          label: 'Log in or sign up',
          onSelect: () => openAuthModal('signin'),
          hint: 'Google, GitHub & Email OTP',
        },
        onSignOut: signedIn ? () => void signOut() : undefined,
      },
      accountSummary: (
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-foreground/90">{roleText} mode</span>
          <span className="truncate text-muted-foreground">
            {focusTopic || (providerTag ? `${providerTag} account` : 'Personalize AI')}
          </span>
        </div>
      ),
      accountMenuItems: [
        {
          id: 'personalization',
          label: 'Personalization',
          icon: SlidersHorizontal,
          trailing: roleText,
          onSelect: () => setPersonalizationOpen(true),
        },
        {
          id: 'profile',
          label: 'Profile',
          icon: UserRound,
          onSelect: () => setProfileOpen(true),
        },
      ],
      navItems: [
        {
          id: 'motion-lab',
          label: 'Motion Lab',
          icon: FlaskConical,
          href: '/motion/index.html',
          tag: 'Lab',
        },
        {
          id: 'quick-create',
          label: 'Quick Create',
          icon: SquarePlus,
          href: '/workbench/new',
        },
        {
          id: 'all-pages',
          label: 'Labs & Pages',
          icon: Compass,
          render: () => <LabsDirectoryView />,
        },
      ],
    };
  }, [session, nickname, roleText, avatar, focusTopic, openAuthModal, signOut]);

  return (
    <HostAuthContext.Provider value={ctxValue}>
      <WorkbenchShellExtensionsProvider value={extensions}>
        {children}

        {/* ChatGPT-style Auth Popup Modal */}
        <Dialog open={authModalOpen} onOpenChange={setAuthModalOpen}>
          <DialogContent
            showCloseButton={false}
            className="w-auto max-w-[420px] border-0 bg-transparent p-0 shadow-none"
          >
            <DialogTitle className="sr-only">Log in or sign up to Cognify AI</DialogTitle>
            <DialogDescription className="sr-only">
              Authenticate with Google, GitHub, Email OTP, or Password.
            </DialogDescription>
            <AuthForm
              key={authModalMode}
              initialMode={authModalMode}
              variant="modal"
              initialSession={session}
              onClose={() => setAuthModalOpen(false)}
              onAuthenticated={({ isNewSignup }) => {
                setAuthModalOpen(false);
                void refreshSession();
                if (isNewSignup || !onboardingCompleted) {
                  setOnboardingOpen(true);
                } else {
                  toast.success('Signed in to Cognify AI');
                }
              }}
            />
          </DialogContent>
        </Dialog>

        {/* Personalization Modal */}
        <PersonalizationModal
          open={personalizationOpen}
          onOpenChange={setPersonalizationOpen}
          onLaunchWizard={() => {
            setPersonalizationOpen(false);
            setOnboardingOpen(true);
          }}
        />

        {/* Profile Modal */}
        <ProfileModal open={profileOpen} onOpenChange={setProfileOpen} session={session} />

        {/* 3-Question Post-Signup Classroom Setup Modal */}
        <OnboardingWizardModal open={onboardingOpen} onOpenChange={setOnboardingOpen} />
      </WorkbenchShellExtensionsProvider>
    </HostAuthContext.Provider>
  );
}

function PersonalizationModal({
  open,
  onOpenChange,
  onLaunchWizard,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onLaunchWizard: () => void;
}) {
  const classroomRole = useUserProfileStore((s) => s.classroomRole);
  const focusTopic = useUserProfileStore((s) => s.focusTopic);
  const learningStyle = useUserProfileStore((s) => s.learningStyle);
  const experienceLevel = useUserProfileStore((s) => s.experienceLevel);
  const setClassroomRole = useUserProfileStore((s) => s.setClassroomRole);
  const setFocusTopic = useUserProfileStore((s) => s.setFocusTopic);
  const setLearningStyle = useUserProfileStore((s) => s.setLearningStyle);
  const setExperienceLevel = useUserProfileStore((s) => s.setExperienceLevel);
  const setOnboardingCompleted = useUserProfileStore((s) => s.setOnboardingCompleted);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="personalization-dialog"
        className="max-w-[500px] rounded-3xl border border-black/10 bg-white p-6 dark:border-white/12 dark:bg-[#2f2f2f]"
      >
        <div className="space-y-5">
          <div>
            <DialogTitle className="text-lg font-semibold">Classroom Personalization</DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted-foreground">
              Choose how Cognify AI teachers and classmates adapt lessons, examples, and labs for you.
            </DialogDescription>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Your Classroom Role</label>
            <div className="grid gap-2 sm:grid-cols-3">
              {ROLE_CARDS.map((item) => {
                const Icon = item.icon;
                const active = classroomRole === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    data-testid={`personalization-role-${item.id}`}
                    onClick={() => setClassroomRole(item.id)}
                    className={`cursor-pointer rounded-2xl border p-3 text-left transition ${
                      active
                        ? 'border-neutral-900 bg-neutral-100 dark:border-white/50 dark:bg-[#3a3a3a]'
                        : 'border-black/10 hover:bg-neutral-50 dark:border-white/10 dark:bg-[#212121] dark:hover:bg-[#2a2a2a]'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <Icon className="size-4 text-foreground/80" />
                      {active ? <Check className="size-3.5 text-emerald-500" /> : null}
                    </div>
                    <div className="mt-2 text-xs font-semibold">{item.title}</div>
                    <div className="mt-0.5 text-[11px] leading-snug text-muted-foreground">
                      {item.desc}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Primary Subject / Goal</label>
            <input
              type="text"
              value={focusTopic}
              onChange={(e) => setFocusTopic(e.target.value)}
              placeholder="e.g., Physics kinematics, Linear algebra, Calculus..."
              maxLength={80}
              className="h-10 w-full rounded-xl border border-black/10 bg-background px-3 text-sm outline-none focus:border-foreground/40 dark:border-white/15 dark:bg-[#212121]"
            />
            <div className="flex flex-wrap gap-1.5">
              {TOPIC_SUGGESTIONS.map((topic) => (
                <button
                  key={topic}
                  type="button"
                  onClick={() => setFocusTopic(topic)}
                  className={`cursor-pointer rounded-full border px-2.5 py-1 text-[11px] transition ${
                    focusTopic === topic
                      ? 'border-foreground/40 bg-foreground/10 font-medium'
                      : 'border-black/10 text-muted-foreground hover:text-foreground dark:border-white/10'
                  }`}
                >
                  {topic}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-medium text-muted-foreground">Preferred Style & Level</label>
            <div className="grid gap-2 sm:grid-cols-3">
              {STYLE_OPTIONS.map((style) => (
                <button
                  key={style.id}
                  type="button"
                  onClick={() => setLearningStyle(style.id)}
                  className={`cursor-pointer rounded-xl border px-3 py-2 text-left text-xs transition ${
                    learningStyle === style.id
                      ? 'border-neutral-900 bg-neutral-100 font-medium dark:border-white/50 dark:bg-[#3a3a3a]'
                      : 'border-black/10 text-muted-foreground dark:border-white/10 dark:bg-[#212121]'
                  }`}
                >
                  <div>{style.title}</div>
                </button>
              ))}
            </div>
            <div className="flex gap-2 pt-1">
              {LEVEL_OPTIONS.map((lvl) => (
                <button
                  key={lvl.id}
                  type="button"
                  onClick={() => setExperienceLevel(lvl.id)}
                  className={`flex-1 cursor-pointer rounded-full border py-1.5 text-xs transition ${
                    experienceLevel === lvl.id
                      ? 'border-neutral-900 bg-neutral-900 font-medium text-white dark:border-white dark:bg-white dark:text-[#171717]'
                      : 'border-black/10 text-muted-foreground dark:border-white/10'
                  }`}
                >
                  {lvl.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex items-center justify-between border-t border-black/10 pt-3 dark:border-white/10">
            <button
              type="button"
              onClick={onLaunchWizard}
              className="cursor-pointer text-xs text-muted-foreground underline hover:text-foreground"
            >
              Run 3-step account setup
            </button>
            <button
              type="button"
              onClick={() => {
                setOnboardingCompleted(true);
                onOpenChange(false);
                toast.success(`Saved ${roleLabelFor(classroomRole)} preferences`);
              }}
              className="cursor-pointer rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
            >
              Save preferences
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

function LabsDirectoryView() {
  const cards: ReadonlyArray<{
    readonly title: string;
    readonly desc: string;
    readonly href: string;
    readonly badge: string;
    readonly icon: typeof FlaskConical;
  }> = [
    {
      title: 'Motion Lab',
      desc: 'Zero-login distance-time reasoning diagnostic with dual Light/Dark mode and offline support.',
      href: '/motion/index.html',
      badge: 'Live · No credits',
      icon: FlaskConical,
    },
    {
      title: 'My courses',
      desc: 'Browse generated and imported classrooms, organize folders, and import classroom archives.',
      href: '/workspace?view=courses',
      badge: 'Studio',
      icon: BookOpen,
    },
    {
      title: 'Knowledge base',
      desc: 'Upload PDFs, PPTX decks, docs, audio, and video materials (with security scanning).',
      href: '/workspace?view=library',
      badge: 'Studio',
      icon: Library,
    },
    {
      title: 'Quick Create Classroom',
      desc: 'Direct classic launcher for starting a new topic or uploading a handout.',
      href: '/workbench/new',
      badge: 'Launcher',
      icon: SquarePlus,
    },
    {
      title: 'Project Studio (PBL)',
      desc: 'Guided Python & Java project-based learning workspace (when enabled on this server).',
      href: '/launch/pbl',
      badge: 'Flag-gated',
      icon: Sparkles,
    },
    {
      title: 'Sandbox Lab',
      desc: 'Interactive sandbox developer lab environment (when enabled on this server).',
      href: '/launch/sandbox',
      badge: 'Flag-gated',
      icon: Compass,
    },
    {
      title: 'Account & Sign in',
      desc: 'Full-screen sign-in, sign-up, password reset, Google, GitHub, and Email OTP.',
      href: '/login',
      badge: 'Auth',
      icon: ShieldCheck,
    },
    {
      title: 'Privacy & Terms',
      desc: 'Platform privacy policy, terms of use, and offline fallback page.',
      href: '/privacy',
      badge: 'Info',
      icon: Users,
    },
  ];
  return (
    <main
      data-testid="labs-directory-view"
      className="mx-auto w-full max-w-[960px] flex-1 overflow-y-auto px-5 py-8 sm:px-8"
    >
      <div className="mb-6">
        <h1 className="text-2xl font-semibold tracking-tight">Labs &amp; Pages</h1>
        <p className="mt-1 text-sm text-muted-foreground">
          Direct shortcuts to every Cognify AI screen, lab, and launcher in one place.
        </p>
      </div>
      <a
        href="/motion/index.html"
        data-testid="motion-lab-truefocus-spotlight"
        className="mb-6 flex flex-col items-center gap-3 rounded-2xl border border-[#722ed1]/20 bg-gradient-to-br from-[#722ed1]/[0.06] via-white to-[#5227ff]/[0.05] px-5 py-7 text-center transition hover:border-[#722ed1]/45 dark:border-[#8b47ea]/25 dark:from-[#722ed1]/15 dark:via-[#232326] dark:to-[#5227ff]/10 dark:hover:border-[#8b47ea]/50"
      >
        <span className="inline-flex items-center gap-1.5 rounded-full bg-[#722ed1]/10 px-3 py-1 text-[11px] font-semibold tracking-wide text-[#722ed1] uppercase dark:bg-[#8b47ea]/20 dark:text-[#c4b5fd]">
          <FlaskConical className="size-3.5" aria-hidden="true" />
          Motion Lab · Interactive Physics
        </span>
        <div className="my-1 w-full overflow-x-clip py-2">
          <TrueFocus
            sentence="Predict Observe Understand"
            manualMode={false}
            focusStyle="brackets"
            easing="smooth"
            order="sequential"
            blurAmount={3.5}
            focusScale={1.04}
            unfocusedOpacity={0.55}
            borderColor="#722ed1"
            glowColor="rgba(114, 46, 209, 0.35)"
            cornerSize={12}
            borderWidth={2.5}
            animationDuration={0.5}
            pauseBetweenAnimations={1.1}
            fontSize="clamp(1.2rem, 3.4vw, 1.95rem)"
          />
        </div>
        <span className="text-xs text-muted-foreground">
          Zero-login distance-time reasoning lab · Click to launch →
        </span>
      </a>
      <div className="grid gap-3.5 sm:grid-cols-2">
        {cards.map((card) => {
          const Icon = card.icon;
          return (
            <a
              key={card.href}
              href={card.href}
              className="group flex flex-col gap-2 rounded-2xl border border-black/10 bg-white/80 p-4 transition hover:border-black/25 hover:bg-white dark:border-white/12 dark:bg-[#2a2a2a] dark:hover:border-white/25 dark:hover:bg-[#323232]"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex size-9 items-center justify-center rounded-xl bg-neutral-100 text-neutral-900 dark:bg-[#1f1f1f] dark:text-white">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="rounded-full bg-neutral-100 px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-[#1f1f1f] dark:text-neutral-300">
                  {card.badge}
                </span>
              </div>
              <div className="text-sm font-semibold">{card.title}</div>
              <p className="text-xs leading-relaxed text-muted-foreground">{card.desc}</p>
            </a>
          );
        })}
      </div>
      <div className="mt-6 flex flex-wrap gap-3 text-xs text-muted-foreground">
        <a href="/signup" className="underline hover:text-foreground">Sign up</a>
        <a href="/reset-password" className="underline hover:text-foreground">Reset password</a>
        <a href="/terms" className="underline hover:text-foreground">Terms</a>
        <a href="/offline" className="underline hover:text-foreground">Offline page</a>
      </div>
    </main>
  );
}

function ProfileModal({
  open,
  onOpenChange,
  session,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  session: AuthSessionStatus | null;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        data-testid="profile-dialog"
        className="max-w-[440px] rounded-3xl border border-black/10 bg-white p-6 dark:border-white/12 dark:bg-[#2f2f2f]"
      >
        <div className="space-y-4">
          <div>
            <DialogTitle className="text-lg font-semibold">Your Profile</DialogTitle>
            <DialogDescription className="mt-0.5 text-xs text-muted-foreground">
              {session?.authenticated
                ? `Signed in as ${session.email || 'Authenticated user'} (${session.provider || 'account'})`
                : 'Customize your display name, avatar, and learning bio.'}
            </DialogDescription>
          </div>

          {session?.provider === 'judge' ? (
            <div className="flex items-center gap-2 rounded-2xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-700 dark:text-emerald-300">
              <ShieldCheck className="size-4 shrink-0" />
              <span>Active ConstructEd 2026 Judge Evaluation Session</span>
            </div>
          ) : null}

          <UserProfileCard className="!bg-transparent !p-0 !shadow-none !ring-0" />
        </div>
      </DialogContent>
    </Dialog>
  );
}

function OnboardingWizardModal({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        data-testid="onboarding-wizard-dialog"
        className="max-w-[460px] rounded-3xl border border-black/10 bg-white p-6 dark:border-white/12 dark:bg-[#2f2f2f]"
      >
        {open ? <OnboardingWizardBody onClose={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function OnboardingWizardBody({ onClose }: { onClose: () => void }) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const classroomRole = useUserProfileStore((s) => s.classroomRole);
  const focusTopic = useUserProfileStore((s) => s.focusTopic);
  const learningStyle = useUserProfileStore((s) => s.learningStyle);
  const setClassroomRole = useUserProfileStore((s) => s.setClassroomRole);
  const setFocusTopic = useUserProfileStore((s) => s.setFocusTopic);
  const setLearningStyle = useUserProfileStore((s) => s.setLearningStyle);
  const setOnboardingCompleted = useUserProfileStore((s) => s.setOnboardingCompleted);

  function finishSetup() {
    setOnboardingCompleted(true);
    onClose();
    toast.success(`Classroom tailored for ${roleLabelFor(classroomRole)} mode`);
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-neutral-100 px-3 py-1 text-[11px] font-medium dark:bg-[#212121]">
          <Sparkles className="size-3.5" /> Quick Setup · Step {step} of 3
        </span>
        <button
          type="button"
          onClick={finishSetup}
          className="cursor-pointer text-xs text-muted-foreground hover:text-foreground"
        >
          Skip
        </button>
      </div>

      {step === 1 ? (
        <div className="space-y-3">
          <div>
            <DialogTitle className="text-lg font-semibold">How will you use Cognify AI?</DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted-foreground">
              This configures your classroom voice, interactive labs, and teaching style.
            </DialogDescription>
          </div>
          <div className="space-y-2">
            {ROLE_CARDS.map((item) => {
              const Icon = item.icon;
              const active = classroomRole === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`onboarding-role-${item.id}`}
                  onClick={() => setClassroomRole(item.id)}
                  className={`flex w-full cursor-pointer items-center gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-neutral-900 bg-neutral-100 dark:border-white/50 dark:bg-[#3a3a3a]'
                      : 'border-black/10 dark:border-white/10 dark:bg-[#212121]'
                  }`}
                >
                  <Icon className="size-5 shrink-0" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-xs text-muted-foreground">{item.desc}</div>
                  </div>
                  {active ? <Check className="size-4 text-emerald-500" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : step === 2 ? (
        <div className="space-y-3">
          <div>
            <DialogTitle className="text-lg font-semibold">
              What subject would you like to explore?
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted-foreground">
              Pick a focus area or type your own topic so starter classrooms fit right away.
            </DialogDescription>
          </div>
          <input
            type="text"
            value={focusTopic}
            onChange={(e) => setFocusTopic(e.target.value)}
            placeholder="e.g., Motion graphs, Organic chemistry, Fractions..."
            maxLength={80}
            className="h-11 w-full rounded-full border border-black/15 bg-background px-4 text-sm outline-none dark:border-white/20 dark:bg-[#212121]"
          />
          <div className="flex flex-wrap gap-2">
            {TOPIC_SUGGESTIONS.map((topic) => (
              <button
                key={topic}
                type="button"
                onClick={() => setFocusTopic(topic)}
                className={`cursor-pointer rounded-full border px-3 py-1.5 text-xs transition ${
                  focusTopic === topic
                    ? 'border-neutral-900 bg-neutral-900 font-medium text-white dark:border-white dark:bg-white dark:text-[#171717]'
                    : 'border-black/10 text-muted-foreground hover:text-foreground dark:border-white/15 dark:bg-[#212121]'
                }`}
              >
                {topic}
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          <div>
            <DialogTitle className="text-lg font-semibold">
              Choose your classroom format
            </DialogTitle>
            <DialogDescription className="mt-1 text-xs text-muted-foreground">
              You can switch roles and styles anytime from the bottom-left account menu.
            </DialogDescription>
          </div>
          <div className="space-y-2">
            {STYLE_OPTIONS.map((item) => {
              const active = learningStyle === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  data-testid={`onboarding-style-${item.id}`}
                  onClick={() => setLearningStyle(item.id)}
                  className={`flex w-full cursor-pointer items-center justify-between gap-3 rounded-2xl border p-3.5 text-left transition ${
                    active
                      ? 'border-neutral-900 bg-neutral-100 dark:border-white/50 dark:bg-[#3a3a3a]'
                      : 'border-black/10 dark:border-white/10 dark:bg-[#212121]'
                  }`}
                >
                  <div>
                    <div className="text-sm font-semibold">{item.title}</div>
                    <div className="text-xs text-muted-foreground">{item.desc}</div>
                  </div>
                  {active ? <Check className="size-4 shrink-0 text-emerald-500" /> : null}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between pt-2">
        {step > 1 ? (
          <button
            type="button"
            onClick={() => setStep((s) => (s === 3 ? 2 : 1))}
            className="cursor-pointer rounded-full border border-black/15 px-4 py-2 text-xs font-medium dark:border-white/15"
          >
            Back
          </button>
        ) : (
          <span />
        )}

        {step < 3 ? (
          <button
            type="button"
            data-testid="onboarding-next-btn"
            onClick={() => setStep((s) => (s === 1 ? 2 : 3))}
            className="cursor-pointer rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
          >
            Next
          </button>
        ) : (
          <button
            type="button"
            data-testid="onboarding-finish-btn"
            onClick={finishSetup}
            className="cursor-pointer rounded-full bg-neutral-900 px-5 py-2 text-xs font-semibold text-white hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
          >
            Start Learning
          </button>
        )}
      </div>
    </div>
  );
}
