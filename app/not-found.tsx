import type { Metadata } from 'next';
import { NotFoundView } from '@/components/not-found-view';

export const metadata: Metadata = {
  title: '404 — Page Not Found · Cognify AI',
  description: 'The requested page could not be found on Cognify AI.',
};

export default function NotFound() {
  return <NotFoundView />;
}
