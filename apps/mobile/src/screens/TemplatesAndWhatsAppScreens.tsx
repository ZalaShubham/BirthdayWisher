import { useEffect, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text } from 'react-native';
import type { ApiResponse, WhatsAppAccountDTO, WishTemplateDTO } from '@birthdaywisher/shared-types';
import { mobileApi } from '../lib/api';
import { Card, Field, PrimaryButton } from '../components/UI';

export function WishTemplatesScreen() {
  const [templates, setTemplates] = useState<WishTemplateDTO[]>([]);
  const [name, setName] = useState('');
  const [content, setContent] = useState('');

  const load = () => {
    mobileApi
      .get<ApiResponse<WishTemplateDTO[]>>('/templates')
      .then((res) => setTemplates(res.data.data ?? []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async () => {
    if (!name.trim() || !content.trim()) return;
    await mobileApi.post('/templates', { name: name.trim(), content: content.trim() });
    setName('');
    setContent('');
    load();
  };

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.title}>New Wish Template</Text>
        <Field label="Name" value={name} onChangeText={setName} placeholder="Best Friend" />
        <Field
          label="Content"
          value={content}
          onChangeText={setContent}
          multiline
          placeholder="Happy Birthday {{firstName}}!"
        />
        <PrimaryButton title="Save Template" onPress={handleCreate} />
      </Card>

      {templates.map((t) => (
        <Card key={t.id}>
          <Text style={styles.title}>
            {t.name} {t.isDefault ? '(Default)' : ''}
          </Text>
          <Text style={styles.sub}>{t.content}</Text>
        </Card>
      ))}
    </ScrollView>
  );
}

export function WhatsAppIntegrationScreen() {
  const [accounts, setAccounts] = useState<WhatsAppAccountDTO[]>([]);
  const [displayName, setDisplayName] = useState('My Personal WhatsApp');
  const [phoneNumber, setPhoneNumber] = useState('');

  const load = () => {
    mobileApi
      .get<ApiResponse<WhatsAppAccountDTO[]>>('/whatsapp/accounts')
      .then((res) => setAccounts(res.data.data ?? []));
  };

  useEffect(() => {
    load();
  }, []);

  const handleConnectPersonal = async () => {
    try {
      await mobileApi.post('/whatsapp/connect', {
        accountType: 'personal',
        displayName: displayName.trim(),
        phoneNumber: phoneNumber.trim() || undefined,
      });
      load();
    } catch {
      Alert.alert('Error', 'Could not connect Personal WhatsApp. Check E.164 phone format.');
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Card>
        <Text style={styles.title}>Connect Personal WhatsApp</Text>
        <Text style={[styles.sub, { marginBottom: 10 }]}>
          Opens prefilled WhatsApp chats so you can review and tap Send.
        </Text>
        <Field label="Display Name" value={displayName} onChangeText={setDisplayName} />
        <Field
          label="Phone Number (E.164)"
          value={phoneNumber}
          onChangeText={setPhoneNumber}
          placeholder="+919876543210"
        />
        <PrimaryButton title="Connect Personal WhatsApp" onPress={handleConnectPersonal} />
      </Card>

      {accounts.map((a) => (
        <Card key={a.id}>
          <Text style={styles.title}>
            {a.displayName} ({a.accountType})
          </Text>
          <Text style={styles.sub}>
            {a.isConnected ? 'Connected' : 'Disconnected'} {a.phoneNumber ? `· ${a.phoneNumber}` : ''}
          </Text>
        </Card>
      ))}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8fafc', padding: 16 },
  title: { fontSize: 16, fontWeight: '600', color: '#0f172a', marginBottom: 4 },
  sub: { fontSize: 13, color: '#64748b' },
});
