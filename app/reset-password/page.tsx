import type { Metadata } from 'next';
import AuthForm from '../../components/next/AuthForm';

export const metadata: Metadata = { title: 'Nova palavra-passe' };

export default function ResetPasswordPage() {
  return <AuthForm mode="reset" />;
}
