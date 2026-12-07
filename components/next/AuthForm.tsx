'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useEffect, useState } from 'react';
import {
  loginUser,
  registerUser,
  requestPasswordReset,
  sendEmailVerificationCode,
  verifyEmailCode,
} from '../../services/auth/authService';
import { getSupabaseClient } from '../../services/supabase/client';
import type { UserProfile } from '../../types/auth';
import {
  emailVerificationSchema,
  loginSchema,
  registerSchema,
  resetPasswordSchema,
} from '../../utils/validation';
import { useAuthStore } from '../../store/useAuthStore';

type AuthMode = 'login' | 'register' | 'verify' | 'forgot' | 'reset';

const titles: Record<AuthMode, { title: string; description: string }> = {
  login: { title: 'Bem-vindo de volta', description: 'Entra na tua conta KambaGo.' },
  register: { title: 'Criar conta', description: 'Começa a partilhar viagens em Luanda.' },
  verify: { title: 'Confirma o teu e-mail', description: 'Introduz o código de 6 dígitos que enviámos.' },
  forgot: { title: 'Recuperar palavra-passe', description: 'Enviaremos um link para o teu e-mail.' },
  reset: { title: 'Escolher nova palavra-passe', description: 'Define uma palavra-passe segura para a tua conta.' },
};

function dashboardPath(profile: UserProfile): string {
  if (profile.role === 'driver') return '/driver';
  if (profile.role === 'admin') return '/admin';
  return '/passenger';
}

