import { Navigate, Route, Routes } from 'react-router-dom';
import { AppShell } from './components/AppShell.tsx';
import { ProtectedRoute } from './components/ProtectedRoute.tsx';
import { BirthdayCalendarPage } from './pages/BirthdayCalendarPage.tsx';
import { ContactDetailsPage } from './pages/ContactDetailsPage.tsx';
import { ContactFormPage } from './pages/ContactFormPage.tsx';
import { ContactsPage } from './pages/ContactsPage.tsx';
import { DashboardPage } from './pages/DashboardPage.tsx';
import { ForgotPasswordPage } from './pages/ForgotPasswordPage.tsx';
import { ImportContactsPage } from './pages/ImportContactsPage.tsx';
import { LoginPage } from './pages/LoginPage.tsx';
import { MessageApprovalPage } from './pages/MessageApprovalPage.tsx';
import { MessageHistoryPage } from './pages/MessageHistoryPage.tsx';
import { NotificationsPage } from './pages/NotificationsPage.tsx';
import { ProfilePage } from './pages/ProfilePage.tsx';
import { RegisterPage } from './pages/RegisterPage.tsx';
import { SettingsPage } from './pages/SettingsPage.tsx';
import { UpcomingBirthdaysPage } from './pages/UpcomingBirthdaysPage.tsx';
import { WhatsAppIntegrationPage } from './pages/WhatsAppIntegrationPage.tsx';
import { WishTemplatesPage } from './pages/WishTemplatesPage.tsx';

export default function App() {
  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/register" element={<RegisterPage />} />
      <Route path="/forgot-password" element={<ForgotPasswordPage />} />

      <Route element={<ProtectedRoute />}>
        <Route element={<AppShell />}>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/birthdays/upcoming" element={<UpcomingBirthdaysPage />} />
          <Route path="/birthdays/calendar" element={<BirthdayCalendarPage />} />
          <Route path="/contacts" element={<ContactsPage />} />
          <Route path="/contacts/new" element={<ContactFormPage />} />
          <Route path="/contacts/import" element={<ImportContactsPage />} />
          <Route path="/contacts/:id" element={<ContactDetailsPage />} />
          <Route path="/contacts/:id/edit" element={<ContactFormPage />} />
          <Route path="/templates" element={<WishTemplatesPage />} />
          <Route path="/whatsapp" element={<WhatsAppIntegrationPage />} />
          <Route path="/messages/approval" element={<MessageApprovalPage />} />
          <Route path="/messages/history" element={<MessageHistoryPage />} />
          <Route path="/notifications" element={<NotificationsPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
