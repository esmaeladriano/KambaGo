import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Linking, Platform } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { getSupabaseClient } from '../../services/supabase/client';
import { parsePasswordRecoveryLink } from '../../services/auth/passwordRecoveryLink';
import { useAuthStore } from '../../store/useAuthStore';
import { demoUpdateRecoveredPassword } from '../../services/demo/demoService';
import WebAuthShell from '../../components/web/WebAuthShell';

const resetPasswordSchema = z.object({
  password: z.string().min(8, ptAO.validation.passwordMin),
  confirmPassword: z.string().min(1, ptAO.validation.required),
}).refine((data) => data.password === data.confirmPassword, {
  path: ['confirmPassword'],
  message: ptAO.validation.passwordsMismatch,
});

type ResetPasswordFormValues = z.infer<typeof resetPasswordSchema>;

export default function ResetPasswordScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ code?: string; type?: string; email?: string }>();
  const supabase = getSupabaseClient();
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [hasRecoverySession, setHasRecoverySession] = useState(false);
  const [demoTargetEmail, setDemoTargetEmail] = useState<string | undefined>(undefined);
  const {
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<ResetPasswordFormValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: '', confirmPassword: '' },
  });

  useEffect(() => {
    let mounted = true;

    if (isDemoMode || (params.code === 'demo-recovery' && params.type === 'recovery')) {
      if (params.code === 'demo-recovery' && params.type === 'recovery') {
        setDemoTargetEmail(typeof params.email === 'string' ? params.email : undefined);
        setHasRecoverySession(true);
        setFeedback(null);
        return;
      }
    }

    if (!supabase) {
      setFeedback('Supabase não configurado.');
      return;
    }

    const processRecoveryUrl = async (rawUrl: string) => {
      try {
        const link = parsePasswordRecoveryLink(rawUrl);
        if (!link) {
          if (mounted) setFeedback('Link inválido ou expirado.');
          return;
        }

        if (link.code === 'demo-recovery') {
          if (mounted) {
            setDemoTargetEmail(link.demoEmail);
            setHasRecoverySession(true);
            setFeedback(null);
          }
          return;
        }

        if (link.code) {
          const { error } = await supabase.auth.exchangeCodeForSession(link.code);
          if (error && mounted) setFeedback('Link inválido ou expirado.');
          if (!error && (!link.type || link.type === 'recovery') && mounted) {
            setHasRecoverySession(true);
            setFeedback(null);
          }
          return;
        }

        if (!link.accessToken || !link.refreshToken) {
          if (mounted) setFeedback('Link inválido ou expirado.');
          return;
        }

        const { error } = await supabase.auth.setSession({
          access_token: link.accessToken,
          refresh_token: link.refreshToken,
        });
        if (mounted) {
          if (error) {
            setFeedback('Link inválido ou expirado.');
          } else {
            setHasRecoverySession(true);
            setFeedback(null);
          }
        }
      } catch {
        if (mounted) setFeedback('Não foi possível validar o link de recuperação.');
      }
    };

    const { data: subData } = supabase.auth.onAuthStateChange((event) => {
      if (mounted && event === 'PASSWORD_RECOVERY') {
        setHasRecoverySession(true);
        setFeedback(null);
      }
    });

    if (Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.href) {
      void processRecoveryUrl(window.location.href);
    }

    const initialUrlSubscription = Linking.addEventListener('url', ({ url }) => {
      void processRecoveryUrl(url);
    });
    void Linking.getInitialURL()
      .then((url) => (url ? processRecoveryUrl(url) : undefined))
      .catch(() => {
        if (mounted) setFeedback('Não foi possível abrir o link de recuperação.');
      });

    return () => {
      mounted = false;
      subData?.subscription?.unsubscribe();
      initialUrlSubscription.remove();
    };
  }, [supabase, isDemoMode, params.code, params.type, params.email]);

  const onSubmit = async (values: ResetPasswordFormValues) => {
    if (!hasRecoverySession) {
      setFeedback('Link inválido ou expirado.');
      return;
    }

    if (isDemoMode || demoTargetEmail) {
      const demoRes = demoUpdateRecoveredPassword(demoTargetEmail, values.password);
      setFeedback(demoRes.message);
      if (demoRes.ok) {
        setTimeout(() => router.replace('/(auth)/login'), 900);
      }
      return;
    }

    if (!supabase) {
      setFeedback('Supabase não configurado.');
      return;
    }

    setIsLoading(true);
    const { error } = await supabase.auth.updateUser({ password: values.password });
    setIsLoading(false);
    if (error) {
      setFeedback(error.message);
      return;
    }
    setFeedback('Palavra-passe atualizada com sucesso.');
    setTimeout(() => router.replace('/(auth)/login'), 1200);
  };

  if (!hasRecoverySession) {
    return (
      <WebAuthShell>
        <View style={styles.container}>
          <Text style={styles.title}>{ptAO.auth.forgotTitle}</Text>
          <Text style={styles.error}>{feedback ?? 'Link inválido ou expirado.'}</Text>
          <Pressable style={styles.button} onPress={() => router.push('/(auth)/forgot-password')}>
            <Text style={styles.buttonText}>Pedir novo link de recuperação</Text>
          </Pressable>
        </View>
      </WebAuthShell>
    );
  }

  return (
    <WebAuthShell>
      <View style={styles.container}>
        <Text style={styles.title}>Nova palavra-passe</Text>
        <Text style={styles.subtitle}>Cria uma nova palavra-passe para a tua conta.</Text>
        {feedback && <Text style={styles.feedback}>{feedback}</Text>}
        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <TextInput
              style={styles.input}
              placeholder={ptAO.auth.fields.passwordPlaceholder}
              value={value}
              onChangeText={onChange}
              secureTextEntry
            />
          )}
        />
        {errors.password && <Text style={styles.error}>{errors.password.message}</Text>}
        <Controller
          control={control}
          name="confirmPassword"
          render={({ field: { onChange, value } }) => (
            <TextInput
              style={styles.input}
              placeholder={ptAO.auth.fields.confirmPasswordPlaceholder}
              value={value}
              onChangeText={onChange}
              secureTextEntry
            />
          )}
        />
        {errors.confirmPassword && <Text style={styles.error}>{errors.confirmPassword.message}</Text>}
        <Pressable accessibilityRole="button" style={styles.button} disabled={isLoading} onPress={() => void handleSubmit(onSubmit)()}>
          <Text style={styles.buttonText}>{isLoading ? 'A guardar...' : 'Guardar palavra-passe'}</Text>
        </Pressable>
      </View>
    </WebAuthShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  subtitle: { fontSize: 14, color: KAMBAGO_COLORS.textSecondary },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 12,
    padding: 14,
  },
  error: { color: KAMBAGO_COLORS.danger, fontSize: 13 },
  feedback: {
    backgroundColor: KAMBAGO_COLORS.warningSurface,
    color: KAMBAGO_COLORS.warning,
    padding: 12,
    borderRadius: 10,
  },
  button: {
    backgroundColor: KAMBAGO_COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
});
