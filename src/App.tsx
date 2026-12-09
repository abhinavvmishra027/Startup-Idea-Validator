/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ClayToastContainer } from './components/common/ClayToast';
import { ErrorBoundary } from './components/common/ErrorBoundary';
import { AppShell } from './components/dashboard/AppShell';
import { ThemeProvider } from './context/ThemeContext';
import { ValidatorProvider, useValidator } from './context/ValidatorContext';
import { AnalysisPage } from './pages/AnalysisPage';
import { AuthPage } from './pages/AuthPage';
import { CanvasPage } from './pages/CanvasPage';
import { CompetitorsPage } from './pages/CompetitorsPage';
import { Dashboard } from './pages/Dashboard';
import { FounderMoodPage } from './pages/FounderMoodPage';
import { IdeasPage } from './pages/IdeasPage';
import { InterviewInsightsPage } from './pages/InterviewInsightsPage';
import { InterviewsPage } from './pages/InterviewsPage';
import { LandingPage } from './pages/LandingPage';
import { NewIdeaPage } from './pages/NewIdeaPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { ValidationPage } from './pages/ValidationPage';

function AppRoutes() {
  const { toasts, dismissToast } = useValidator();

  return (
    <>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/auth" element={<AuthPage />} />

        <Route path="/app" element={<AppShell />}>
          <Route index element={<Navigate to="/app/overview" replace />} />
          <Route path="overview" element={<Dashboard />} />
          <Route path="ideas" element={<IdeasPage />} />
          <Route path="new-idea" element={<NewIdeaPage />} />
          <Route path="ideas/:id/edit" element={<NewIdeaPage />} />
          <Route path="analysis" element={<AnalysisPage />} />
          <Route path="canvas" element={<CanvasPage />} />
          <Route path="competitors" element={<CompetitorsPage />} />
          <Route path="interviews" element={<InterviewsPage />} />
          <Route path="interview-insights" element={<InterviewInsightsPage />} />
          <Route path="validation" element={<ValidationPage />} />
          <Route path="reports" element={<ReportsPage />} />
          <Route path="founder-mood" element={<FounderMoodPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>

        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>

      <ClayToastContainer toasts={toasts} onDismiss={dismissToast} />
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <BrowserRouter>
          <ValidatorProvider>
            <AppRoutes />
          </ValidatorProvider>
        </BrowserRouter>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
