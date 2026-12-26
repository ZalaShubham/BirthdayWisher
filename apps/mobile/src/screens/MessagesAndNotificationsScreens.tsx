import { useEffect, useState } from 'react';
import { Alert, Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Notifications from 'expo-notifications';
import type {
  ApiResponse,
  PaginatedResponse,
  ScheduledMessageDTO,
} from '@birthdaywisher/shared-types';
import { useAuth } from '../context/AuthContext';
import { mobileApi } from '../lib/api';
import { Card, Field, PrimaryButton, SecondaryButton } from '../components/UI';

type MsgItem = ScheduledMessageDTO & { contactName?: string; contactPhone?: string };

export function MessageApprovalScreen() {
  const [items, setItems] = useState<MsgItem[]>([]);

  const load = async () => {
    const res = await mobileApi.get<ApiResponse<PaginatedResponse<MsgItem>>>('/messages', {
      params: { limit: 50 },
    });
    const all = res.data.data?.items ?? [];
    setItems(all.filter((m) => m.status === 'awaiting_approval' || m.status === 'pending'));
  };

  useEffect(() => {
    void load();
  }, []);

  const openWhatsApp = async (m: MsgItem) => {
    if (!m.prefilledLink) return;
    await mobileApi.post(`/messages/${m.id}/mark-opened`);
    await Linking.openURL(m.prefilledLink);
  };

  const confirmSent = async (m: MsgItem) => {
    await mobileApi.post(`/messages/${m.id}/mark-manual-sent`);
    void load();
  };

  return (
    <ScrollView style={styles.container}>
      {items.length === 0 ? (
        <Card>
          <Text style={styles.sub}>No messages pending or awaiting approval.</Text>
        </Card>
      ) : (
        items.map((m) => (
          <Card key={m.id}>
            <Text style={styles.title}>{m.contactName ?? m.contactId}</Text>
            <Text style={styles.sub}>{m.renderedMessage}</Text>
            <View style={styles.btnRow}>
              {m.prefilledLink && (
                <PrimaryButton title="Open WhatsApp" onPress={() => void openWhatsApp(m)} />
              )}
              {m.whatsappAccountType === 'personal' && (
                <SecondaryButton title="Confirm Sent" onPress={() => void confirmSent(m)} />
              )}
            </View>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export function MessageHistoryScreen() {
  const [items, setItems] = useState<MsgItem[]>([]);

  useEffect(() => {
    mobileApi
      .get<ApiResponse<PaginatedResponse<MsgItem>>>('/messages', { params: { limit: 50 } })
      .then((res) => setItems(res.data.data?.items ?? []));
  }, []);

  return (
    <ScrollView style={styles.container}>
      {items.length === 0 ? (
        <Card>
          <Text style={styles.sub}>No message history yet.</Text>
        </Card>
      ) : (
        items.map((m) => (
          <Card key={m.id}>
            <Text style={styles.title}>
              {m.contactName ?? m.contactId} · {m.status.toUpperCase()}
            </Text>
            <Text style={styles.sub}>{m.renderedMessage}</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export function NotificationsScreen() {
  const [items, setItems] = useState<Array<{ id: string; title: string; body: string }>>([]);

  useEffect(() => {
    mobileApi.get<ApiResponse<Array<{ id: string; title: string; body: string }>>>('/notifications').then(
      (res) => setItems(res.data.data ?? [])
    );
  }, []);

  const scheduleTestLocal = async () => {
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== 'granted') {
      Alert.alert('Permission needed', 'Enable notifications to receive birthday reminders.');
      return;
    }
    await Notifications.scheduleNotificationAsync({
      content: {
        title: 'BirthdayWisher Reminder',
        body: 'Local birthday notifications are enabled on this device!',
      },
      trigger: null,
    });
  };

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.title}>Device Reminders</Text>
        <Text style={[styles.sub, { marginBottom: 10 }]}>
          Enable Android local notifications for upcoming birthdays.
        </Text>
        <SecondaryButton title="Test Local Notification" onPress={() => void scheduleTestLocal()} />
      </Card>
      {items.map((n) => (
        <Card key={n.id}>
          <Text style={styles.title}>{n.title}</Text>
          <Text style={styles.sub}>{n.body}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

export function SettingsScreen() {
  const { user, setUser, logout } = useAuth();
  const [timezone, setTimezone] = useState(user?.timezone ?? 'Asia/Kolkata');
  const [defaultSendTime, setDefaultSendTime] = useState(user?.defaultSendTime ?? '08:00');

  const handleSave = async () => {
    const res = await mobileApi.patch('/users/me', { timezone, defaultSendTime });
    if (res.data.data) setUser(res.data.data);
    Alert.alert('Saved', 'Settings updated.');
  };

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.title}>{user?.name}</Text>
        <Text style={[styles.sub, { marginBottom: 12 }]}>{user?.email}</Text>
        <Field label="Timezone" value={timezone} onChangeText={setTimezone} />
        <Field label="Default Send Time (HH:mm)" value={defaultSendTime} onChangeText={setDefaultSendTime} />
        <PrimaryButton title="Save Settings" onPress={() => void handleSave()} />
      </Card>
      <SecondaryButton title="Sign Out" onPress={() => void logout()} />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  sub: { fontSize: 13, color: '#64748b' },
  btnRow: { flexDirection: 'row', gap: 10, marginTop: 10 },
});
