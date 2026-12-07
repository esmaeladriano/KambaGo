import type { Metadata } from 'next';
import AuthForm from '../../components/next/AuthForm';

export const metadata: Metadata = { title: 'Recuperar palavra-passe' };

export default function ForgotPasswordPage() {
  return <AuthForm mode="forgot" />;
}
