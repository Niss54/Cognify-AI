import type { Metadata } from 'next';
import { UnsubscribeClient } from '@/components/email/UnsubscribeClient';

export const metadata: Metadata = {
  title: 'Unsubscribe — Cognify AI',
  description: 'Manage your Cognify AI email and learning digest preferences.',
};

export default async function UnsubscribePage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const params = await searchParams;
  const token = typeof params.token === 'string' ? params.token : undefined;
  return <UnsubscribeClient token={token} />;
}
