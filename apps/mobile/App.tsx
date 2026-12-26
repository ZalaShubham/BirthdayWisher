import { useState } from 'react';
import { NavigationContainer } from '@react-navigation/native';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { StatusBar } from 'expo-status-bar';
import { AuthProvider, useAuth } from './src/context/AuthContext';
import { LoginScreen, RegisterScreen, SplashScreen } from './src/screens/AuthScreens';
import { BirthdayCalendarScreen, UpcomingBirthdaysScreen } from './src/screens/BirthdaysScreens';
import { ContactFormScreen, ContactsScreen, ImportContactsScreen } from './src/screens/ContactsScreens';
import { DashboardScreen } from './src/screens/DashboardScreen';
import {
  MessageApprovalScreen,
  MessageHistoryScreen,
  NotificationsScreen,
  SettingsScreen,
} from './src/screens/MessagesAndNotificationsScreens';
import {
  WhatsAppIntegrationScreen,
  WishTemplatesScreen,
} from './src/screens/TemplatesAndWhatsAppScreens';

const Stack = createNativeStackNavigator();
const Tab = createBottomTabNavigator();

function MainTabs() {
  return (
    <Tab.Navigator screenOptions={{ headerShown: true }}>
      <Tab.Screen name="Dashboard" component={DashboardScreen} />
      <Tab.Screen name="Contacts" component={ContactsScreen} />
      <Tab.Screen name="Birthdays" component={UpcomingBirthdaysScreen} />
      <Tab.Screen name="Settings" component={SettingsScreen} />
    </Tab.Navigator>
  );
}

function RootNavigator() {
  const { user, isLoading } = useAuth();
  const [authScreen, setAuthScreen] = useState<'login' | 'register'>('login');

  if (isLoading) {
    return <SplashScreen />;
  }

  if (!user) {
    return authScreen === 'login' ? (
      <LoginScreen onNavigateRegister={() => setAuthScreen('register')} />
    ) : (
      <RegisterScreen onNavigateLogin={() => setAuthScreen('login')} />
    );
  }

  return (
    <Stack.Navigator>
      <Stack.Screen name="Home" component={MainTabs} options={{ headerShown: false }} />
      <Stack.Screen name="ContactForm" component={ContactFormScreen} options={{ title: 'Contact' }} />
      <Stack.Screen name="ImportContacts" component={ImportContactsScreen} options={{ title: 'Import Contacts' }} />
      <Stack.Screen name="UpcomingBirthdays" component={UpcomingBirthdaysScreen} options={{ title: 'Upcoming Birthdays' }} />
      <Stack.Screen name="BirthdayCalendar" component={BirthdayCalendarScreen} options={{ title: 'Birthday Calendar' }} />
      <Stack.Screen name="WishTemplates" component={WishTemplatesScreen} options={{ title: 'Wish Templates' }} />
      <Stack.Screen name="WhatsAppIntegration" component={WhatsAppIntegrationScreen} options={{ title: 'WhatsApp Setup' }} />
      <Stack.Screen name="MessageApproval" component={MessageApprovalScreen} options={{ title: 'Message Approval' }} />
      <Stack.Screen name="MessageHistory" component={MessageHistoryScreen} options={{ title: 'Message History' }} />
      <Stack.Screen name="Notifications" component={NotificationsScreen} options={{ title: 'Notifications' }} />
    </Stack.Navigator>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <NavigationContainer>
        <RootNavigator />
      </NavigationContainer>
      <StatusBar style="auto" />
    </AuthProvider>
  );
}
