import { useState } from 'react';
import { HashRouter, Navigate, Route, Routes, useNavigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import {
  getChurches,
  getReports,
  getSession,
  resetAllReports,
  saveReport,
  setSession,
  updateChurchPastorName,
  type SaveReportInput,
} from './lib/dataService';
import { buildDemoPastorProfile, DEMO_ADMIN_PROFILE } from './lib/mockData';
import type { Church, ChurchReport, UserProfile } from './lib/types';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { AssistantPage } from './pages/AssistantPage';
import { LoginPage } from './pages/LoginPage';
import { ReportPage } from './pages/ReportPage';

function AppRoutes() {
  const navigate = useNavigate();
  const [churches, setChurches] = useState<Church[]>(() => getChurches());
  const [reports, setReports] = useState<ChurchReport[]>(() => getReports());
  const [profile, setProfile] = useState<UserProfile | null>(() => getSession());

  const handleLogin = (nextProfile: UserProfile) => {
    setSession(nextProfile);
    setProfile(nextProfile);
    navigate(nextProfile.role === 'admin' ? '/admin' : '/report', { replace: true });
  };

  const handleLogout = () => {
    setSession(null);
    setProfile(null);
    navigate('/', { replace: true });
  };

  const handleQuickSwitchRole = () => {
    if (!profile) return;
    if (profile.role === 'admin') {
      const targetChurch =
        churches.find((c) => !c.isCentral) ?? churches[0];
      if (!targetChurch) return;
      handleLogin(buildDemoPastorProfile(targetChurch.id, targetChurch.name));
      return;
    }
    handleLogin(DEMO_ADMIN_PROFILE);
  };

  const handleSaveReport = (data: SaveReportInput) => {
    const saved = saveReport(data);
    setReports(getReports());
    return saved;
  };

  const handleUpdatePastorName = (churchId: string, pastorName: string) => {
    setChurches(updateChurchPastorName(churchId, pastorName));
  };

  const handleResetReports = () => {
    resetAllReports();
    setReports([]);
  };

  if (!profile) {
    return (
      <Routes>
        <Route
          path="*"
          element={<LoginPage churches={churches} onLogin={handleLogin} />}
        />
      </Routes>
    );
  }

  return (
    <Layout
      profile={profile}
      onLogout={handleLogout}
      onQuickSwitchRole={handleQuickSwitchRole}
    >
      <Routes>
        <Route
          path="/report"
          element={
            <ReportPage
              profile={profile}
              churches={churches}
              reports={reports}
              onSaveReport={handleSaveReport}
              onUpdatePastorName={handleUpdatePastorName}
            />
          }
        />
        <Route
          path="/admin"
          element={
            profile.role === 'admin' ? (
              <AdminDashboardPage
                churches={churches}
                reports={reports}
                onResetReports={handleResetReports}
                onNavigateToReport={() => navigate('/report')}
              />
            ) : (
              <Navigate to="/report" replace />
            )
          }
        />
        <Route
          path="/assistant"
          element={
            <AssistantPage
              profile={profile}
              churches={churches}
              reports={reports}
            />
          }
        />
        <Route
          path="*"
          element={
            <Navigate
              to={profile.role === 'admin' ? '/admin' : '/report'}
              replace
            />
          }
        />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <HashRouter>
      <AppRoutes />
    </HashRouter>
  );
}
