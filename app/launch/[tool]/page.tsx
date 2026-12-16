import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import { sandboxWorkspaceEnabled } from '@/lib/server/sandbox/settings';
import { isWorkbenchEntryEnabled } from '@/lib/workbench/entry-gate';

export default async function MobileLaunch({ params, searchParams }: {
  params: Promise<{ tool: string }>;
  searchParams: Promise<{ prompt?: string }>;
}) {
  const { tool } = await params;
  if (tool === 'new') {
    const prompt = (await searchParams).prompt;
    const suffix = typeof prompt === 'string' ? '?prompt=' + encodeURIComponent(prompt.slice(0, 500)) : '';
    redirect((isWorkbenchEntryEnabled() ? '/workbench/new' : '/') + suffix);
  }
  if (tool !== 'pbl' && tool !== 'sandbox') notFound();
  if (tool === 'pbl' && await sandboxWorkspaceEnabled().catch(() => false)) redirect('/pbl-v3');
  if (tool === 'sandbox' && process.env.COGNIFY_AI_SANDBOX_LAB === 'true') redirect('/sandbox-lab');
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center gap-4 px-6">
      <h1 className="text-2xl font-semibold">{tool === 'pbl' ? 'Project studio' : 'Sandbox lab'} is unavailable</h1>
      <p>This server has the lab turned off. You can create a classroom here or open the offline labs in the app.</p>
      <Link href="/" className="rounded-xl bg-neutral-900 p-3 text-center font-medium text-white dark:bg-white dark:text-[#171717]">Open classroom studio</Link>
    </main>
  );
}
