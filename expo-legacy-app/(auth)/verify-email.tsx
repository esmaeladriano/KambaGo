import { useEffect, useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { preferencesStorage } from '../../services/supabase/deviceStorage';
import {
  emailVerificationSchema,
  type EmailVerificationFormValues,
} from '../../utils/validation';
import {
  sendEmailVerificationCode,
  verifyEmailCode,
} from '../../services/auth/authService';
import { useAuthStore } from '../../store/useAuthStore';
import { DEMO_OTP_CODE } from '../../services/demo/demoService';
import WebAuthShell from '../../components/web/WebAuthShell';

const PENDING_EMAIL_STORAGE_KEY = 'kambago_pending_verification_email';

export default function VerifyEmailScreen() {
  const router = useRouter();
  const params = useLocalSearchParams<{ email?: string }>();
  const emailFromRoute =
    typeof params.email === 'string' ? params.email.trim().toLowerCase() : '';
  const setPendingVerificationEmail = useAuthStore((s) => s.setPendingVerificationEmail);
  const setProfile = useAuthStore((s) => s.setProfile);
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [isResending, setIsResending] = useState(false);
  const [verified, setVerified] = useState(false);
  const [verifiedDriverPending, setVerifiedDriverPending] = useState(false);
  const [resendSeconds, setResendSeconds] = useState(60);
  const [email, setEmail] = useState('');
  const [hasEmail, setHasEmail] = useState(false);

  const {
    control,
    handleSubmit,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<EmailVerificationFormValues>({
    resolver: zodResolver(emailVerificationSchema),
    defaultValues: {
      email: '',
      code: '',
    },
  });
  const code = watch('code');

  useEffect(() => {
    let mounted = true;
    const resolveEmail = async () => {
      const routeEmail = emailFromRoute || '';
      if (routeEmail) {
        setEmail(routeEmail);
        setValue('email', routeEmail);
        setHasEmail(true);
        await setPendingVerificationEmail(routeEmail);
        await preferencesStorage.setItem(PENDING_EMAIL_STORAGE_KEY, routeEmail);
        return;
      }
      const stored = await preferencesStorage.getItem(PENDING_EMAIL_STORAGE_KEY);
      if (stored && mounted) {
        setEmail(stored);
        setValue('email', stored);
        setHasEmail(true);
        await setPendingVerificationEmail(stored);
      } else if (mounted) {
        setHasEmail(false);
      }
    };
    void resolveEmail();
    return () => {
      mounted = false;
    };
  }, [emailFromRoute, setPendingVerificationEmail, setValue]);

  useEffect(() => {
    if (resendSeconds <= 0) return;
    const timer = setInterval(() => {
      setResendSeconds((seconds) => Math.max(0, seconds - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendSeconds]);

  const clearPendingEmail = async () => {
    await preferencesStorage.removeItem(PENDING_EMAIL_STORAGE_KEY);
    await setPendingVerificationEmail('');
  };

  const onSubmit = async (values: EmailVerificationFormValues) => {
    const res = await verifyEmailCode({ email, code: values.code });
    setFeedback(res.message);
    if (res.ok && res.data) {
      const confirmedProfile = res.data;
      setProfile(confirmedProfile);
      setVerified(true);
      await clearPendingEmail();
      if (confirmedProfile.accountStatus === 'ativa') {
        setTimeout(() => {
          router.replace(
            confirmedProfile.role === 'admin'
              ? '/admin'
              : confirmedProfile.role === 'driver'
                ? '/(driver)'
                : '/(passenger)'
          );
        }, 700);
      } else if (confirmedProfile.role === 'driver') {
        setVerifiedDriverPending(true);
      }
    }
  };

  const handleResend = async () => {
    if (resendSeconds > 0 || !email) return;
    setIsResending(true);
    const res = await sendEmailVerificationCode(email);
    setFeedback(res.message);
    if (res.ok) setResendSeconds(60);
    setIsResending(false);
  };

  if (!hasEmail) {
    return (
      <WebAuthShell>
        <View style={styles.container}>
          <Text style={styles.title}>{ptAO.auth.verifyEmailTitle}</Text>
          <Text style={styles.subtitle}>{ptAO.auth.verifyEmailSubtitle}</Text>
          <Text style={styles.error}>
            Não encontrámos o e-mail do registo.
          </Text>
          <Pressable
            style={styles.button}
            onPress={() => router.replace('/(auth)/register')}
          >
            <Text style={styles.buttonText}>Voltar ao registo</Text>
          </Pressable>
        </View>
      </WebAuthShell>
    );
  }

  return (
    <WebAuthShell>
      <View style={styles.container}>
        <Text style={styles.title}>{ptAO.auth.verifyEmailTitle}</Text>
        <Text style={styles.subtitle}>{ptAO.auth.verifyEmailSubtitle}</Text>
        {feedback ? (
          <Text style={[styles.feedback, verified ? styles.feedbackSuccess : null]}>
            {feedback}
          </Text>
        ) : (
          <Text style={styles.feedback}>
            Conta criada. Verificamos o teu e-mail antes de ativar a conta.
          </Text>
        )}

        {isDemoMode && !verified && (
          <View style={styles.demoHintBox}>
            <Text style={styles.demoHintText}>
              Modo Demonstração: usa o código <Text style={styles.demoCode}>{DEMO_OTP_CODE}</Text>.
            </Text>
            <Pressable
              accessibilityRole="button"
              style={styles.demoFillBtn}
              onPress={() => setValue('code', DEMO_OTP_CODE, { shouldValidate: true })}
            >
              <Text style={styles.demoFillText}>Preencher código {DEMO_OTP_CODE}</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.emailCard}>
          <Text style={styles.emailLabel}>E-mail utilizado no cadastro</Text>
          <Text style={styles.emailText}>{email}</Text>
          <Pressable onPress={() => router.replace('/(auth)/register')}>
            <Text style={styles.editEmail}>Corrigir e-mail</Text>
          </Pressable>
        </View>

        <Controller
          control={control}
          name="code"
          render={({ field: { onChange, value } }) => (
            <TextInput
              style={styles.input}
              placeholder={ptAO.auth.fields.emailCodePlaceholder}
              value={value}
              onChangeText={(text) => onChange(text.replace(/\D/g, '').slice(0, 6))}
              keyboardType="number-pad"
              maxLength={6}
              textAlign="center"
              autoComplete="one-time-code"
              accessibilityLabel="Código de confirmação de seis dígitos"
            />
          )}
        />
        {errors.code && <Text style={styles.error}>{errors.code.message}</Text>}

        <Pressable
          accessibilityRole="button"
          style={[
            styles.button,
            (isSubmitting || verified || (code?.replace(/\D/g, '').length ?? 0) !== 6) &&
              styles.buttonDisabled,
          ]}
          disabled={
            isSubmitting ||
            verified ||
            (code?.replace(/\D/g, '').length ?? 0) !== 6
          }
          onPress={() => void handleSubmit(onSubmit)()}
        >
          <Text style={styles.buttonText}>
            {isSubmitting
              ? 'A verificar...'
              : verified
                ? 'E-mail confirmado'
                : ptAO.auth.actions.submitVerifyEmail}
          </Text>
        </Pressable>

        {verifiedDriverPending && (
          <Pressable
            style={styles.secondaryButton}
            onPress={() => router.replace('/(driver)')}
          >
            <Text style={styles.secondaryButtonText}>Ver estado da conta de motorista</Text>
          </Pressable>
        )}

        <Pressable
          disabled={isResending || verified || resendSeconds > 0}
          onPress={handleResend}
        >
          <Text style={styles.link}>
            {isResending
              ? 'A reenviar código...'
              : resendSeconds > 0
                ? `Reenviar código em 00:${String(resendSeconds).padStart(2, '0')}`
                : 'Reenviar código'}
          </Text>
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
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 4,
  },
  error: { color: KAMBAGO_COLORS.danger, fontSize: 13 },
  feedback: {
    backgroundColor: KAMBAGO_COLORS.warningSurface,
    color: KAMBAGO_COLORS.warning,
    padding: 12,
    borderRadius: 10,
  },
  feedbackSuccess: {
    backgroundColor: KAMBAGO_COLORS.successSurface,
    color: KAMBAGO_COLORS.success,
  },
  demoHintBox: {
    backgroundColor: KAMBAGO_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 12,
    padding: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
    flexWrap: 'wrap',
  },
  demoHintText: { fontSize: 12, color: KAMBAGO_COLORS.textPrimary },
  demoCode: { fontWeight: '800', color: KAMBAGO_COLORS.primaryDark },
  demoFillBtn: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.primary,
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  demoFillText: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700', fontSize: 12 },
  emailCard: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 12,
    padding: 12,
  },
  emailLabel: {
    color: KAMBAGO_COLORS.textSecondary,
    fontSize: 12,
  },
  emailText: {
    color: KAMBAGO_COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
    marginTop: 3,
  },
  editEmail: {
    color: KAMBAGO_COLORS.primaryDark,
    fontWeight: '700',
    marginTop: 8,
  },
  button: {
    backgroundColor: KAMBAGO_COLORS.primary,
    paddingVertical: 15,
    borderRadius: 14,
    alignItems: 'center',
  },
  buttonDisabled: { opacity: 0.6 },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  secondaryButton: {
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.primary,
    paddingVertical: 13,
    borderRadius: 14,
    alignItems: 'center',
  },
  secondaryButtonText: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700', fontSize: 14 },
  link: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '600', textAlign: 'center', marginTop: 8 },
});
