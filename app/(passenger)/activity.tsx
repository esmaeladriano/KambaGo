import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View, StyleSheet } from 'react-native';
import { KAMBAGO_COLORS } from '../../constants/theme';
import {
  fetchMyNotifications,
  markNotificationRead,
  type AppNotification,
} from '../../services/notifications/notificationsService';
import WebPortalShell from '../../components/web/WebPortalShell';

export default function PassengerActivityScreen() {
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionId, setActionId] = useState('');
  const [feedback, setFeedback] = useState('');

  const loadNotifications = async () => {
    setLoading(true);
    const result = await fetchMyNotifications();
    setNotifications(result.notifications);
    setFeedback(result.ok ? '' : result.message ?? 'Não foi possível carregar as notificações.');
    setLoading(false);
  };

  useEffect(() => {
    void loadNotifications();
  }, []);

  const setAsRead = async (notificationId: string) => {
    setActionId(notificationId);
    setFeedback('');
    const result = await markNotificationRead(notificationId);
    setActionId('');
    if (!result.ok) {
      setFeedback(result.message ?? 'Não foi possível actualizar a notificação.');
      return;
    }
    setNotifications((current) =>
      current.map((item) =>
        item.id === notificationId ? { ...item, is_read: true } : item
      )
    );
  };

  return (
    <WebPortalShell
      sectionTitle="Atividade e notificações"
      subtitle="Atualizações em tempo real sobre reservas, embarque e alterações de viagem."
    >
      <ScrollView style={styles.container} contentContainerStyle={styles.content}>
        <View style={styles.heading}>
          <Text style={styles.title}>Atividade</Text>
          <Pressable onPress={() => void loadNotifications()} disabled={loading}>
            <Text style={styles.refresh}>Actualizar</Text>
          </Pressable>
        </View>
        {loading ? <Text style={styles.body}>A carregar notificações...</Text> : null}
        {feedback ? <Text style={styles.feedback}>{feedback}</Text> : null}
        {!loading && !feedback && notifications.length === 0 ? (
          <Text style={styles.body}>Não existem notificações.</Text>
        ) : null}
        {notifications.map((notification) => (
          <View
            key={notification.id}
            style={[styles.card, !notification.is_read && styles.unreadCard]}
          >
            <Text style={styles.notificationTitle}>{notification.title}</Text>
            <Text style={styles.body}>{notification.body}</Text>
            <Text style={styles.date}>
              {new Date(notification.created_at).toLocaleString('pt-AO')}
            </Text>
            {!notification.is_read ? (
              <Pressable
                onPress={() => void setAsRead(notification.id)}
                disabled={actionId === notification.id}
                style={styles.readButton}
              >
                <Text style={styles.readButtonText}>
                  {actionId === notification.id ? 'A actualizar...' : 'Marcar como lida'}
                </Text>
              </Pressable>
            ) : (
              <Text style={styles.readStatus}>Lida</Text>
            )}
          </View>
        ))}
      </ScrollView>
    </WebPortalShell>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: KAMBAGO_COLORS.background },
  content: { padding: 4, gap: 12 },
  heading: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: KAMBAGO_COLORS.textPrimary },
  body: { color: KAMBAGO_COLORS.textSecondary, lineHeight: 20 },
  refresh: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700' },
  feedback: { color: KAMBAGO_COLORS.danger, lineHeight: 20 },
  card: { backgroundColor: '#FFFFFF', borderWidth: 1, borderColor: KAMBAGO_COLORS.border, borderRadius: 14, padding: 14, gap: 8 },
  unreadCard: { borderColor: KAMBAGO_COLORS.primary },
  notificationTitle: { color: KAMBAGO_COLORS.textPrimary, fontSize: 15, fontWeight: '800' },
  date: { color: KAMBAGO_COLORS.textSecondary, fontSize: 12 },
  readButton: { alignSelf: 'flex-start', paddingVertical: 6 },
  readButtonText: { color: KAMBAGO_COLORS.primaryDark, fontWeight: '700' },
  readStatus: { color: KAMBAGO_COLORS.textSecondary, fontSize: 12 },
});
