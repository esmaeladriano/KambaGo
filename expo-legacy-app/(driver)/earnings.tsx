import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { KAMBAGO_COLORS } from '../../constants/theme';
import {
  fetchPaidEarnings,
  fetchPendingDriverPayments,
  markPaymentPaid,
  type DriverPaymentRow,
} from '../../services/trips/tripsService';
import { formatKz } from '../../utils/accountState';
import WebPortalShell from '../../components/web/WebPortalShell';

export default function DriverEarningsScreen() {
  const [totalKz, setTotalKz] = useState<number | null>(null);
  const [paymentsCount, setPaymentsCount] = useState<number | null>(null);
  const [pendingCount, setPendingCount] = useState<number | null>(null);
  const [payments, setPayments] = useState<DriverPaymentRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');
  const [feedback, setFeedback] = useState('');

  const load = async () => {
    setLoading(true);
    const [earningsResult, paymentsResult] = await Promise.all([
      fetchPaidEarnings(),
      fetchPendingDriverPayments(),
    ]);
    setLoading(false);

    if (earningsResult.ok) {
      setTotalKz(earningsResult.earnings.totalKz);
      setPaymentsCount(earningsResult.earnings.paymentsCount);
      setPendingCount(earningsResult.earnings.pendingCount);
    } else {
      setTotalKz(null);
      setPaymentsCount(null);
      setPendingCount(null);
      setFeedback(earningsResult.message ?? 'Não foi possível carregar os ganhos.');
    }

    if (paymentsResult.ok) {
      setPayments(paymentsResult.payments);
      if (earningsResult.ok) setFeedback('');
    } else {
      setPayments([]);
      setFeedback(paymentsResult.message ?? 'Não foi possível carregar pagamentos pendentes.');
    }
  };

  useEffect(() => {
    void load();
  }, []);

  const confirmPayment = async (paymentId: string) => {
    setActionId(paymentId);
    setFeedback('');
    const result = await markPaymentPaid(paymentId);
    setActionId('');
    setFeedback(result.message);
    if (result.ok) {
      await load();
      setFeedback(result.message);
    }
  };

  return (
    <WebPortalShell
      sectionTitle="Ganhos e Liquidação em Dinheiro"
      subtitle="Consulta valores pagos e confirma recebimentos em dinheiro das corridas concluídas."
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Ganhos</Text>
          <Pressable onPress={() => void load()} disabled={loading}>
            <Text style={styles.refresh}>Actualizar</Text>
          </Pressable>
        </View>
        <View style={styles.card}>
          <View style={styles.statRow}>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {loading ? '…' : totalKz === null ? '—' : formatKz(totalKz)}
              </Text>
              <Text style={styles.statLabel}>Total recebido</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {loading ? '…' : paymentsCount === null ? '—' : paymentsCount}
              </Text>
              <Text style={styles.statLabel}>Pagamentos pagos</Text>
            </View>
            <View style={styles.statItem}>
              <Text style={styles.statValue}>
                {loading ? '…' : pendingCount === null ? '—' : pendingCount}
              </Text>
              <Text style={styles.statLabel}>Pagamentos pendentes</Text>
            </View>
          </View>
          {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        </View>
        <Text style={styles.section}>Confirmar pagamentos em dinheiro</Text>
        {loading ? <Text style={styles.body}>A carregar pagamentos...</Text> : null}
        {!loading && !feedback && payments.length === 0 ? (
          <Text style={styles.body}>Não existem pagamentos pendentes.</Text>
        ) : null}
        {payments.map((payment) => (
          <View key={payment.id} style={styles.paymentCard}>
            <Text style={styles.paymentTitle}>Pagamento pendente</Text>
            <Text style={styles.body}>{formatKz(payment.amount_kz)}</Text>
            <Pressable
              style={styles.confirmButton}
              disabled={actionId !== ''}
              onPress={() => void confirmPayment(payment.id)}
            >
              <Text style={styles.buttonText}>
                {actionId === payment.id ? 'A confirmar...' : 'Confirmar pagamento recebido'}
              </Text>
            </Pressable>
          </View>
        ))}
      </ScrollView>
    </WebPortalShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KAMBAGO_COLORS.background },
  content: { padding: 4, gap: 14 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  refresh: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700' },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 16, padding: 20 },
  statRow: { flexDirection: 'row', gap: 12, flexWrap: 'wrap', marginBottom: 16 },
  statItem: { flex: 1, minWidth: 110, backgroundColor: KAMBAGO_COLORS.surfaceMuted, borderRadius: 12, padding: 12, gap: 6 },
  statValue: { color: KAMBAGO_COLORS.textPrimary, fontSize: 20, fontWeight: '800' },
  statLabel: { color: KAMBAGO_COLORS.textSecondary, fontSize: 12 },
  body: { color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  feedback: { color: KAMBAGO_COLORS.danger, lineHeight: 20 },
  section: { color: KAMBAGO_COLORS.textPrimary, fontSize: 18, fontWeight: '800' },
  paymentCard: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 14, padding: 14, gap: 8 },
  paymentTitle: { color: KAMBAGO_COLORS.textPrimary, fontWeight: '800' },
  confirmButton: { backgroundColor: KAMBAGO_COLORS.success, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 11 },
  buttonText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '800' },
});