function getErrorMessage(error: unknown): string {
  return error instanceof Error ? error.message : 'Ocorreu um erro inesperado. Tenta novamente.';
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const setProfile = useAuthStore((state) => state.setProfile);
  const setPendingVerificationEmail = useAuthStore((state) => state.setPendingVerificationEmail);
  const [email, setEmail] = useState('');
  const [feedback, setFeedback] = useState('');
  const [isError, setIsError] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const queryEmail = new URLSearchParams(window.location.search).get('email');
    if (queryEmail) setEmail(queryEmail);
    else if (mode === 'verify') setEmail(useAuthStore.getState().pendingVerificationEmail);
  }, [mode]);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setFeedback('');
    setIsError(false);
    setIsSubmitting(true);
    const formData = new FormData(event.currentTarget);

    try {
      if (mode === 'login') {
        const values = loginSchema.safeParse({
          email: formData.get('email'),
          password: formData.get('password'),
        });
        if (!values.success) throw new Error(values.error.issues[0]?.message ?? 'Verifica os dados.');
        const result = await loginUser(values.data);
        if (result.requiresEmailVerification) {
          setPendingVerificationEmail(values.data.email);
          router.push(`/verify-email?email=${encodeURIComponent(values.data.email)}`);
          return;
        }
        if (!result.ok || !result.data) throw new Error(result.message);
        setProfile(result.data);
        router.replace(dashboardPath(result.data));
        return;
      }

      if (mode === 'register') {
        const values = registerSchema.safeParse({
          fullName: formData.get('fullName'),
          phone: formData.get('phone'),
          email: formData.get('email'),
          password: formData.get('password'),
          confirmPassword: formData.get('confirmPassword'),
          role: formData.get('role'),
          acceptedLegalTerms: formData.get('acceptedLegalTerms') === 'on',
        });
        if (!values.success) throw new Error(values.error.issues[0]?.message ?? 'Verifica os dados.');
        const result = await registerUser({
          fullName: values.data.fullName,
          phone: values.data.phone,
          email: values.data.email,
          password: values.data.password,
          role: values.data.role,
          acceptedLegalTerms: values.data.acceptedLegalTerms,
        });
        if (!result.ok) throw new Error(result.message);
        setPendingVerificationEmail(values.data.email);
        router.push(`/verify-email?email=${encodeURIComponent(values.data.email)}`);
        return;
      }

      if (mode === 'verify') {
        const values = emailVerificationSchema.safeParse({
          email: formData.get('email'),
          code: formData.get('code'),
        });
        if (!values.success) throw new Error(values.error.issues[0]?.message ?? 'Verifica o código.');
        const result = await verifyEmailCode(values.data);
        if (!result.ok || !result.data) throw new Error(result.message);
        setProfile(result.data);
        setPendingVerificationEmail('');
        setFeedback(result.message);
        router.replace(dashboardPath(result.data));
        return;
      }

      if (mode === 'forgot') {
        const address = String(formData.get('email') ?? '').trim();
        const result = await requestPasswordReset(address, `${window.location.origin}/reset-password`);
        if (!result.ok) throw new Error(result.message);
        setFeedback(result.message);
        return;
      }

      const values = resetPasswordSchema.safeParse({
        password: formData.get('password'),
        confirmPassword: formData.get('confirmPassword'),
      });
      if (!values.success) throw new Error(values.error.issues[0]?.message ?? 'Verifica a palavra-passe.');
      const supabase = getSupabaseClient();
      if (!supabase) throw new Error('Supabase por configurar neste ambiente.');
      const { error } = await supabase.auth.updateUser({ password: values.data.password });
      if (error) throw new Error(error.message);
      setFeedback('Palavra-passe actualizada. Já podes entrar.');
    } catch (error) {
      setFeedback(getErrorMessage(error));
      setIsError(true);
    } finally {
      setIsSubmitting(false);
    }
  };

  const resendCode = async () => {
    setFeedback('');
    setIsError(false);
    try {
      const result = await sendEmailVerificationCode(email);
      setFeedback(result.message);
      setIsError(!result.ok);
    } catch (error) {
      setFeedback(getErrorMessage(error));
      setIsError(true);
    }
  };

  const copy = titles[mode];

  return (
    <main className="auth-page">
      <section className="auth-card">
        <Link className="brand auth-brand" href="/">
          <span className="brand-mark">K</span>
          <span>KambaGo</span>
        </Link>
        <p className="eyebrow">VAMOS JUNTOS</p>
        <h1>{copy.title}</h1>
        <p className="auth-description">{copy.description}</p>
        {feedback && <p className={`feedback ${isError ? 'feedback-error' : ''}`} role="status">{feedback}</p>}

        <form className="form-stack" onSubmit={submit}>
          {mode === 'register' && (
            <>
              <label>Nome completo<input name="fullName" autoComplete="name" required minLength={3} maxLength={100} /></label>
              <label>Telefone angolano<input name="phone" type="tel" autoComplete="tel" placeholder="+244 9XX XXX XXX" required /></label>
              <label>Quero usar o KambaGo como
                <select name="role" defaultValue="passenger">
                  <option value="passenger">Passageiro</option>
                  <option value="driver">Motorista</option>
                </select>
              </label>
            </>
          )}
          {(mode === 'login' || mode === 'register' || mode === 'verify' || mode === 'forgot') && (
            <label>E-mail
              <input
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                readOnly={mode === 'verify' && Boolean(email)}
              />
            </label>
          )}
          {(mode === 'login' || mode === 'register') && (
            <label>Palavra-passe<input name="password" type="password" autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required minLength={8} /></label>
          )}
          {(mode === 'register' || mode === 'reset') && (
            <label>Confirmar palavra-passe<input name="confirmPassword" type="password" autoComplete="new-password" required minLength={8} /></label>
          )}
          {mode === 'verify' && (
            <label>Código de confirmação<input name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required /></label>
          )}
          {mode === 'register' && (
            <label className="checkbox-label">
              <input name="acceptedLegalTerms" type="checkbox" required />
              <span>Li e aceito os <Link href="/privacy">termos e a política de privacidade</Link>.</span>
            </label>
          )}
          <button className="button button-primary submit-button" type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'A processar…' : mode === 'login' ? 'Entrar' : mode === 'register' ? 'Criar conta' : mode === 'verify' ? 'Confirmar e-mail' : mode === 'forgot' ? 'Enviar link' : 'Actualizar palavra-passe'}
          </button>
        </form>

        <div className="auth-links">
          {mode === 'login' && <><Link href="/forgot-password">Esqueci-me da palavra-passe</Link><span>Não tens conta? <Link href="/register">Criar conta</Link></span></>}
          {mode === 'register' && <span>Já tens conta? <Link href="/login">Entrar</Link></span>}
          {mode === 'verify' && <button className="text-link link-button" type="button" onClick={() => void resendCode()}>Reenviar código</button>}
          {mode === 'forgot' && <span>Lembraste-te? <Link href="/login">Voltar a entrar</Link></span>}
          {mode === 'reset' && <span><Link href="/login">Voltar a entrar</Link></span>}
        </div>
      </section>
    </main>
  );
}
