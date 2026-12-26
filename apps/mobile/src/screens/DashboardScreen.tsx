import { useCallback, useEffect, useState } from 'react';
import { RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import type { ApiResponse, BirthdayOverviewDTO } from '@birthdaywisher/shared-types';
import { useAuth } from '../context/AuthContext';
import { mobileApi } from '../lib/api';
import { Card } from '../components/UI';

export function DashboardScreen({ navigation }: { navigation: { navigate: (screen: string) => void } }) {
  const { user } = useAuth();
  const [overview, setOverview] = useState<BirthdayOverviewDTO | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const load = useCallback(async () => {
    setRefreshing(true);
    try {
      const res = await mobileApi.get<ApiResponse<BirthdayOverviewDTO>>('/birthdays/overview?days=30');
      setOverview(res.data.data ?? null);
    } finally {
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const quickLinks = [
    { label: 'Upcoming Birthdays', screen: 'UpcomingBirthdays' },
    { label: 'Birthday Calendar', screen: 'BirthdayCalendar' },
    { label: 'Wish Templates', screen: 'WishTemplates' },
    { label: 'WhatsApp Setup', screen: 'WhatsAppIntegration' },
    { label: 'Message Approval', screen: 'MessageApproval' },
    { label: 'Message History', screen: 'MessageHistory' },
    { label: 'Notifications', screen: 'Notifications' },
    { label: 'Import Phone Contacts', screen: 'ImportContacts' },
  ];

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={load} />}
    >
      <Text style={styles.greeting}>Hello, {user?.name}</Text>
      <Text style={styles.meta}>
        {user?.timezone} · Default send {user?.defaultSendTime}
      </Text>

      <View style={styles.row}>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{overview?.today.length ?? 0}</Text>
          <Text style={styles.statLabel}>Today</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{overview?.tomorrow.length ?? 0}</Text>
          <Text style={styles.statLabel}>Tomorrow</Text>
        </View>
        <View style={styles.statBox}>
          <Text style={styles.statNum}>{overview?.upcoming.length ?? 0}</Text>
          <Text style={styles.statLabel}>Next 30d</Text>
        </View>
      </View>

      <Card>
        <Text style={styles.sectionTitle}>Quick Actions</Text>
        <View style={styles.grid}>
          {quickLinks.map((q) => (
            <TouchableOpacity
              key={q.screen}
              style={styles.quickBtn}
              onPress={() => navigation.navigate(q.screen)}
            >
              <Text style={styles.quickBtnText}>{q.label}</Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  greeting: { fontSize: 22, fontWeight: '700', color: '#0f172a' },
  meta: { fontSize: 13, color: '#64748b', marginBottom: 16, marginTop: 2 },
  row: { flexDirection: 'row', gap: 10, marginBottom: 16 },
  statBox: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    alignItems: 'center',
  },
  statNum: { fontSize: 22, fontWeight: '700', color: '#4f46e5' },
  statLabel: { fontSize: 12, color: '#64748b', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: '#0f172a', marginBottom: 10 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  quickBtn: {
    width: '48%',
    backgroundColor: '#f1f5f9',
    borderRadius: 10,
    padding: 12,
  },
  quickBtnText: { fontSize: 13, fontWeight: '600', color: '#1e293b' },
});
