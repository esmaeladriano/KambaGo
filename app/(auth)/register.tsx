import { useState } from 'react';
import {
  View as RNView,
  Text as RNText,
  TextInput as RNTextInput,
  Pressable as RNPressable,
  ScrollView as RNScrollView,
  StyleSheet as RNStyleSheet,
  Image as RNImage,
  ActivityIndicator as RNActivityIndicator,
} from 'react-native';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { registerSchema, type RegisterFormValues } from '../../utils/validation';
import { registerUser } from '../../services/auth/authService';
import { useAuthStore } from '../../store/useAuthStore';
import WebAuthShell from '../../components/web/WebAuthShell';

export default function RegisterScreen() {
  const router = useRouter();
  const { email: emailParam } = useLocalSearchParams<{ email?: string }>();
  const setPendingVerificationEmail = useAuthStore((s) => s.setPendingVerificationEmail);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const {
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: '',
      phone: '',
      email: emailParam || '',
      password: '',
      confirmPassword: '',
      role: 'passenger',
      acceptedLegalTerms: false,
    },
  });

  const selectedRole = watch('role');

  const onSubmit = async (values: RegisterFormValues) => {
    const result = await registerUser(values);
    setFeedback(result.message);
    if (result.ok) {
      const email = values.email.trim().toLowerCase();
      setPendingVerificationEmail(email);
      router.replace({
        pathname: '/(auth)/verify-email',
        params: { email },
      });
    }
  };

  return (
    <WebAuthShell>
      <RNScrollView style={styles.container} contentContainerStyle={styles.page}>
        <RNView style={styles.card}>
          <RNView style={styles.brandRow}>
            <RNImage
              source={require('../../assets/images/kambago-logo.png')}
              style={styles.logo}
              resizeMode="contain"
            />
            <RNView>
              <RNText style={styles.brandName}>{ptAO.brand.name}</RNText>
              <RNText style={styles.brandTagline}>{ptAO.brand.slogan}</RNText>
            </RNView>
          </RNView>

          <RNText style={styles.eyebrow}>COMEÇA AQUI</RNText>
          <RNText style={styles.title}>{ptAO.auth.registerTitle}</RNText>
          <RNText style={styles.subtitle}>{ptAO.auth.registerSubtitle}</RNText>
          {feedback && (
            <RNText
              accessibilityRole="alert"
              accessibilityLiveRegion="polite"
              style={styles.feedback}
            >
              {feedback}
            </RNText>
          )}

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.sectionLabel}>{ptAO.auth.fields.role}</RNText>
            <RNView style={styles.roleRow}>
              <RNPressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selectedRole === 'passenger' }}
                style={[styles.roleButton, selectedRole === 'passenger' && styles.roleButtonActive]}
                onPress={() => setValue('role', 'passenger')}
              >
                <RNText
                  style={[
                    styles.roleButtonTitle,
                    selectedRole === 'passenger' && styles.roleButtonTitleActive,
                  ]}
                >
                  {ptAO.auth.fields.rolePassenger}
                </RNText>
                <RNText style={styles.roleButtonDescription}>Quero partilhar viagens</RNText>
              </RNPressable>
              <RNPressable
                accessibilityRole="radio"
                accessibilityState={{ checked: selectedRole === 'driver' }}
                style={[styles.roleButton, selectedRole === 'driver' && styles.roleButtonActive]}
                onPress={() => setValue('role', 'driver')}
              >
                <RNText
                  style={[
                    styles.roleButtonTitle,
                    selectedRole === 'driver' && styles.roleButtonTitleActive,
                  ]}
                >
                  {ptAO.auth.fields.roleDriver}
                </RNText>
                <RNText style={styles.roleButtonDescription}>Quero oferecer viagens</RNText>
              </RNPressable>
            </RNView>
          </RNView>

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.fieldLabel}>{ptAO.auth.fields.fullName}</RNText>
            <Controller
              control={control}
              name="fullName"
              render={({ field: { onChange, value } }) => (
                <RNTextInput
                  accessibilityLabel={ptAO.auth.fields.fullName}
                  style={[styles.input, errors.fullName && styles.inputError]}
                  placeholder={ptAO.auth.fields.fullNamePlaceholder}
                  value={value}
                  onChangeText={onChange}
                  autoComplete="name"
                  autoCapitalize="words"
                />
              )}
            />
            {errors.fullName && <RNText style={styles.error}>{errors.fullName.message}</RNText>}
          </RNView>

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.fieldLabel}>{ptAO.auth.fields.phone}</RNText>
            <Controller
              control={control}
              name="phone"
              render={({ field: { onChange, value } }) => (
                <RNTextInput
                  accessibilityLabel={ptAO.auth.fields.phone}
                  style={[styles.input, errors.phone && styles.inputError]}
                  placeholder="+244 923 456 789"
                  value={value}
                  onChangeText={onChange}
                  keyboardType="phone-pad"
                  autoComplete="tel"
                />
              )}
            />
            {errors.phone && <RNText style={styles.error}>{errors.phone.message}</RNText>}
          </RNView>

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.fieldLabel}>{ptAO.auth.fields.email}</RNText>
            <Controller
              control={control}
              name="email"
              render={({ field: { onChange, value } }) => (
                <RNTextInput
                  accessibilityLabel={ptAO.auth.fields.email}
                  style={[styles.input, errors.email && styles.inputError]}
                  placeholder={ptAO.auth.fields.emailPlaceholder}
                  value={value}
                  onChangeText={onChange}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                />
              )}
            />
            {errors.email && <RNText style={styles.error}>{errors.email.message}</RNText>}
          </RNView>

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.fieldLabel}>{ptAO.auth.fields.password}</RNText>
            <Controller
              control={control}
              name="password"
              render={({ field: { onChange, value } }) => (
                <RNView style={styles.passwordRow}>
                  <RNTextInput
                    accessibilityLabel={ptAO.auth.fields.password}
                    style={[styles.input, styles.passwordInput, errors.password && styles.inputError]}
                    placeholder={ptAO.auth.fields.passwordPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!showPassword}
                    autoComplete="new-password"
                  />
                  <RNPressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ocultar palavra-passe' : 'Mostrar palavra-passe'}
                    style={styles.passwordToggle}
                    onPress={() => setShowPassword((visible) => !visible)}
                  >
                    <RNText style={styles.passwordToggleText}>
                      {showPassword ? 'Ocultar' : 'Mostrar'}
                    </RNText>
                  </RNPressable>
                </RNView>
              )}
            />
            {errors.password && <RNText style={styles.error}>{errors.password.message}</RNText>}
          </RNView>

          <RNView style={styles.fieldGroup}>
            <RNText style={styles.fieldLabel}>{ptAO.auth.fields.confirmPassword}</RNText>
            <Controller
              control={control}
              name="confirmPassword"
              render={({ field: { onChange, value } }) => (
                <RNView style={styles.passwordRow}>
                  <RNTextInput
                    accessibilityLabel={ptAO.auth.fields.confirmPassword}
                    style={[
                      styles.input,
                      styles.passwordInput,
                      errors.confirmPassword && styles.inputError,
                    ]}
                    placeholder={ptAO.auth.fields.confirmPasswordPlaceholder}
                    value={value}
                    onChangeText={onChange}
                    secureTextEntry={!showConfirmPassword}
                    autoComplete="new-password"
                  />
                  <RNPressable
                    accessibilityRole="button"
                    accessibilityLabel={
                      showConfirmPassword ? 'Ocultar confirmação' : 'Mostrar confirmação'
                    }
                    style={styles.passwordToggle}
                    onPress={() => setShowConfirmPassword((visible) => !visible)}
                  >
                    <RNText style={styles.passwordToggleText}>
                      {showConfirmPassword ? 'Ocultar' : 'Mostrar'}
                    </RNText>
                  </RNPressable>
                </RNView>
              )}
            />
            {errors.confirmPassword && (
              <RNText style={styles.error}>{errors.confirmPassword.message}</RNText>
            )}
          </RNView>

          <Controller
            control={control}
            name="acceptedLegalTerms"
            render={({ field: { onChange, value } }) => (
              <RNView style={[styles.consentCard, value && styles.consentCardActive]}>
                <RNPressable
                  accessibilityRole="checkbox"
                  accessibilityState={{ checked: value }}
                  accessibilityLabel="Aceitar Termos de Utilização e Política de Privacidade"
                  style={[styles.checkbox, value && styles.checkboxActive]}
                  onPress={() => onChange(!value)}
                >
                  {value ? <RNText style={styles.checkmark}>✓</RNText> : null}
                </RNPressable>
                <RNView style={styles.consentCopy}>
                  <RNText style={styles.consentTitle}>Consentimento obrigatório</RNText>
                  <RNText style={styles.consentText}>
                    Li e aceito os{' '}
                    <RNText
                      style={styles.consentLink}
                      onPress={() => router.push('/profile/privacy-legal')}
                    >
                      Termos de Utilização
                    </RNText>
                    {' '}e a{' '}
                    <RNText
                      style={styles.consentLink}
                      onPress={() => router.push('/profile/privacy-legal')}
                    >
                      Política de Privacidade
                    </RNText>
                    .
                  </RNText>
                  <RNText style={styles.consentHint}>
                    Tens de confirmar antes de criar a conta.
                  </RNText>
                </RNView>
              </RNView>
            )}
          />
          {errors.acceptedLegalTerms && (
            <RNText style={styles.error}>{errors.acceptedLegalTerms.message}</RNText>
          )}

          <RNPressable
            accessibilityRole="button"
            style={[styles.button, isSubmitting && styles.buttonDisabled]}
            disabled={isSubmitting}
            onPress={() => void handleSubmit(onSubmit)()}
          >
            {isSubmitting ? (
              <RNActivityIndicator color="#FFFFFF" />
            ) : (
              <RNText style={styles.buttonText}>{ptAO.auth.actions.submitRegister}</RNText>
            )}
          </RNPressable>

          <RNPressable
            accessibilityRole="button"
            style={styles.loginLink}
            onPress={() => router.push('/(auth)/login')}
          >
            <RNText style={styles.loginPrompt}>Já tens conta?</RNText>
            <RNText style={styles.loginAction}>Entrar</RNText>
          </RNPressable>
        </RNView>
      </RNScrollView>
    </WebAuthShell>
  );
}

