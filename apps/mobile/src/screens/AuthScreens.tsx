import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { DEFAULT_TIMEZONE } from '@birthdaywisher/constants';
import { useAuth } from '../context/AuthContext';
import { Field, PrimaryButton } from '../components/UI';

export function SplashScreen() {
  return (
    <View style={styles.center}>
      <Text style={styles.logo}>BirthdayWisher</Text>
      <ActivityIndicator size="large" color="#4f46e5" style={{ marginTop: 16 }} />
    </View>
  );
}

export function LoginScreen({ onNavigateRegister }: { onNavigateRegister: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleLogin = async () => {
    setError(null);
    setLoading(true);
    try {
      await login(email.trim(), password);
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Invalid email or password';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.authContainer}>
      <Text style={styles.title}>Sign in to BirthdayWisher</Text>
      <Text style={styles.subtitle}>Manage contacts, birthdays & WhatsApp wishes</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="you@example.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="••••••••"
      />
      <PrimaryButton title={loading ? 'Signing in...' : 'Sign in'} onPress={handleLogin} disabled={loading} />
      <TouchableOpacity onPress={onNavigateRegister} style={styles.linkBtn}>
        <Text style={styles.linkText}>Don&apos;t have an account? Create one</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

export function RegisterScreen({ onNavigateLogin }: { onNavigateLogin: () => void }) {
  const { register } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [timezone, setTimezone] = useState(DEFAULT_TIMEZONE);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const handleRegister = async () => {
    setError(null);
    setLoading(true);
    try {
      await register({ name: name.trim(), email: email.trim(), password, timezone });
    } catch (err: unknown) {
      const msg =
        (err as { response?: { data?: { error?: { message?: string } } } })?.response?.data?.error
          ?.message ?? 'Registration failed';
      setError(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.authContainer}>
      <Text style={styles.title}>Create Account</Text>
      <Text style={styles.subtitle}>Start tracking birthdays & wishes</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      <Field label="Full Name" value={name} onChangeText={setName} placeholder="Riya Patel" />
      <Field
        label="Email"
        value={email}
        onChangeText={setEmail}
        autoCapitalize="none"
        keyboardType="email-address"
        placeholder="you@example.com"
      />
      <Field
        label="Password"
        value={password}
        onChangeText={setPassword}
        secureTextEntry
        placeholder="Minimum 8 characters"
      />
      <Field label="Timezone" value={timezone} onChangeText={setTimezone} />
      <PrimaryButton
        title={loading ? 'Creating...' : 'Create Account'}
        onPress={handleRegister}
        disabled={loading}
      />
      <TouchableOpacity onPress={onNavigateLogin} style={styles.linkBtn}>
        <Text style={styles.linkText}>Already have an account? Sign in</Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#f8fafc' },
  logo: { fontSize: 26, fontWeight: '700', color: '#0f172a' },
  authContainer: { flexGrow: 1, justifyContent: 'center', padding: 24, backgroundColor: '#f8fafc' },
  title: { fontSize: 24, fontWeight: '700', color: '#0f172a', marginBottom: 4 },
  subtitle: { fontSize: 14, color: '#64748b', marginBottom: 20 },
  error: { color: '#dc2626', marginBottom: 12, fontSize: 13 },
  linkBtn: { marginTop: 18, alignItems: 'center' },
  linkText: { color: '#4f46e5', fontWeight: '600', fontSize: 14 },
});
