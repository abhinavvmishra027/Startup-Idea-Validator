import {
  AlertTriangle,
  BrainCircuit,
  CheckSquare,
  FileText,
  Home,
  LayoutDashboard,
  LayoutGrid,
  Lightbulb,
  LogOut,
  Menu,
  MessageSquareText,
  Plus,
  RefreshCw,
  Search,
  Settings,
  Smile,
  Sparkles,
  Swords,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useValidator } from '../../context/ValidatorContext';
import { ThemeToggle } from '../common/ThemeToggle';

const SIDEBAR_LINKS = [
  { to: '/app/overview', label: 'Overview', icon: LayoutDashboard },
  { to: '/app/ideas', label: 'My Startup Ideas', icon: Lightbulb },
  { to: '/app/analysis', label: 'New Analysis', icon: Sparkles },
  { to: '/app/canvas', label: 'Problem Canvas', icon: LayoutGrid },
  { to: '/app/competitors', label: 'Competitor Research', icon: Swords },
  { to: '/app/interviews', label: 'Customer Interviews', icon: MessageSquareText },
  { to: '/app/interview-insights', label: 'AI Interview Insights', icon: BrainCircuit },
  { to: '/app/validation', label: 'Validation Tracker', icon: CheckSquare },
  { to: '/app/reports', label: 'Reports', icon: FileText },
  { to: '/app/founder-mood', label: 'Founder Mood 😂', icon: Smile },
  { to: '/app/settings', label: 'Settings', icon: Settings },
];

const ROUTE_TITLES: Record<string, string> = {
  '/app/overview': 'Overview',
  '/app/ideas': 'My Startup Ideas',
  '/app/new-idea': 'Startup Idea Input',
  '/app/analysis': 'AI Idea Analysis',
  '/app/canvas': 'Problem Canvas',
  '/app/competitors': 'Competitor Research',
  '/app/interviews': 'Customer Interviews',
  '/app/interview-insights': 'AI Interview Insights',
  '/app/validation': 'Validation Tracker',
  '/app/reports': 'Final Report',
  '/app/founder-mood': 'Founder Mood 😂',
  '/app/settings': 'Settings',
};

