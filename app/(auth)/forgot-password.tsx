import { useState } from 'react';
import { View, Text, TextInput, Pressable, StyleSheet, Platform } from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as Linking from 'expo-linking';
import { useRouter } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { forgotPasswordSchema, type ForgotPasswordFormValues } from '../../utils/validation';
import { requestPasswordReset } from '../../services/auth/authService';
import WebAuthShell from '../../components/web/WebAuthShell';

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const [feedback, setFeedback] = useState<string | null>(null);
  const [demoResetUrl, setDemoResetUrl] = useState<string | null>(null);
  const { control, handleSubmit, formState: { errors, isSubmitting } } = useForm<ForgotPasswordFormValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: '' },
  });

  const onSubmit = async (values: ForgotPasswordFormValues) => {
    const redirectTo =
      Platform.OS === 'web' && typeof window !== 'undefined' && window.location?.origin
        ? `${window.location.origin}/reset-password`
        : Linking.createURL('reset-password');
    const res = await requestPasswordReset(values.email, redirectTo);
    setFeedback(res.message);
    setDemoResetUrl(res.data?.resetUrl ?? null);
  };

  return (
    <WebAuthShell>
      <View style={styles.container}>
        <Text style={styles.title}>{ptAO.auth.forgotTitle}</Text>
        <Text style={styles.subtitle}>{ptAO.auth.forgotSubtitle}</Text>
        {feedback && <Text style={styles.feedback}>{feedback}</Text>}

        {demoResetUrl && (
          <View style={styles.demoResetBox}>
            <Text style={styles.demoResetText}>
              Modo Demonstração: clica abaixo para abrir o ecrã de redefinição da palavra-passe.
            </Text>
            <Pressable
              style={styles.demoResetButton}
              onPress={() => router.push(demoResetUrl as never)}
            >
              <Text style={styles.demoResetButtonText}>Abrir link de recuperação (Demo)</Text>
            </Pressable>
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
            />
          )}
        />
        {errors.email && <Text style={styles.error}>{errors.email.message}</Text>}

        <Pressable accessibilityRole="button" style={styles.button} disabled={isSubmitting} onPress={() => void handleSubmit(onSubmit)()}>
          <Text style={styles.buttonText}>
            {isSubmitting ? 'A enviar...' : ptAO.auth.actions.submitForgot}
          </Text>
        </Pressable>

        <Pressable onPress={() => router.push('/(auth)/login')}>
          <Text style={styles.link}>Voltar ao início de sessão</Text>
        </Pressable>
      </View>
    </WebAuthShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF', padding: 24, gap: 12 },
  title: { fontSize: 24, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  subtitle: { fontSize: 14, color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  input: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 12, padding: 14 },
  error: { color: KAMBAGO_COLORS.danger, fontSize: 13 },
  feedback: { backgroundColor: KAMBAGO_COLORS.warningSurface, color: KAMBAGO_COLORS.warning, padding: 12, borderRadius: 10 },
  demoResetBox: {
    backgroundColor: KAMBAGO_COLORS.successSurface,
    padding: 12,
    borderRadius: 12,
    gap: 8,
  },
  demoResetText: { color: KAMBAGO_COLORS.success, fontSize: 13, fontWeight: '600' },
  demoResetButton: {
    backgroundColor: KAMBAGO_COLORS.success,
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 10,
    alignItems: 'center',
  },
  demoResetButtonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  button: { backgroundColor: KAMBAGO_COLORS.primary, paddingVertical: 15, borderRadius: 14, alignItems: 'center' },
  buttonText: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  link: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '600', textAlign: 'center', marginTop: 8 },
});
