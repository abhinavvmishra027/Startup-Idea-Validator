import {
  Download,
  LogOut,
  Monitor,
  Moon,
  RotateCcw,
  ShieldCheck,
  Sun,
  Trash2,
  Upload,
  UserCheck,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useRef, useState, type ChangeEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { ConfirmModal } from '../components/common/ConfirmModal';
import { useTheme, type ThemePreference } from '../context/ThemeContext';
import { useValidator } from '../context/ValidatorContext';
import { downloadTextFile } from '../services/reportService';

export function SettingsPage() {
  const {
    db,
    auth,
    isCloudMode,
    enterDemoMode,
    logout,
    restoreDemoWorkspace,
    clearAllWorkspaceData,
    importWorkspaceData,
    notify,
  } = useValidator();
  const { preference, theme, setPreference } = useTheme();
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const [confirmRestore, setConfirmRestore] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);

  const themeOptions: Array<{
    value: ThemePreference;
    label: string;
    description: string;
    Icon: typeof Sun;
  }> = [
    {
      value: 'light',
      label: 'Light Mode',
      description: 'Soft lavender Claymorphism daylight palette',
      Icon: Sun,
    },
    {
      value: 'dark',
      label: 'Dark Mode',
      description: 'Deep obsidian navy with luminous lavender accents',
      Icon: Moon,
    },
    {
      value: 'system',
      label: 'System Preference',
      description: `Follows your OS setting (currently ${theme})`,
      Icon: Monitor,
    },
  ];

  const handleExportWorkspace = () => {
    const json = JSON.stringify(db, null, 2);
    const dateStamp = new Date().toISOString().slice(0, 10);
    downloadTextFile(
      `startup-idea-validator-backup-${dateStamp}.json`,
      json,
      'application/json'
    );
    notify('Workspace JSON backup exported.');
  };

  const handleImportFile = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = typeof reader.result === 'string' ? reader.result : '';
      const ok = importWorkspaceData(content);
      if (ok) {
        notify('Workspace JSON imported successfully.');
      } else {
        notify('Invalid workspace JSON file. No changes applied.', 'error');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="max-w-4xl space-y-6"
    >
      {/* Profile & Session */}
      <section className="clay-card p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#A69AEF]/25 text-[#5D4BC4]">
              <UserCheck className="h-6 w-6" aria-hidden="true" />
            </span>
            <div>
              <h2 className="font-display text-base font-bold text-[#25243A]">
                {auth.user?.name ?? 'Guest Preview'}
              </h2>
              <p className="text-xs text-[#77758D]">
                {auth.user?.email ?? 'Local browser session'} ·{' '}
                {isCloudMode
                  ? 'Firebase Cloud Sync active'
                  : auth.isDemoMode
                    ? 'Judge Demo Mode active'
                    : auth.user?.role ?? 'Offline Workspace'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {!auth.isDemoMode && !isCloudMode && (
              <button
                type="button"
                onClick={() => {
                  enterDemoMode();
                  notify('Judge Demo Mode enabled.');
                }}
                className="clay-btn-secondary px-4 py-2 text-xs font-semibold whitespace-nowrap"
              >
                Enable Judge Demo Mode
              </button>
            )}
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/auth');
              }}
              className="clay-btn-secondary inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-rose-700 whitespace-nowrap"
            >
              <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{auth.isAuthenticated ? 'Sign Out' : 'Go to Sign In'}</span>
            </button>
          </div>
        </div>

        <div className="clay-inset px-4 py-3 flex items-start gap-2.5 text-xs text-[#77758D]">
          <ShieldCheck className="h-4 w-4 text-[#1F6B4E] shrink-0 mt-0.5" aria-hidden="true" />
          <span>
            {isCloudMode
              ? 'Your ideas, canvases, competitors, interviews, and validation evidence are securely synced to your Firebase Firestore account across sessions and devices.'
              : 'Your current session is stored locally in browser LocalStorage. Sign in with Google on the Auth page to sync your workspace to Firebase Firestore.'}
          </span>
        </div>
      </section>

      {/* Theme & Appearance */}
      <section className="clay-card p-6 space-y-4">
        <div className="space-y-1">
          <h3 className="font-display text-base font-bold text-[#25243A]">
            Appearance &amp; Theme Preference
          </h3>
          <p className="text-xs text-[#77758D]">
            Choose Light Mode, Dark Mode, or sync automatically with your device preference. Saved locally across refreshes.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          {themeOptions.map(({ value, label, description, Icon }) => {
            const active = preference === value;
            return (
              <button
                key={value}
                type="button"
                onClick={() => {
                  setPreference(value);
                  notify(`Theme set to ${label}.`);
                }}
                aria-pressed={active}
                className={`p-4 rounded-2xl text-left transition-all flex flex-col gap-2 ${
                  active
                    ? 'clay-btn-primary'
                    : 'clay-inset hover:opacity-90'
                }`}
              >
                <div className="flex items-center justify-between">
                  <Icon className="h-5 w-5" aria-hidden="true" />
                  {active && (
                    <span className="text-[11px] font-bold uppercase tracking-wide">
                      Active
                    </span>
                  )}
                </div>
                <div>
                  <div className="font-display text-sm font-bold">{label}</div>
                  <div
                    className={`text-xs mt-0.5 ${
                      active ? 'opacity-90' : 'text-[#77758D]'
                    }`}
                  >
                    {description}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* Workspace Summary */}
      <section className="clay-card p-6 space-y-4">
        <h3 className="font-display text-base font-bold text-[#25243A]">
          Workspace Data &amp; Backup
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div className="clay-inset p-3.5">
            <div className="font-mono text-xl font-bold text-[#25243A] tabular-nums">
              {db.ideas.length}
            </div>
            <div className="text-xs text-[#77758D]">Ideas</div>
          </div>
          <div className="clay-inset p-3.5">
            <div className="font-mono text-xl font-bold text-[#25243A] tabular-nums">
              {db.analyses.length}
            </div>
            <div className="text-xs text-[#77758D]">Analyses</div>
          </div>
          <div className="clay-inset p-3.5">
            <div className="font-mono text-xl font-bold text-[#25243A] tabular-nums">
              {db.interviews.length}
            </div>
            <div className="text-xs text-[#77758D]">Interviews</div>
          </div>
          <div className="clay-inset p-3.5">
            <div className="font-mono text-xl font-bold text-[#25243A] tabular-nums">
              {db.validations.length}
            </div>
            <div className="text-xs text-[#77758D]">Assumptions</div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={handleExportWorkspace}
            className="clay-btn-primary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            <span>Export Workspace JSON</span>
          </button>

          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <Upload className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Import Workspace JSON</span>
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            onChange={handleImportFile}
            className="hidden"
          />

          <button
            type="button"
            onClick={() => setConfirmRestore(true)}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold whitespace-nowrap"
          >
            <RotateCcw className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Restore Demo Dataset</span>
          </button>

          <button
            type="button"
            onClick={() => setConfirmClear(true)}
            className="clay-btn-secondary inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-rose-700 whitespace-nowrap"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            <span>Clear All Data</span>
          </button>
        </div>
      </section>

      <ConfirmModal
        open={confirmRestore}
        title="Restore sample demo dataset?"
        description="This will replace your current workspace records with the 2 pre-loaded Promptathon sample startup ideas, analyses, interviews, and validation logs."
        confirmLabel="Restore Demo Data"
        destructive={false}
        onCancel={() => setConfirmRestore(false)}
        onConfirm={() => {
          restoreDemoWorkspace();
          setConfirmRestore(false);
          notify('Sample demo dataset restored.');
        }}
      />

      <ConfirmModal
        open={confirmClear}
        title="Clear all workspace data?"
        description="This permanently deletes all ideas, canvases, analyses, competitors, interviews, and validation records stored in your browser. Export a JSON backup first if needed."
        confirmLabel="Clear Everything"
        destructive={true}
        onCancel={() => setConfirmClear(false)}
        onConfirm={() => {
          clearAllWorkspaceData();
          setConfirmClear(false);
          notify('All workspace data cleared.');
        }}
      />
    </motion.div>
  );
}
