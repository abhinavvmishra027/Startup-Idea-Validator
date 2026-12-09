import {
  AlertCircle,
  ArrowLeft,
  Eye,
  EyeOff,
  Info,
  Lightbulb,
  Sparkles,
} from 'lucide-react';
import { motion } from 'motion/react';
import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { useValidator } from '../context/ValidatorContext';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AuthPage() {
  const [searchParams] = useSearchParams();
  const initialMode = searchParams.get('mode') === 'signup' ? 'signup' : 'login';

  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [isGoogleLoading, setIsGoogleLoading] = useState(false);

  const { signInWithGoogle, loginWithEmail, signupWithEmail, enterDemoMode, notify } =
    useValidator();
  const navigate = useNavigate();

  const handleGoogleSignIn = async () => {
    setError(null);
    setIsGoogleLoading(true);
    try {
      const ok = await signInWithGoogle();
      if (ok) {
        notify('Signed in with Google. Syncing your cloud workspace...', 'success');
        navigate('/app/overview');
      }
    } finally {
      setIsGoogleLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (mode === 'signup' && name.trim().length < 2) {
      setError('Please enter your full name (at least 2 characters).');
      return;
    }

    if (!EMAIL_REGEX.test(email.trim())) {
      setError('Please enter a valid email address.');
      return;
    }

    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (mode === 'signup') {
      signupWithEmail(name, email);
      notify(`Welcome, ${name.trim()}! Local workspace ready.`, 'success');
    } else {
      loginWithEmail(email);
      notify('Signed in to your local validation workspace.', 'success');
    }
    navigate('/app/overview');
  };

  const handleDemoEntry = () => {
    enterDemoMode();
    notify('Entered Judge Demo Mode with sample startup data.', 'info');
    navigate('/app/overview');
  };

  return (
    <div className="min-h-screen bg-[#F3F1FA] text-[#25243A] flex flex-col justify-center px-4 py-10">
      <div className="max-w-md w-full mx-auto space-y-6">
        <div className="flex items-center justify-between">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-[#77758D] hover:text-[#25243A] transition-colors"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            <span>Back to Home</span>
          </Link>

          <div className="flex items-center gap-2.5">
            <div className="flex items-center gap-2">
              <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#7865D9] to-[#A69AEF] text-white">
                <Lightbulb className="h-4 w-4" aria-hidden="true" />
              </span>
              <span className="font-display text-sm font-bold text-[#25243A]">
                Startup Idea Validator
              </span>
            </div>
            <ThemeToggle compact />
          </div>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.22 }}
          className="clay-card p-6 sm:p-8 space-y-6"
        >
          {/* Mode Tabs */}
          <div className="clay-inset p-1.5 grid grid-cols-2 gap-1.5">
            <button
              type="button"
              onClick={() => {
                setMode('login');
                setError(null);
              }}
              className={`py-2 rounded-xl text-sm font-semibold transition-all ${
                mode === 'login'
                  ? 'clay-btn-primary text-white'
                  : 'text-[#77758D] hover:text-[#25243A]'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError(null);
              }}
              className={`py-2 rounded-xl text-sm font-semibold transition-all ${
                mode === 'signup'
                  ? 'clay-btn-primary text-white'
                  : 'text-[#77758D] hover:text-[#25243A]'
              }`}
            >
              Create Account
            </button>
          </div>

          <div className="space-y-1">
            <h1 className="font-display text-xl font-bold text-[#25243A]">
              {mode === 'login' ? 'Welcome back, founder' : 'Start validating your idea'}
            </h1>
            <p className="text-xs text-[#77758D]">
              Access your structured canvases, interview scripts, and evidence logs across devices.
            </p>
          </div>

          <button
            type="button"
            disabled={isGoogleLoading}
            onClick={handleGoogleSignIn}
            className="clay-btn-primary w-full inline-flex items-center justify-center gap-2.5 py-2.5 text-sm font-semibold disabled:opacity-60"
          >
            <Sparkles className="h-4 w-4" aria-hidden="true" />
            <span>{isGoogleLoading ? 'Signing in...' : 'Continue with Google (Cloud Sync)'}</span>
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-[#DCD9EE]" />
            <span className="shrink mx-3 text-xs text-[#77758D]">or local session</span>
            <div className="flex-grow border-t border-[#DCD9EE]" />
          </div>

          <form onSubmit={handleSubmit} noValidate className="space-y-4">
            {mode === 'signup' && (
              <div className="space-y-1.5">
                <label htmlFor="auth-name" className="block text-xs font-semibold text-[#25243A]">
                  Full name
                </label>
                <input
                  id="auth-name"
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Aarav Sharma"
                  className="clay-input w-full px-3.5 py-2.5 text-sm"
                />
              </div>
            )}

            <div className="space-y-1.5">
              <label htmlFor="auth-email" className="block text-xs font-semibold text-[#25243A]">
                Email address
              </label>
              <input
                id="auth-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="founder@university.edu"
                className="clay-input w-full px-3.5 py-2.5 text-sm"
              />
            </div>

            <div className="space-y-1.5">
              <label htmlFor="auth-password" className="block text-xs font-semibold text-[#25243A]">
                Password
              </label>
              <div className="relative">
                <input
                  id="auth-password"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Minimum 6 characters"
                  className="clay-input w-full pl-3.5 pr-10 py-2.5 text-sm"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((p) => !p)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-lg p-1.5 text-[#77758D] hover:text-[#25243A]"
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
            </div>

            {error && (
              <div className="flex items-start gap-2 rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700">
                <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            <button
              type="submit"
              className="clay-btn-secondary w-full py-2.5 text-sm font-semibold"
            >
              {mode === 'login' ? 'Sign In Locally' : 'Create Local Workspace'}
            </button>
          </form>

          <button
            type="button"
            onClick={handleDemoEntry}
            className="clay-btn-secondary w-full inline-flex items-center justify-center gap-2 py-2.5 text-sm font-semibold text-[#5E4BC4]"
          >
            <Sparkles className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Enter Judge Demo Mode</span>
          </button>

          <div className="clay-inset px-3.5 py-3 flex items-start gap-2.5 text-xs text-[#77758D] leading-relaxed">
            <Info className="h-4 w-4 text-[#7865D9] shrink-0 mt-0.5" aria-hidden="true" />
            <span>
              Use <strong>Continue with Google</strong> to save your startup ideas, canvases,
              interviews, and evidence to Firebase Firestore, or use Judge Demo Mode for offline
              browser evaluation.
            </span>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
