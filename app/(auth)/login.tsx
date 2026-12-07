import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Image, ScrollView } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { loginSchema, type LoginFormValues } from '../../utils/validation';
import { loginUser } from '../../services/auth/authService';
import { useAuthStore } from '../../store/useAuthStore';
import WebAuthShell from '../../components/web/WebAuthShell';

export default function LoginScreen() {
  const router = useRouter();
  const setProfile = useAuthStore((s) => s.setProfile);
  const isDemoMode = useAuthStore((s) => s.isDemoMode);
  const setDemoMode = useAuthStore((s) => s.setDemoMode);
  const setPendingVerificationEmail = useAuthStore((s) => s.setPendingVerificationEmail);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const {
    control,
    handleSubmit,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<LoginFormValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: '', password: '' },
  });

  const navigateByProfile = (role: 'passenger' | 'driver' | 'admin') => {
    if (role === 'admin') {
      router.replace('/admin');
    } else if (role === 'driver') {
      router.replace('/(driver)');
    } else {
      router.replace('/(passenger)');
    }
  };

  const onSubmit = async (values: LoginFormValues) => {
    const res = await loginUser(values);
    if (res.requiresEmailVerification) {
      setFeedback('Ainda precisas de confirmar o teu e-mail.');
      const targetEmail = res.data?.email ?? values.email.trim().toLowerCase();
      setPendingVerificationEmail(targetEmail);
      router.push({
        pathname: '/(auth)/verify-email',
        params: { email: targetEmail },
      });
      return;
    }

    if (!res.ok) {
      if (/network|fetch/i.test(res.message)) {
        setFeedback('Sem ligação à internet. Verifica a tua conexão.');
      } else {
        setFeedback(res.message || 'Não foi possível iniciar sessão. Verifica os teus dados.');
      }
      return;
    }

    if (res.data) {
      if (res.data.accountStatus === 'suspensa') {
        setFeedback(ptAO.auth.feedback.emailVerifyAccountSuspended);
      }
      setProfile(res.data);
      navigateByProfile(res.data.role);
    }
  };

  const fillAndSubmitDemo = async (email: string) => {
    setDemoMode(true);
    setValue('email', email);
    setValue('password', 'Password123');
    setFeedback(null);
  };

  return (
    <WebAuthShell>
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Image
          source={require('../../assets/images/kambago-logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <Text style={styles.title}>{ptAO.auth.loginTitle}</Text>
        <Text style={styles.subtitle}>{ptAO.auth.loginSubtitle}</Text>
        {feedback && <Text style={styles.feedback}>{feedback}</Text>}

        {isDemoMode && (
          <View style={styles.demoBox}>
            <Text style={styles.demoTitle}>Contas de demonstração (senha: Password123)</Text>
            <View style={styles.demoChips}>
              {[
                { label: 'Passageiro', email: 'passageiro@kambago.ao' },
                { label: 'Motorista', email: 'motorista@kambago.ao' },
                { label: 'Admin', email: 'admin@kambago.ao' },
                { label: 'Motorista Pendente', email: 'motorista.pendente@kambago.ao' },
              ].map((preset) => (
                <Pressable
                  key={preset.email}
                  style={styles.demoChip}
                  onPress={() => void fillAndSubmitDemo(preset.email)}
                >
                  <Text style={styles.demoChipText}>{preset.label}</Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <Controller
          control={control}
          name="email"
          render={({ field: { onChange, value } }) => (
            <TextInput
              style={styles.input}
              placeholder={ptAO.auth.fields.emailPlaceholder}
              value={value}
              onChangeText={onChange}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
            />
          )}
        />
        {errors.email && <Text style={styles.error}>{errors.email.message}</Text>}

        <Controller
          control={control}
          name="password"
          render={({ field: { onChange, value } }) => (
            <View style={styles.passwordRow}>
              <TextInput
                style={[styles.input, styles.passwordInput]}
                placeholder={ptAO.auth.fields.passwordPlaceholder}
                value={value}
                onChangeText={onChange}
                secureTextEntry={!showPassword}
              />
              <Pressable
                accessibilityRole="button"
                style={styles.passwordToggle}
                onPress={() => setShowPassword((visible) => !visible)}
              >
                <Text style={styles.passwordToggleText}>
                  {showPassword ? 'Ocultar' : 'Mostrar'}
                </Text>
              </Pressable>
            </View>
          )}
        />
        {errors.password && <Text style={styles.error}>{errors.password.message}</Text>}

        <Pressable
          accessibilityRole="button"
          style={styles.button}
          disabled={isSubmitting}
          onPress={() => void handleSubmit(onSubmit)()}
        >
          <Text style={styles.buttonText}>
            {isSubmitting ? 'A entrar...' : ptAO.auth.actions.submitLogin}
          </Text>
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/forgot-password')}>
          <Text style={styles.link}>{ptAO.auth.actions.forgotLink}</Text>
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/register')}>
          <Text style={styles.link}>Ainda não tens conta? Criar conta</Text>
        </Pressable>
      </ScrollView>
    </WebAuthShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  content: { padding: 24, gap: 12, alignItems: 'stretch' },
  logo: { width: 96, height: 96, alignSelf: 'center', marginBottom: 4 },
  title: { fontSize: 28, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  subtitle: { fontSize: 15, color: KAMBAGO_COLORS.textSecondary, marginBottom: 8 },
  demoBox: {
    backgroundColor: KAMBAGO_COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 12,
    padding: 12,
    gap: 8,
  },
  demoTitle: { fontSize: 12, fontWeight: '700', color: KAMBAGO_COLORS.textPrimary },
  demoChips: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  demoChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
  },
  demoChipText: { fontSize: 12, fontWeight: '700', color: KAMBAGO_COLORS.primaryDark },
  input: {
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 12,
    padding: 14,
  },
  passwordRow: { position: 'relative' },
  passwordInput: { paddingRight: 82 },
  passwordToggle: { position: 'absolute', right: 14, top: 14 },
  passwordToggleText: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700', fontSize: 13 },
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
  link: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '600', textAlign: 'center', marginTop: 8 },
});
