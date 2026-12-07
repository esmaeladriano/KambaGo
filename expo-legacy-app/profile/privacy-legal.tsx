import { useState } from 'react';
import { Alert, Platform, ScrollView, View, Text, StyleSheet, TextInput, Pressable } from 'react-native';
import { useRouter } from 'expo-router';
import { KAMBAGO_COLORS } from '../../constants/theme';
import { ptAO } from '../../locales/pt-AO';
import { deleteAccountSchema } from '../../utils/validation';
import { deleteMyAccount } from '../../services/auth/authService';
import { useAuthStore } from '../../store/useAuthStore';
import WebPortalShell from '../../components/web/WebPortalShell';

export default function PrivacyLegalScreen() {
  const router = useRouter();
  const [confirmationText, setConfirmationText] = useState('');
  const [deleteFeedback, setDeleteFeedback] = useState('');
  const [isDeleting, setIsDeleting] = useState(false);

  const submitAccountDeletion = async () => {
    const confirmation = deleteAccountSchema.safeParse({ confirmationText });
    if (!confirmation.success) {
      setDeleteFeedback(confirmation.error.issues[0]?.message ?? ptAO.validation.deleteKeywordMismatch);
      return;
    }

    setIsDeleting(true);
    setDeleteFeedback('');
    try {
      const result = await deleteMyAccount();
      if (!result.ok) {
        setDeleteFeedback(result.message);
        return;
      }
      useAuthStore.getState().setProfile(null);
      if (result.message === ptAO.profile.deleteAccount.signOutWarning) {
        if (Platform.OS === 'web') {
          setDeleteFeedback(result.message);
          setTimeout(() => router.replace('/(auth)/welcome'), 1200);
        } else {
          Alert.alert(
            ptAO.profile.deleteAccount.title,
            result.message,
            [{ text: 'OK', onPress: () => router.replace('/(auth)/welcome') }],
            { cancelable: false }
          );
        }
      } else {
        router.replace('/(auth)/welcome');
      }
    } catch (error) {
      setDeleteFeedback(
        error instanceof Error ? error.message : 'Não foi possível solicitar a eliminação da conta.'
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <WebPortalShell
      sectionTitle={ptAO.legal.title}
      subtitle="Condições de utilização, tratamento mínimo de dados em Luanda e pedido de exclusão de conta."
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <Text style={styles.draftNotice}>{ptAO.legal.draftNotice}</Text>
        <Text style={styles.title}>{ptAO.legal.title}</Text>
        {ptAO.legal.sections.map((section) => (
          <View key={section.title} style={styles.section}>
            <Text style={styles.sectionTitle}>{section.title}</Text>
            <Text style={styles.sectionBody}>{section.body}</Text>
          </View>
        ))}
        <View style={styles.deleteCard}>
          <Text style={styles.sectionTitle}>{ptAO.profile.deleteAccount.title}</Text>
          <Text style={styles.sectionBody}>{ptAO.profile.deleteAccount.subtitle}</Text>
          <Text style={styles.warning}>{ptAO.profile.deleteAccount.warning}</Text>
          <TextInput
            style={styles.input}
            value={confirmationText}
            onChangeText={setConfirmationText}
            placeholder={ptAO.profile.deleteAccount.confirmLabel}
            autoCapitalize="characters"
            accessibilityLabel={ptAO.profile.deleteAccount.confirmLabel}
          />
          {deleteFeedback ? <Text style={styles.error}>{deleteFeedback}</Text> : null}
          <Pressable
            style={[styles.deleteButton, isDeleting && styles.disabledButton]}
            disabled={isDeleting}
            onPress={() => void submitAccountDeletion()}
          >
            <Text style={styles.deleteButtonText}>
              {isDeleting ? 'A processar...' : ptAO.profile.deleteAccount.cta}
            </Text>
          </Pressable>
        </View>
      </ScrollView>
    </WebPortalShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KAMBAGO_COLORS.background },
  content: { padding: 4, gap: 16 },
  draftNotice: { backgroundColor: KAMBAGO_COLORS.warningSurface, color: KAMBAGO_COLORS.warning, padding: 12, borderRadius: 12, fontWeight: '600' },
  title: { fontSize: 22, fontWeight: '700', color: KAMBAGO_COLORS.textPrimary },
  section: { gap: 6, backgroundColor: '#FFFFFF', borderRadius: 14, borderWidth: 1, borderColor: KAMBAGO_COLORS.border, padding: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: KAMBAGO_COLORS.textPrimary },
  sectionBody: { fontSize: 14, color: KAMBAGO_COLORS.textSecondary, lineHeight: 21 },
  deleteCard: { gap: 10, padding: 16, borderRadius: 14, borderWidth: 1, borderColor: KAMBAGO_COLORS.border, backgroundColor: '#FFFFFF' },
  warning: { color: KAMBAGO_COLORS.warning, fontSize: 14, lineHeight: 20 },
  input: { borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 10, padding: 12 },
  error: { color: KAMBAGO_COLORS.danger, fontSize: 14 },
  deleteButton: { backgroundColor: KAMBAGO_COLORS.danger, padding: 14, borderRadius: 10, alignItems: 'center' },
  disabledButton: { opacity: 0.6 },
  deleteButtonText: { color: '#FFFFFF', fontWeight: '700' },
});
