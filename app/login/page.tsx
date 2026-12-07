import type { Metadata } from 'next';
import AuthForm from '../../components/next/AuthForm';

export const metadata: Metadata = { title: 'Entrar' };

export default function LoginPage() {
  return <AuthForm mode="login" />;
}
