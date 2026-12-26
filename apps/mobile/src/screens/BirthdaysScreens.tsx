import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import type {
  ApiResponse,
  BirthdayCalendarDTO,
  BirthdayOverviewDTO,
} from '@birthdaywisher/shared-types';
import { mobileApi } from '../lib/api';
import { Card, SecondaryButton } from '../components/UI';

export function UpcomingBirthdaysScreen() {
  const [data, setData] = useState<BirthdayOverviewDTO | null>(null);

  useEffect(() => {
    mobileApi
      .get<ApiResponse<BirthdayOverviewDTO>>('/birthdays/overview?days=30')
      .then((res) => setData(res.data.data ?? null));
  }, []);

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.heading}>Upcoming Birthdays (30 Days)</Text>
      {!data ? (
        <Text style={styles.sub}>Loading...</Text>
      ) : data.upcoming.length === 0 ? (
        <Card>
          <Text style={styles.sub}>No upcoming birthdays in the next 30 days.</Text>
        </Card>
      ) : (
        data.upcoming.map((o) => (
          <Card key={o.contact.id}>
            <Text style={styles.title}>{o.contact.fullName}</Text>
            <Text style={styles.sub}>
              {o.effectiveMonth}/{o.effectiveDay} ·{' '}
              {o.daysUntil === 0 ? 'Today' : o.daysUntil === 1 ? 'Tomorrow' : `In ${o.daysUntil} days`}
              {o.turningAge !== null ? ` · Turning ${o.turningAge}` : ''}
            </Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

export function BirthdayCalendarScreen() {
  const now = new Date();
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [cal, setCal] = useState<BirthdayCalendarDTO | null>(null);

  useEffect(() => {
    mobileApi
      .get<ApiResponse<BirthdayCalendarDTO>>('/birthdays/calendar', { params: { year, month } })
      .then((res) => setCal(res.data.data ?? null));
  }, [year, month]);

  const changeMonth = (delta: number) => {
    let nextM = month + delta;
    let nextY = year;
    if (nextM < 1) {
      nextM = 12;
      nextY -= 1;
    } else if (nextM > 12) {
      nextM = 1;
      nextY += 1;
    }
    setMonth(nextM);
    setYear(nextY);
  };

  return (
    <ScrollView style={styles.container}>
      <View style={styles.row}>
        <SecondaryButton title="Prev" onPress={() => changeMonth(-1)} />
        <Text style={styles.heading}>
          {month}/{year}
        </Text>
        <SecondaryButton title="Next" onPress={() => changeMonth(1)} />
      </View>

      {!cal ? (
        <Text style={styles.sub}>Loading calendar...</Text>
      ) : cal.occurrences.length === 0 ? (
        <Card>
          <Text style={styles.sub}>No birthdays this month.</Text>
        </Card>
      ) : (
        cal.occurrences.map((o) => (
          <Card key={o.contact.id}>
            <Text style={styles.title}>
              Day {o.effectiveDay}: {o.contact.fullName}
            </Text>
            <Text style={styles.sub}>Send time: {o.effectiveSendTime}</Text>
          </Card>
        ))
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  heading: { fontSize: 18, fontWeight: '700', color: '#0f172a', marginBottom: 12 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  sub: { fontSize: 13, color: '#64748b', marginTop: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
});
