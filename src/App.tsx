/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { RequireAdmin, RequireAuth } from './components/ProtectedRoute';
import { AuthProvider } from './contexts/AuthContext';
import {
  AdminLogsPage,
  AdminOverviewPage,
  AdminPaymentsPage,
  AdminPlansPage,
  AdminSettingsPage,
  AdminSubscriptionsPage,
  AdminUsersPage,
} from './pages/AdminDashboardPages';
import { ForgotPasswordPage, LoginPage, RegisterPage } from './pages/AuthPages';
import {
  ClientOverviewPage,
  ClientPaymentsPage,
  ClientProfilePage,
  ClientRobotPage,
  ClientSubscriptionPage,
} from './pages/ClientDashboardPages';
import { LandingPage } from './pages/LandingPage';
import { PlansPage } from './pages/PlansPage';

export default function App() {
  return (
    <ErrorBoundary>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            {/* Public Routes */}
            <Route path="/" element={<LandingPage />} />
            <Route path="/plans" element={<PlansPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/forgot-password" element={<ForgotPasswordPage />} />

            {/* Client Protected Routes */}
            <Route
              path="/dashboard"
              element={
                <RequireAuth>
                  <ClientOverviewPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/robot"
              element={
                <RequireAuth>
                  <ClientRobotPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/subscription"
              element={
                <RequireAuth>
                  <ClientSubscriptionPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/payments"
              element={
                <RequireAuth>
                  <ClientPaymentsPage />
                </RequireAuth>
              }
            />
            <Route
              path="/dashboard/profile"
              element={
                <RequireAuth>
                  <ClientProfilePage />
                </RequireAuth>
              }
            />

            {/* Admin Protected Routes */}
            <Route
              path="/admin"
              element={
                <RequireAdmin>
                  <AdminOverviewPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/users"
              element={
                <RequireAdmin>
                  <AdminUsersPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/plans"
              element={
                <RequireAdmin>
                  <AdminPlansPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/subscriptions"
              element={
                <RequireAdmin>
                  <AdminSubscriptionsPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/payments"
              element={
                <RequireAdmin>
                  <AdminPaymentsPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/logs"
              element={
                <RequireAdmin>
                  <AdminLogsPage />
                </RequireAdmin>
              }
            />
            <Route
              path="/admin/settings"
              element={
                <RequireAdmin>
                  <AdminSettingsPage />
                </RequireAdmin>
              }
            />

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ErrorBoundary>
  );
}
