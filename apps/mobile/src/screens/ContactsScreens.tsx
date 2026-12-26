import { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Contacts from 'expo-contacts';
import type {
  ApiResponse,
  ContactDTO,
  ContactImportCommitResponse,
  PaginatedResponse,
} from '@birthdaywisher/shared-types';
import { mobileApi } from '../lib/api';
import { Card, Field, PrimaryButton, SecondaryButton } from '../components/UI';

export function ContactsScreen({
  navigation,
}: {
  navigation: { navigate: (screen: string, params?: Record<string, unknown>) => void };
}) {
  const [contacts, setContacts] = useState<ContactDTO[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await mobileApi.get<ApiResponse<PaginatedResponse<ContactDTO>>>('/contacts', {
        params: { limit: 50, ...(search ? { search } : {}) },
      });
      setContacts(res.data.data?.items ?? []);
    } finally {
      setLoading(false);
    }
  }, [search]);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <View style={styles.container}>
      <View style={styles.topRow}>
        <TextInput
          style={styles.searchInput}
          placeholder="Search contacts..."
          value={search}
          onChangeText={setSearch}
        />
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => navigation.navigate('ContactForm')}
        >
          <Text style={styles.addBtnText}>+ Add</Text>
        </TouchableOpacity>
      </View>

      <FlatList
        data={contacts}
        keyExtractor={(item) => item.id}
        refreshing={loading}
        onRefresh={load}
        ListEmptyComponent={
          <Text style={styles.empty}>
            {loading ? 'Loading contacts...' : 'No contacts found. Add or import contacts.'}
          </Text>
        }
        renderItem={({ item }) => (
          <TouchableOpacity
            onPress={() => navigation.navigate('ContactForm', { contactId: item.id })}
          >
            <Card>
              <Text style={styles.name}>{item.fullName}</Text>
              <Text style={styles.sub}>
                {item.phoneNumber} · Birthday {item.birthdayMonth}/{item.birthdayDay}
                {item.birthYear ? `/${item.birthYear}` : ''}
              </Text>
            </Card>
          </TouchableOpacity>
        )}
      />
    </View>
  );
}

