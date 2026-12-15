'use client';

import Link from 'next/link';

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#f8f9fc] px-6 text-center text-[#141625] dark:bg-[#212121] dark:text-[#ececec]">
      <div className="w-full max-w-md rounded-2xl border border-[#e7eaf3] bg-white p-8 shadow-sm dark:border-white/10 dark:bg-[#2a2a2a]">
        <img
          src="/icons/icon-192.png"
          alt="Cognify AI"
          width={64}
          height={64}
          className="mx-auto mb-5 rounded-2xl"
        />
        <h1 className="text-2xl font-semibold tracking-tight">You are offline</h1>
        <p className="mt-2 text-sm leading-relaxed text-[#525870] dark:text-[#b4b4b4]">
          Cognify AI could not reach the server right now. Check your internet connection and try
          again.
        </p>
        <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:justify-center">
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex cursor-pointer items-center justify-center rounded-lg bg-[#722ed1] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-[#5b21b6]"
          >
            Retry
          </button>
          <Link
            href="/"
            className="inline-flex items-center justify-center rounded-lg border border-[#d6dae6] px-5 py-2.5 text-sm font-medium transition hover:bg-[#eef0f7] dark:border-white/15 dark:hover:bg-[#3a3a3a]"
          >
            Go Home
          </Link>
        </div>
      </div>
    </main>
  );
}
