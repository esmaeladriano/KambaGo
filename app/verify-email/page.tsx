import type { Metadata } from 'next';
import AuthForm from '../../components/next/AuthForm';

export const metadata: Metadata = { title: 'Confirmar e-mail' };

export default function VerifyEmailPage() {
  return <AuthForm mode="verify" />;
}
