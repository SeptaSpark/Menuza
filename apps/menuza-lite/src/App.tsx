import { lazy, Suspense } from 'react';
import { Outlet, Route, Routes } from 'react-router';
import { AuthProvider, RequireAuth } from './auth/AuthProvider';
import { RequireBusiness } from './auth/BusinessProvider';
import { ErrorBoundary } from './components/ErrorBoundary';
import { PageLoader } from './components/States';
import { ToastProvider } from './components/Toast';
import type { MenuzaApi } from './services/api';
import { ApiProvider } from './services/ApiProvider';

// Customers download the menu only, never the dashboard.
const PublicMenuPage = lazy(() => import('./publicMenu/PublicMenuPage'));
const DirectoryPage = lazy(() => import('./pages/DirectoryPage'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const SignupPage = lazy(() => import('./pages/SignupPage'));
const ForgotPasswordPage = lazy(() => import('./pages/ForgotPasswordPage'));
const ResetPasswordPage = lazy(() => import('./pages/ResetPasswordPage'));
const SignOutPage = lazy(() => import('./pages/SignOutPage'));
const OnboardingPage = lazy(() => import('./pages/OnboardingPage'));
const DashboardLayout = lazy(() => import('./layouts/DashboardLayout'));
const OverviewPage = lazy(() => import('./pages/OverviewPage'));
const MenuItemsPage = lazy(() => import('./pages/MenuItemsPage'));
const ScanMenuPage = lazy(() => import('./pages/ScanMenuPage'));
const CategoriesPage = lazy(() => import('./pages/CategoriesPage'));
const CombosPage = lazy(() => import('./pages/CombosPage'));
const CateringPage = lazy(() => import('./pages/CateringPage'));
const QrCodesPage = lazy(() => import('./pages/QrCodesPage'));
const StudioPage = lazy(() => import('./pages/StudioPage'));
const AnalyticsPage = lazy(() => import('./pages/AnalyticsPage'));
const SettingsPage = lazy(() => import('./pages/SettingsPage'));
const AdminLayout = lazy(() => import('./layouts/AdminLayout'));
const AdminPage = lazy(() => import('./pages/AdminPage'));
const AdminAccountsPage = lazy(() => import('./pages/AdminAccountsPage'));
const AdminProblemsPage = lazy(() => import('./pages/AdminProblemsPage'));
const AdminStickersPage = lazy(() => import('./pages/AdminStickersPage'));
const AdminTicketsPage = lazy(() => import('./pages/AdminTicketsPage'));
const SupportPage = lazy(() => import('./pages/SupportPage'));
const AdminTemplatesPage = lazy(() => import('./pages/AdminTemplatesPage'));
const TemplatesPage = lazy(() => import('./pages/TemplatesPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));

export function App({ api }: { api: MenuzaApi }) {
  return (
    <ErrorBoundary>
      <ApiProvider api={api}>
        <ToastProvider>
          <Suspense fallback={<PageLoader />}>
            <Routes>
              <Route path="/m/:slug" element={<PublicMenuPage />}>
                <Route index element={null} />
                <Route path="catering" element={null} />
              </Route>
              <Route path="/explore" element={<DirectoryPage />} />
              <Route element={<AuthProvider><Outlet /></AuthProvider>}>
                <Route path="/" element={<LandingPage />} />
                <Route path="/privacy" element={<PrivacyPage />} />
                <Route path="/login" element={<LoginPage />} />
                <Route path="/signup" element={<SignupPage />} />
                <Route path="/sign-out" element={<SignOutPage />} />
                <Route path="/forgot-password" element={<ForgotPasswordPage />} />
                <Route path="/reset-password" element={<ResetPasswordPage />} />
                <Route element={<RequireAuth />}>
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/admin" element={<AdminLayout />}>
                    <Route index element={<AdminPage />} />
                    <Route path="templates" element={<AdminTemplatesPage />} />
                    <Route path="stickers" element={<AdminStickersPage />} />
                    <Route path="accounts" element={<AdminAccountsPage />} />
                    <Route path="tickets" element={<AdminTicketsPage />} />
                    <Route path="problems" element={<AdminProblemsPage />} />
                  </Route>
                  <Route element={<RequireBusiness />}>
                    <Route path="/dashboard" element={<DashboardLayout />}>
                      <Route index element={<OverviewPage />} />
                      <Route path="menu" element={<MenuItemsPage />} />
                      <Route path="scan" element={<ScanMenuPage />} />
                      <Route path="categories" element={<CategoriesPage />} />
                      <Route path="combos" element={<CombosPage />} />
                      <Route path="catering" element={<CateringPage />} />
                      <Route path="qr" element={<QrCodesPage />} />
                      <Route path="studio" element={<StudioPage />} />
                      <Route path="analytics" element={<AnalyticsPage />} />
                      <Route path="templates" element={<TemplatesPage />} />
                      <Route path="support" element={<SupportPage />} />
                      <Route path="settings" element={<SettingsPage />} />
                    </Route>
                  </Route>
                </Route>
                <Route path="*" element={<NotFoundPage />} />
              </Route>
            </Routes>
          </Suspense>
        </ToastProvider>
      </ApiProvider>
    </ErrorBoundary>
  );
}