export function AppShell() {
  const {
    db,
    auth,
    activeIdea,
    authReady,
    isCloudMode,
    isCloudLoading,
    storageError,
    retryCloudSync,
    setActiveIdeaId,
    logout,
    enterDemoMode,
  } = useValidator();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const location = useLocation();
  const navigate = useNavigate();

  const currentTitle =
    ROUTE_TITLES[location.pathname] ??
    (location.pathname.includes('/edit') ? 'Edit Startup Idea' : 'Workspace');

  const searchResults = searchQuery.trim()
    ? db.ideas.filter(
        (i) =>
          i.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
          i.industry.toLowerCase().includes(searchQuery.toLowerCase()) ||
          i.targetAudience.toLowerCase().includes(searchQuery.toLowerCase())
      )
    : [];

  const sidebarBody = (
    <div className="flex h-full flex-col bg-[#EBEAF5] border-r border-white/80 select-none">
      <div className="px-5 h-16 flex items-center justify-between border-b border-[#DCD9EE]">
        <Link
          to="/"
          onClick={() => setMobileOpen(false)}
          className="flex items-center gap-2.5 group"
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7865D9] to-[#A69AEF] text-white shadow-md shadow-[#7865D9]/25 transition-transform group-hover:scale-105">
            <Lightbulb className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="font-display text-sm font-bold text-[#25243A] whitespace-nowrap">
            Startup Idea Validator
          </span>
        </Link>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close sidebar"
          className="lg:hidden rounded-xl p-1.5 text-[#77758D] hover:bg-white/70 hover:text-[#25243A]"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-1.5">
        {SIDEBAR_LINKS.map((item) => {
          const Icon = item.icon;
          return (
            <NavLink
              key={item.to}
              to={item.to}
              onClick={() => setMobileOpen(false)}
              className={({ isActive }) =>
                `flex items-center gap-3 px-3.5 py-2.5 rounded-2xl text-sm font-medium transition-all duration-150 whitespace-nowrap ${
                  isActive
                    ? 'clay-btn-primary text-white'
                    : 'text-[#595770] hover:bg-white/70 hover:text-[#25243A]'
                }`
              }
            >
              {({ isActive }) => (
                <>
                  <Icon
                    className={`h-4 w-4 shrink-0 ${
                      isActive ? 'text-white' : 'text-[#7865D9]'
                    }`}
                    aria-hidden="true"
                  />
                  <span className="truncate">{item.label}</span>
                </>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="p-4 border-t border-[#DCD9EE] space-y-3">
        <div className="clay-card p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-[#25243A] truncate">
                {auth.user?.name ?? 'Guest Session'}
              </p>
              <p className="text-xs text-[#77758D] truncate">
                {isCloudMode
                  ? isCloudLoading
                    ? 'Syncing Cloud...'
                    : 'Firebase Cloud Sync'
                  : auth.isDemoMode
                    ? 'Judge Demo Mode'
                    : auth.user?.email ?? 'Local workspace'}
              </p>
            </div>
            {auth.isAuthenticated ? (
              <button
                type="button"
                onClick={async () => {
                  await logout();
                  navigate('/auth');
                }}
                title="Sign out"
                aria-label="Sign out"
                className="rounded-xl p-2 text-[#77758D] hover:bg-[#EBEAF5] hover:text-[#25243A] transition-colors"
              >
                <LogOut className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={enterDemoMode}
                className="text-xs font-semibold text-[#7865D9] hover:underline whitespace-nowrap"
              >
                Demo Mode
              </button>
            )}
          </div>
          <Link
            to="/"
            className="flex items-center gap-1.5 text-xs font-medium text-[#77758D] hover:text-[#7865D9] transition-colors"
          >
            <Home className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Back to Landing Page</span>
          </Link>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-[#F3F1FA] text-[#25243A]">
      {/* Desktop Sidebar */}
      <aside className="no-print hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {sidebarBody}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="no-print fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#25243A]/35 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-72 max-w-[85vw] h-full z-10">{sidebarBody}</aside>
        </div>
      )}

      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Bar */}
        <header className="no-print sticky top-0 z-30 h-16 clay-glass px-4 sm:px-6 lg:px-8 flex items-center justify-between gap-6">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="lg:hidden clay-btn-secondary p-2"
            >
              <Menu className="h-4 w-4" />
            </button>
            <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm min-w-0">
              <Link
                to="/app/overview"
                className="text-[#77758D] hover:text-[#25243A] whitespace-nowrap shrink-0"
              >
                Workspace
              </Link>
              <span className="text-[#A69AEF] shrink-0" aria-hidden="true">
                /
              </span>
              <h1 className="font-display font-semibold text-[#25243A] truncate">
                {currentTitle}
              </h1>
            </nav>
          </div>

          {/* Search Ideas */}
          <div className="hidden md:block relative w-72">
            <div className="relative">
              <Search
                className="h-4 w-4 text-[#77758D] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onFocus={() => setSearchOpen(true)}
                onBlur={() => window.setTimeout(() => setSearchOpen(false), 180)}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setSearchOpen(true);
                }}
                placeholder="Search startup ideas..."
                aria-label="Search startup ideas"
                className="clay-input w-full pl-9 pr-3 py-2 text-xs"
              />
            </div>

            {searchOpen && searchQuery.trim() !== '' && (
              <div className="absolute top-full left-0 right-0 mt-2 clay-card p-2 z-40 space-y-1">
                {searchResults.length === 0 ? (
                  <p className="px-3 py-2 text-xs text-[#77758D]">
                    No ideas match &ldquo;{searchQuery}&rdquo;
                  </p>
                ) : (
                  searchResults.slice(0, 5).map((idea) => (
                    <button
                      key={idea.id}
                      type="button"
                      onMouseDown={() => {
                        setActiveIdeaId(idea.id);
                        setSearchQuery('');
                        setSearchOpen(false);
                        navigate('/app/canvas');
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#EBEAF5] transition-colors"
                    >
                      <p className="text-xs font-semibold text-[#25243A] truncate">{idea.name}</p>
                      <p className="text-xs text-[#77758D] truncate">{idea.industry}</p>
                    </button>
                  ))
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3 shrink-0">
            {activeIdea && (
              <span className="hidden xl:inline-block text-xs text-[#77758D] truncate max-w-[180px]">
                Active: <strong className="text-[#25243A]">{activeIdea.name}</strong>
              </span>
            )}
            <ThemeToggle />
            <button
              type="button"
              onClick={() => navigate('/app/new-idea')}
              className="clay-btn-primary inline-flex items-center gap-2 px-3.5 sm:px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span className="hidden sm:inline">New Idea</span>
            </button>
          </div>
        </header>

        <main className="flex-1 w-full max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-8 space-y-6">
          {storageError && (
            <div
              role="alert"
              className="no-print clay-card border border-amber-300/80 bg-amber-50/90 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-amber-900"
            >
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-amber-700" aria-hidden="true" />
                <span>{storageError}</span>
              </div>
              {isCloudMode && (
                <button
                  type="button"
                  disabled={isCloudLoading}
                  onClick={() => void retryCloudSync()}
                  className="clay-btn-secondary inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold shrink-0 disabled:opacity-60"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isCloudLoading ? 'animate-spin' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isCloudLoading ? 'Syncing...' : 'Retry Sync'}</span>
                </button>
              )}
            </div>
          )}

          {isCloudMode && (!authReady || isCloudLoading) && db.ideas.length === 0 ? (
            <div className="clay-card p-10 text-center space-y-3">
              <RefreshCw
                className="h-7 w-7 text-[#7865D9] animate-spin mx-auto"
                aria-hidden="true"
              />
              <h2 className="font-display text-base font-bold text-[#25243A]">
                Syncing your saved workspace...
              </h2>
              <p className="text-xs text-[#77758D] max-w-md mx-auto">
                Loading your startup ideas, interviews, canvases, and validation records from Firebase Firestore.
              </p>
            </div>
          ) : (
            <Outlet />
          )}
        </main>
      </div>
    </div>
  );
}
