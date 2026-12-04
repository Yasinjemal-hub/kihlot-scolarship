import { useEffect, useState } from 'react';
import {
  LayoutDashboard,
  Trophy,
  Users,
  MessageSquareCheck,
  Award,
  LogOut,
  Menu,
  X,
  GraduationCap,
} from 'lucide-react';
import { apiFetch, getToken, setToken } from './api';
import LoginView from './components/LoginView';
import OverviewSection from './components/OverviewSection';
import LeaderboardSection from './components/LeaderboardSection';
import ParticipantsSection from './components/ParticipantsSection';
import EngagementsSection from './components/EngagementsSection';
import WinnersSection from './components/WinnersSection';

const NAV_ITEMS = [
  { id: 'overview', label: 'Overview', icon: LayoutDashboard },
  { id: 'leaderboard', label: 'Leaderboard', icon: Trophy },
  { id: 'participants', label: 'Participants', icon: Users },
  { id: 'engagements', label: 'Engagements', icon: MessageSquareCheck },
  { id: 'winners', label: 'Final Winners', icon: Award },
];

export default function App() {
  const [admin, setAdmin] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [overview, setOverview] = useState(null);
  const [leaderboard, setLeaderboard] = useState([]);
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewError, setOverviewError] = useState('');

  async function loadOverviewAndLeaderboard() {
    setOverviewLoading(true);
    setOverviewError('');
    try {
      const [ov, lb] = await Promise.all([apiFetch('/overview'), apiFetch('/leaderboard')]);
      setOverview(ov);
      setLeaderboard(lb.items || []);
    } catch (err) {
      if (err.status === 401) {
        setToken(null);
        setAdmin(null);
      } else {
        setOverviewError(err.message);
      }
    } finally {
      setOverviewLoading(false);
    }
  }

  useEffect(() => {
    async function checkAuth() {
      if (!getToken()) {
        setAuthChecking(false);
        return;
      }
      try {
        const data = await apiFetch('/auth/me');
        setAdmin(data.admin);
      } catch {
        setToken(null);
      } finally {
        setAuthChecking(false);
      }
    }
    checkAuth();
  }, []);

  useEffect(() => {
    if (admin) {
      loadOverviewAndLeaderboard();
    }
  }, [admin]);

  function handleLogout() {
    setToken(null);
    setAdmin(null);
  }

  if (authChecking) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-sm text-slate-500">
        Verifying admin session...
      </div>
    );
  }

  if (!admin) {
    return <LoginView onLogin={setAdmin} />;
  }

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col md:flex-row">
      {/* Sidebar (Desktop) */}
      <aside className="hidden md:flex md:w-64 md:flex-col bg-white border-r border-slate-200">
        <div className="p-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-9 h-9 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <div className="font-bold text-slate-900 text-sm">Kihlot Scholarship</div>
            <div className="text-xs text-slate-500">Admin Dashboard</div>
          </div>
        </div>

        <nav className="flex-1 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors cursor-pointer ${
                  active
                    ? 'bg-indigo-50 text-indigo-700'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-200">
          <div className="text-xs font-medium text-slate-900 truncate">{admin.fullName}</div>
          <div className="text-xs text-slate-500 truncate mb-3">{admin.email}</div>
          <button
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Mobile Header */}
      <header className="md:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
            <GraduationCap className="w-4 h-4" />
          </div>
          <span className="font-bold text-slate-900 text-sm">Kihlot Admin</span>
        </div>
        <button
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-2 rounded-lg text-slate-600 hover:bg-slate-100"
        >
          {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
        </button>
      </header>

      {/* Mobile Nav Drawer */}
      {mobileMenuOpen && (
        <div className="md:hidden bg-white border-b border-slate-200 p-3 space-y-1">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  setActiveTab(item.id);
                  setMobileMenuOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium ${
                  active ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600'
                }`}
              >
                <Icon className="w-4 h-4" />
                {item.label}
              </button>
            );
          })}
          <button
            onClick={handleLogout}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-red-600"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      )}

      {/* Main Content */}
      <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
        {activeTab === 'overview' && (
          <OverviewSection
            overview={overview}
            leaderboard={leaderboard}
            loading={overviewLoading}
            error={overviewError}
            onRefresh={loadOverviewAndLeaderboard}
          />
        )}
        {activeTab === 'leaderboard' && (
          <LeaderboardSection
            leaderboard={leaderboard}
            loading={overviewLoading}
            error={overviewError}
            onRefresh={loadOverviewAndLeaderboard}
          />
        )}
        {activeTab === 'participants' && <ParticipantsSection />}
        {activeTab === 'engagements' && (
          <EngagementsSection onReviewed={loadOverviewAndLeaderboard} />
        )}
        {activeTab === 'winners' && (
          <WinnersSection onUpdated={loadOverviewAndLeaderboard} />
        )}
      </main>
    </div>
  );
}
