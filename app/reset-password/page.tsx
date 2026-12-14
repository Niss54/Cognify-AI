import { AuthForm } from '@/components/auth/AuthForm';

export default async function ResetPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ token?: string }>;
}) {
  const { token } = await searchParams;
  return <AuthForm initialMode={token ? 'reset' : 'signin'} resetToken={token} />;
}
