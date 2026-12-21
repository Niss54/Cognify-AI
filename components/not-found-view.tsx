'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, Home, LayoutGrid } from 'lucide-react';
import FuzzyText from '@/components/ui/fuzzy-text';

export function NotFoundView() {
  const router = useRouter();

  return (
    <main className="flex min-h-dvh w-full flex-col items-center justify-center overflow-x-clip bg-[#f8f9fc] px-5 py-10 text-center text-[#141625] dark:bg-[#212121] dark:text-[#ececec]">
      <div className="flex w-full max-w-xl flex-col items-center">
        <Link href="/" className="mb-6 inline-flex items-center gap-2.5 opacity-90 transition hover:opacity-100">
          <img
            src="/icons/icon-192.png"
            alt="Cognify AI"
            width={40}
            height={40}
            className="rounded-xl"
          />
          <span className="text-sm font-semibold tracking-tight">Cognify AI</span>
        </Link>

        <div className="flex max-w-full items-center justify-center overflow-hidden">
          <FuzzyText
            fontSize="clamp(4.5rem, 20vw, 10rem)"
            fontWeight={900}
            colorSplit={0}
            trigger="hover"
            direction="horizontal"
            baseIntensity={0.2}
            hoverIntensity={0.5}
            fuzzRange={30}
            sliceSize={1}
            fps={60}
            transitionDuration={0}
            intro={true}
            introDuration={1400}
            letterSpacing={0}
            enableHover={true}
            clickEffect={true}
            glitchMode={true}
            glitchInterval={2800}
            glitchDuration={200}
            className="max-w-full select-none"
          >
            404
          </FuzzyText>
        </div>

        <div className="mt-3 flex max-w-full items-center justify-center overflow-hidden">
          <FuzzyText
            fontSize="clamp(1.35rem, 4.5vw, 2rem)"
            fontWeight={700}
            colorSplit={0}
            trigger="hover"
            direction="horizontal"
            baseIntensity={0.08}
            hoverIntensity={0.35}
            fuzzRange={16}
            sliceSize={1}
            fps={60}
            intro={true}
            introDuration={1400}
            enableHover={true}
            className="max-w-full select-none"
          >
            Not Found
          </FuzzyText>
        </div>

        <p className="mt-4 max-w-md text-sm leading-relaxed text-[#525870] dark:text-[#b4b4b4]">
          The page you&apos;re looking for doesn&apos;t exist or may have moved. Head back to Cognify
          AI to continue learning.
        </p>

        <div className="mt-8 flex w-full flex-col gap-3 sm:w-auto sm:flex-row sm:items-center sm:justify-center">
          <Link
            href="/"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#722ed1] px-5 py-2.5 text-sm font-medium text-white shadow-sm transition hover:bg-[#5b21b6] dark:bg-[#8b47ea] dark:hover:bg-[#722ed1]"
          >
            <Home className="h-4 w-4" />
            Go Home
          </Link>
          <Link
            href="/workspace"
            className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#d6dae6] bg-white px-5 py-2.5 text-sm font-medium transition hover:bg-[#eef0f7] dark:border-white/15 dark:bg-[#2a2a2a] dark:hover:bg-[#3a3a3a]"
          >
            <LayoutGrid className="h-4 w-4" />
            Open Workspace
          </Link>
          <button
            type="button"
            onClick={() => router.back()}
            className="inline-flex cursor-pointer items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium text-[#525870] transition hover:bg-[#eef0f7] hover:text-[#141625] dark:text-[#b4b4b4] dark:hover:bg-[#2f2f2f] dark:hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            Go Back
          </button>
        </div>
      </div>
    </main>
  );
}
