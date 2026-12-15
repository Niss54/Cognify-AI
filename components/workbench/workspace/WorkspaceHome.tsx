'use client';
import { FlaskConical, GraduationCap, LogIn, Settings2, SlidersHorizontal } from 'lucide-react';
import { useI18n } from '@/lib/hooks/use-i18n';
import { useWorkbenchShellExtensions } from '@/lib/workbench/shell-extensions';
import { useBrand, useIsDesktop } from '@/lib/brand/brand-context';
import { ProLaunchPanel, type PromptSeed } from '@/components/workbench/ProLaunchPanel';
import { useCognifyHostAuth } from '@/components/auth/CognifyHostShellProvider';
import { roleLabelFor, useUserProfileStore } from '@/lib/store/user-profile';
import type { CourseMentionSource } from '@/lib/workbench/course-mention';
import type { MaterialSeed } from '@/components/workbench/compose-extras';
export function WorkspaceHome({
  composerReset,
  courseOptions,
  onOpenSession,
  onOpenSessionAfterLeaving,
  materialSeed,
  onMaterialSeedConsumed,
  promptSeed,
  onPromptSeedConsumed,
  githubUrl: _githubUrl,
}: {
  readonly composerReset: number;
  /**
   * What the composer's `@` picker may name. The shell already has this list
   * (the rail renders it), so it is handed down rather than fetched again here.
   */
  readonly courseOptions: readonly CourseMentionSource[];
  readonly onOpenSession: (sessionId: string) => void;
  /** The composer's conversation exists, but home was left meanwhile. */
  readonly onOpenSessionAfterLeaving: (sessionId: string) => void;
  /** A knowledge base hand-over, passed through to the composer. */
  readonly materialSeed?: MaterialSeed | null;
  readonly onMaterialSeedConsumed?: (key: number) => void;
  /** An example picked in the first-run tour, put in (or sent from) the composer. */
  readonly promptSeed?: PromptSeed | null;
  readonly onPromptSeedConsumed?: (key: number) => void;
  /** Server-resolved repository URL so SSR and client hydration always match. */
  readonly githubUrl?: string;
}) {
  const { t } = useI18n();
  void _githubUrl;
  const brand = useBrand();
  const isDesktop = useIsDesktop();
  const { homeSection } = useWorkbenchShellExtensions();
  const hostAuth = useCognifyHostAuth();
  const classroomRole = useUserProfileStore((s) => s.classroomRole);
  return (
    <main
      data-testid="pro-workspace-home"
      aria-label={t('workspace.homeAria')}
      className="ws-canvas relative flex min-w-0 flex-1 flex-col overflow-y-auto"
    >
      {/* Top-right ChatGPT-style Auth & Classroom Role controls */}
      {hostAuth ? (
        <div
          data-testid="pro-workspace-top-auth"
          className="sticky top-0 z-20 flex items-center justify-end gap-2 px-4 pt-3 sm:px-6"
        >
          <button
            type="button"
            data-testid="home-role-pill"
            onClick={hostAuth.openPersonalization}
            className="hidden cursor-pointer items-center gap-1.5 rounded-full border border-black/10 bg-white/80 px-3 py-1.5 text-xs font-medium text-neutral-700 backdrop-blur transition hover:bg-neutral-100 dark:border-white/12 dark:bg-[#2a2a2a]/90 dark:text-neutral-200 dark:hover:bg-[#353535] sm:inline-flex"
          >
            <GraduationCap className="size-3.5" aria-hidden="true" />
            <span>{roleLabelFor(classroomRole)} mode</span>
          </button>

          {!hostAuth.session?.authenticated ? (
            <>
              <button
                type="button"
                data-testid="home-login-pill"
                onClick={() => hostAuth.openAuthModal('signin')}
                className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-neutral-900 px-4 py-1.5 text-xs font-semibold text-white transition hover:bg-neutral-800 dark:bg-white dark:text-[#171717] dark:hover:bg-neutral-200"
              >
                <LogIn className="size-3.5 sm:hidden" aria-hidden="true" />
                <span>Log in</span>
              </button>
              <button
                type="button"
                data-testid="home-signup-pill"
                onClick={() => hostAuth.openAuthModal('signup')}
                className="inline-flex cursor-pointer items-center rounded-full border border-black/15 bg-transparent px-4 py-1.5 text-xs font-medium text-neutral-800 transition hover:bg-black/5 dark:border-white/20 dark:text-white dark:hover:bg-white/10"
              >
                Sign up for free
              </button>
            </>
          ) : null}
        </div>
      ) : null}
      {/* One column, not two. The discover feed used to run to 1180px under a
          720px composer — 230px of extra card on each side, which is what made
          the page bottom-heavy however the hero was sized. The outer column is
          now 980px (900px of content at `lg`), the composer 760px inside it,
          so the feed breathes 70px per side rather than a third of a screen. */}
      <div className="mx-auto w-full max-w-[980px] px-5 pb-24 sm:px-8 lg:px-10">
        {/* Beat zero, and the rule the whole surface hangs on: hero + composer
            own the first screen and sit optically centred in it, the way a
            product whose front door is a text field should. This block stays
            one viewport tall (`.ws-home-first`) whatever the feed under it
            does — the feed rises INTO the fold with a negative margin of its
            own, so the centring here is never renegotiated. */}
        <section
          className="ws-home-first relative mx-auto w-full max-w-[760px]"
          data-testid="pro-workspace-first-screen"
        >
          {/* Beat one: the lockup. */}
          <div className="ws-enter ws-d1 flex flex-col items-center">
            <div className="relative w-fit" data-testid="pro-workspace-hero-lockup">
              {isDesktop && !brand.logoHasWordmark ? (
                // A brand whose mark carries no wordmark gets the product name
                // beside it, exactly as the classic hero does.
                <div className="flex items-center gap-3">
                  <img src={brand.markSrc} alt={brand.productName} className="size-11 md:size-14" />
                  <span
                    className="text-xl font-semibold tracking-tight md:text-2xl"
                    style={{ color: brand.themeColor }}
                  >
                    {brand.productName}
                  </span>
                </div>
              ) : (
                <img
                  src={brand.logoSrc}
                  alt={brand.productName}
                  data-testid="pro-workspace-hero-logo"
                  className="ws-hero-logo ws-wordmark"
                />
              )}
            </div>

            <div className="mt-3.5 flex flex-col items-center justify-center gap-3 md:flex-row md:flex-wrap">
              <p
                className="ws-tagline text-center md:text-start"
                data-testid="pro-workspace-hero-tagline"
              >
                {t('home.slogan')}
              </p>
              <a
                href="/motion/index.html"
                data-testid="pro-workspace-hero-motion-lab"
                className="ws-gh-pill"
              >
                <FlaskConical className="size-3.5" aria-hidden="true" />
                Motion Lab
              </a>
              <button
                type="button"
                data-testid="pro-workspace-hero-model-settings"
                onClick={() => window.dispatchEvent(new Event('cognify:open-settings'))}
                className="ws-gh-pill cursor-pointer"
              >
                <Settings2 className="size-3.5" aria-hidden="true" />
                <span>Set up model</span>
              </button>
              {hostAuth ? (
                <button
                  type="button"
                  data-testid="pro-workspace-hero-personalize"
                  onClick={hostAuth.openPersonalization}
                  className="ws-gh-pill cursor-pointer"
                >
                  <SlidersHorizontal className="size-3.5" aria-hidden="true" />
                  <span>Role: {roleLabelFor(classroomRole)}</span>
                </button>
              ) : null}
            </div>
          </div>

          {/* Beat two: the composer, the one object on this page with real
              craft spent on it. It gets the larger gap of the two, because the
              gap is what says which of them the page is actually about. It
              also leaves room for a failed attachment's popover, which rises
              about 34px above the composer, to clear the tagline. */}
          <div className="ws-home-composer ws-enter ws-d2 mt-11">
            <ProLaunchPanel
              autoFocus
              focusSignal={composerReset}
              variant="workspace"
              courseOptions={courseOptions}
              onSessionCreated={onOpenSession}
              onSessionCreatedAfterLeaving={onOpenSessionAfterLeaving}
              materialSeed={materialSeed}
              onMaterialSeedConsumed={onMaterialSeedConsumed}
              promptSeed={promptSeed}
              onPromptSeedConsumed={onPromptSeedConsumed}
            />
          </div>
        </section>

        {/* The featured feed. It no longer waits below the fold: `.ws-featured`
            carries a negative margin that lifts its head — and a slice of the
            first card row — over the fold, so the composer's screen ends by
            showing what the rest of the surface is rather than by pointing at
            it. The first screen's own box is untouched, so the lockup and the
            composer sit exactly where they sat.
            No entrance animation here. It used to rise on a 260ms delay as the
            third beat of the load; the head is now on screen at rest, and a
            section that animates in under a composer the user is typing into
            is a distraction with a delay on it. */}
        <section
          data-testid="pro-workspace-featured"
          className="ws-featured flex w-full flex-col items-center [&>div]:mt-0"
        >
          {homeSection ? (
            <div className="w-full" data-testid="pro-workspace-host-section">
              {homeSection}
            </div>
          ) : null}
        </section>

        <footer className="mt-16 pb-4 text-center text-xs text-muted-foreground">
          Cognify AI · Built by NISS
        </footer>
      </div>
    </main>
  );
}