const styles = RNStyleSheet.create({
  container: { flex: 1, backgroundColor: '#FFFFFF' },
  page: {
    flexGrow: 1,
    padding: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  card: {
    width: '100%',
    maxWidth: 560,
    padding: 8,
    gap: 16,
    backgroundColor: KAMBAGO_COLORS.surface,
  },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: 12, marginBottom: 4 },
  logo: { width: 48, height: 48 },
  brandName: { fontSize: 18, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  brandTagline: { fontSize: 12, color: KAMBAGO_COLORS.textSecondary, marginTop: 2 },
  eyebrow: {
    color: KAMBAGO_COLORS.primaryDark,
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 1.2,
    marginTop: 4,
  },
  title: { fontSize: 28, lineHeight: 34, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  subtitle: { fontSize: 14, lineHeight: 21, color: KAMBAGO_COLORS.textSecondary, marginTop: -8 },
  fieldGroup: { gap: 7 },
  sectionLabel: { fontSize: 13, fontWeight: '700', color: KAMBAGO_COLORS.textPrimary },
  fieldLabel: { fontSize: 13, fontWeight: '700', color: KAMBAGO_COLORS.textPrimary },
  roleRow: { flexDirection: 'row', gap: 10 },
  roleButton: {
    flex: 1,
    minHeight: 74,
    padding: 12,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    backgroundColor: KAMBAGO_COLORS.surface,
    justifyContent: 'center',
    gap: 5,
  },
  roleButtonActive: {
    backgroundColor: KAMBAGO_COLORS.primaryLight,
    borderColor: KAMBAGO_COLORS.primary,
  },
  roleButtonTitle: { fontSize: 14, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  roleButtonTitleActive: { color: KAMBAGO_COLORS.primaryDark },
  roleButtonDescription: { fontSize: 11, lineHeight: 15, color: KAMBAGO_COLORS.textSecondary },
  input: {
    minHeight: 48,
    width: '100%',
    backgroundColor: KAMBAGO_COLORS.surface,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    borderRadius: 14,
    paddingHorizontal: 15,
    paddingVertical: 12,
    color: KAMBAGO_COLORS.textPrimary,
    fontSize: 14,
  },
  inputError: {
    borderColor: KAMBAGO_COLORS.danger,
    backgroundColor: KAMBAGO_COLORS.dangerSurface,
  },
  passwordRow: { position: 'relative' },
  passwordInput: { paddingRight: 86 },
  passwordToggle: {
    position: 'absolute',
    right: 8,
    top: 4,
    bottom: 4,
    justifyContent: 'center',
    paddingHorizontal: 8,
  },
  passwordToggleText: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700', fontSize: 13 },
  error: { color: KAMBAGO_COLORS.danger, fontSize: 12, lineHeight: 17 },
  feedback: {
    backgroundColor: KAMBAGO_COLORS.warningSurface,
    borderWidth: 1,
    borderColor: '#F6D6AD',
    color: KAMBAGO_COLORS.textPrimary,
    padding: 14,
    borderRadius: 14,
    fontSize: 13,
    lineHeight: 19,
  },
  consentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: KAMBAGO_COLORS.border,
    backgroundColor: KAMBAGO_COLORS.background,
  },
  consentCardActive: {
    borderColor: KAMBAGO_COLORS.primary,
    backgroundColor: KAMBAGO_COLORS.primaryLight,
  },
  checkbox: {
    width: 26,
    height: 26,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: KAMBAGO_COLORS.border,
    backgroundColor: KAMBAGO_COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkboxActive: {
    borderColor: KAMBAGO_COLORS.primary,
    backgroundColor: KAMBAGO_COLORS.primary,
  },
  checkmark: { color: '#FFFFFF', fontSize: 15, fontWeight: '800', lineHeight: 18 },
  consentCopy: { flex: 1, gap: 5 },
  consentTitle: { color: KAMBAGO_COLORS.textPrimary, fontSize: 14, fontWeight: '800' },
  consentText: { color: KAMBAGO_COLORS.textSecondary, fontSize: 13, lineHeight: 20 },
  consentLink: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700', textDecorationLine: 'underline' },
  consentHint: { color: KAMBAGO_COLORS.textSecondary, fontSize: 12, marginTop: 2 },
  button: {
    backgroundColor: KAMBAGO_COLORS.primary,
    minHeight: 52,
    paddingVertical: 14,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  buttonDisabled: { opacity: 0.65 },
  buttonText: { color: '#FFFFFF', fontWeight: '800', fontSize: 15 },
  loginLink: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 5,
    paddingVertical: 6,
  },
  loginPrompt: { color: KAMBAGO_COLORS.textSecondary, fontSize: 13 },
  loginAction: { color: KAMBAGO_COLORS.primaryDark, fontSize: 13, fontWeight: '800' },
});