export function ContactFormScreen({
  route,
  navigation,
}: {
  route: { params?: { contactId?: string } };
  navigation: { goBack: () => void };
}) {
  const contactId = route.params?.contactId;
  const [fullName, setFullName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [birthdayDay, setBirthdayDay] = useState('1');
  const [birthdayMonth, setBirthdayMonth] = useState('1');
  const [birthYear, setBirthYear] = useState('');
  const [relationship, setRelationship] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!contactId) return;
    mobileApi.get<ApiResponse<ContactDTO>>(`/contacts/${contactId}`).then((res) => {
      const c = res.data.data!;
      setFullName(c.fullName);
      setPhoneNumber(c.phoneNumber);
      setBirthdayDay(String(c.birthdayDay));
      setBirthdayMonth(String(c.birthdayMonth));
      setBirthYear(c.birthYear ? String(c.birthYear) : '');
      setRelationship(c.relationship ?? '');
    });
  }, [contactId]);

  const handleSave = async () => {
    setSaving(true);
    try {
      const payload = {
        fullName: fullName.trim(),
        phoneNumber: phoneNumber.trim(),
        birthdayDay: Number(birthdayDay),
        birthdayMonth: Number(birthdayMonth),
        birthYear: birthYear.trim() ? Number(birthYear) : null,
        relationship: relationship.trim() || undefined,
      };
      if (contactId) {
        await mobileApi.patch(`/contacts/${contactId}`, payload);
      } else {
        await mobileApi.post('/contacts', payload);
      }
      navigation.goBack();
    } catch {
      Alert.alert('Error', 'Please check contact fields (E.164 phone like +919876543210).');
    } finally {
      setSaving(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Field label="Full Name *" value={fullName} onChangeText={setFullName} />
      <Field
        label="Phone (E.164) *"
        value={phoneNumber}
        onChangeText={setPhoneNumber}
        placeholder="+919876543210"
      />
      <Field label="Birth Day (1-31) *" value={birthdayDay} onChangeText={setBirthdayDay} keyboardType="numeric" />
      <Field label="Birth Month (1-12) *" value={birthdayMonth} onChangeText={setBirthdayMonth} keyboardType="numeric" />
      <Field label="Birth Year (Optional)" value={birthYear} onChangeText={setBirthYear} keyboardType="numeric" />
      <Field label="Relationship" value={relationship} onChangeText={setRelationship} />
      <PrimaryButton
        title={saving ? 'Saving...' : contactId ? 'Update Contact' : 'Create Contact'}
        onPress={handleSave}
        disabled={saving}
      />
    </ScrollView>
  );
}

export function ImportContactsScreen() {
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [importing, setImporting] = useState(false);

  const handleAndroidImport = () => {
    Alert.alert(
      'Contacts Permission',
      'BirthdayWisher needs access to your phone contacts to import names, phone numbers, and saved birthdays.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          onPress: () => void runImport(),
        },
      ]
    );
  };

  const runImport = async () => {
    setImporting(true);
    setStatusMsg(null);
    try {
      const { status } = await Contacts.requestPermissionsAsync();
      if (status !== 'granted') {
        setStatusMsg('Contacts permission was denied.');
        return;
      }

      const { data } = await Contacts.getContactsAsync({
        fields: [Contacts.Fields.Name, Contacts.Fields.PhoneNumbers, Contacts.Fields.Birthday],
      });

      const rows = data
        .filter((c) => c.name && c.phoneNumbers?.[0]?.number && c.birthday?.day && c.birthday?.month)
        .map((c) => ({
          fullName: c.name,
          phoneNumber: c.phoneNumbers![0]!.number!,
          birthdayDay: c.birthday!.day,
          birthdayMonth: (c.birthday!.month ?? 0) + 1,
          birthYear: c.birthday!.year ?? '',
        }));

      if (rows.length === 0) {
        setStatusMsg('No phone contacts with both a phone number and birthday were found.');
        return;
      }

      const res = await mobileApi.post<ApiResponse<ContactImportCommitResponse>>(
        '/contacts/import/commit',
        {
          source: 'android',
          fileName: 'android-device-contacts',
          rows,
          mapping: {
            fullName: 'fullName',
            phoneNumber: 'phoneNumber',
            birthdayDay: 'birthdayDay',
            birthdayMonth: 'birthdayMonth',
            birthYear: 'birthYear',
          },
        }
      );

      const summary = res.data.data!;
      setStatusMsg(
        `Imported ${summary.importedCount} contacts (skipped ${summary.skippedDuplicateCount} duplicates, ${summary.invalidCount} invalid).`
      );
    } catch {
      setStatusMsg('Failed to import contacts from device.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.name}>Import from Android Contacts</Text>
        <Text style={[styles.sub, { marginVertical: 10 }]}>
          We only ask for contacts permission when you tap Import, and only read birthdays when
          present in your contact records.
        </Text>
        <SecondaryButton
          title={importing ? 'Importing...' : 'Import Phone Contacts'}
          onPress={handleAndroidImport}
        />
        {statusMsg && <Text style={[styles.sub, { marginTop: 12, color: '#0f172a' }]}>{statusMsg}</Text>}
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  topRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  searchInput: {
    flex: 1,
    backgroundColor: '#ffffff',
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  addBtn: {
    backgroundColor: '#4f46e5',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
  },
  addBtnText: { color: '#ffffff', fontWeight: '600' },
  name: { fontSize: 16, fontWeight: '600', color: '#0f172a' },
  sub: { fontSize: 13, color: '#64748b', marginTop: 4 },
  empty: { textAlign: 'center', color: '#64748b', marginTop: 32 },
});
