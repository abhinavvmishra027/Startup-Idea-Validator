import {
  ArrowRight,
  CheckCircle2,
  ClipboardList,
  Compass,
  FileText,
  LayoutGrid,
  Lightbulb,
  MessageSquareText,
  ShieldCheck,
  Sparkles,
  Swords,
} from 'lucide-react';
import { motion } from 'motion/react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Bar,
  BarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ThemeToggle } from '../components/common/ThemeToggle';
import { useTheme } from '../context/ThemeContext';
import { useValidator } from '../context/ValidatorContext';

const PREVIEW_CHART_DATA = [
  { stage: 'Canvas', count: 8 },
  { stage: 'Assumptions', count: 6 },
  { stage: 'Interviews', count: 10 },
  { stage: 'Evidence', count: 4 },
];

export function LandingPage() {
  const { auth, enterDemoMode } = useValidator();
  const { isDark } = useTheme();
  const navigate = useNavigate();

  const handleStartValidating = () => {
    if (auth.isAuthenticated) {
      navigate('/app/overview');
    } else {
      navigate('/auth?mode=signup');
    }
  };

  const handleTryDemo = () => {
    enterDemoMode();
    navigate('/app/overview');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-[#F3F1FA] text-[#25243A]">
      {/* Top Bar Contract: 3 zones */}
      <header className="sticky top-0 z-40 clay-glass">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          <Link to="/" className="flex items-center gap-2.5 shrink-0">
            <span className="flex h-9 w-9 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7865D9] to-[#A69AEF] text-white shadow-md shadow-[#7865D9]/25">
              <Lightbulb className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="font-display text-base font-bold text-[#25243A] whitespace-nowrap">
              Startup Idea Validator
            </span>
          </Link>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#77758D]">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#25243A] transition-colors whitespace-nowrap shrink-0"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#25243A] transition-colors whitespace-nowrap shrink-0"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('why-validation')}
              className="hover:text-[#25243A] transition-colors whitespace-nowrap shrink-0"
            >
              Why Validation
            </button>
            <Link
              to="/auth"
              className="hover:text-[#25243A] transition-colors whitespace-nowrap shrink-0"
            >
              {auth.isAuthenticated ? 'Dashboard' : 'Sign In'}
            </Link>
          </nav>

          <div className="flex items-center gap-2.5 shrink-0">
            <ThemeToggle compact />
            <button
              type="button"
              onClick={handleStartValidating}
              className="clay-btn-primary px-4 py-2 text-sm font-medium whitespace-nowrap shrink-0"
            >
              Start Validating
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 space-y-24">
        {/* Hero Section */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6 space-y-6"
          >
            <p className="text-sm font-semibold text-[#7865D9]">
              From Startup Idea to Evidence-Based Validation
            </p>
            <h1
              className="font-display font-bold text-[#25243A] leading-[1.08] text-balance"
              style={{ fontSize: 'clamp(2.25rem, 4.2vw, 3.6rem)' }}
            >
              Your Startup Idea Deserves More Than a Guess.
            </h1>
            <p className="text-base sm:text-lg text-[#77758D] leading-relaxed max-w-xl">
              Systematically investigate customer problems, define target audiences, map
              competitors, plan unbiased discovery interviews, and separate AI-generated
              hypotheses from real customer evidence.
            </p>

            <div className="flex flex-wrap items-center gap-3.5 pt-1">
              <button
                type="button"
                onClick={handleStartValidating}
                className="clay-btn-primary inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold whitespace-nowrap"
              >
                <span>Start Validating</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
              <button
                type="button"
                onClick={() => scrollToSection('features')}
                className="clay-btn-secondary inline-flex items-center gap-2 px-5 py-3 text-sm font-semibold whitespace-nowrap"
              >
                <span>Explore Features</span>
              </button>
              <button
                type="button"
                onClick={handleTryDemo}
                className="px-4 py-3 text-sm font-semibold text-[#7865D9] hover:text-[#5E4BC4] transition-colors whitespace-nowrap"
              >
                Open Judge Demo
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs text-[#77758D] pt-2">
              <span>Structured Problem Canvas</span>
              <span aria-hidden="true">·</span>
              <span>Unbiased Interview Scripts</span>
              <span aria-hidden="true">·</span>
              <span>Evidence-First Tracker</span>
            </div>
          </motion.div>

          {/* Product Dashboard Preview */}
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: 0.06, ease: [0.16, 1, 0.3, 1] }}
            className="lg:col-span-6"
          >
            <div className="clay-card p-6 space-y-5">
              <div className="flex items-center justify-between gap-4 border-b border-[#EBEAF5] pb-4">
                <div>
                  <p className="text-xs font-medium text-[#77758D]">Workspace Preview</p>
                  <h2 className="font-display text-base font-bold text-[#25243A]">
                    Campus Lab &amp; Equipment Exchange
                  </h2>
                </div>
                <span className="rounded-xl bg-[#70B99A]/20 px-3 py-1 text-xs font-semibold text-[#1F6B4E]">
                  3/4 Stages Active
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3.5">
                <div className="clay-inset p-3.5 space-y-1">
                  <p className="text-xs text-[#77758D]">Assumptions Logged</p>
                  <p className="font-mono text-2xl font-bold text-[#25243A] tabular-nums">3</p>
                  <p className="text-xs text-[#1F6B4E] font-medium">1 Supported by evidence</p>
                </div>
                <div className="clay-inset p-3.5 space-y-1">
                  <p className="text-xs text-[#77758D]">Discovery Interviews</p>
                  <p className="font-mono text-2xl font-bold text-[#25243A] tabular-nums">
                    7 questions
                  </p>
                  <p className="text-xs text-[#7865D9] font-medium">1 Completed · 1 Planned</p>
                </div>
              </div>

              <div className="clay-panel p-4 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#25243A]">
                    Validation Activity Overview
                  </span>
                  <span className="text-xs text-[#77758D]">Demo workspace sample</span>
                </div>
                <div className="h-40 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={PREVIEW_CHART_DATA}>
                      <XAxis
                        dataKey="stage"
                        tick={{ fontSize: 11, fill: isDark ? '#B0ADC5' : '#77758D' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <YAxis hide />
                      <Tooltip
                        cursor={{
                          fill: isDark ? 'rgba(169, 154, 245, 0.1)' : 'rgba(120, 101, 217, 0.08)',
                        }}
                        contentStyle={{
                          borderRadius: '14px',
                          border: `1px solid ${isDark ? '#37364C' : '#EBEAF5'}`,
                          backgroundColor: isDark ? '#252539' : '#FFFFFF',
                          color: isDark ? '#F3F0FF' : '#25243A',
                          fontSize: '12px',
                        }}
                        itemStyle={{ color: isDark ? '#F3F0FF' : '#25243A' }}
                      />
                      <Bar
                        dataKey="count"
                        fill={isDark ? '#A99AF5' : '#7865D9'}
                        radius={[10, 10, 10, 10]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          </motion.div>
        </section>

        {/* How It Works */}
        <section id="how-it-works" className="space-y-8 scroll-mt-24">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#7865D9]">How It Works</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A]">
              Four disciplined steps from raw concept to verified evidence
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              {
                num: '01.',
                title: 'Capture Your Idea',
                desc: 'Document the target user, problem severity, alternatives, and geographic focus with autosaved drafts.',
              },
              {
                num: '02.',
                title: 'Surface Hypotheses',
                desc: 'Generate structured analysis and an interactive Problem Canvas—clearly labeled as hypotheses, not proof.',
              },
              {
                num: '03.',
                title: 'Interview Without Bias',
                desc: 'Create 10 non-leading discovery questions, run interviews, and record real customer quotes.',
              },
              {
                num: '04.',
                title: 'Track Real Evidence',
                desc: 'Move assumptions from Not tested to Supported or Challenged by evidence, then export your report.',
              },
            ].map((step) => (
              <div key={step.num} className="clay-card clay-card-hover p-6 space-y-3">
                <span className="font-mono text-sm font-bold text-[#7865D9] tabular-nums">
                  {step.num}
                </span>
                <h3 className="font-display text-base font-bold text-[#25243A]">{step.title}</h3>
                <p className="text-sm text-[#77758D] leading-relaxed">{step.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* Feature Showcase */}
        <section id="features" className="space-y-8 scroll-mt-24">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-semibold text-[#7865D9]">Platform Capabilities</p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A]">
              Every validation workflow connected to one shared idea record
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {[
              {
                icon: Sparkles,
                span: 'md:col-span-2',
                title: 'Structured AI & Demo Idea Analysis',
                desc: 'Analyze problem clarity, pain points, missing information, and practical experiments with an isolated service layer ready for live Gemini AI.',
                tint: 'bg-[#A69AEF]/20 text-[#5D4BC4]',
              },
              {
                icon: LayoutGrid,
                span: 'md:col-span-1',
                title: 'Interactive Problem Canvas',
                desc: 'Edit customer segments, assumptions, expected outcomes, evidence, and unanswered questions with backup restore.',
                tint: 'bg-[#B9D9F5]/45 text-[#2C5B88]',
              },
              {
                icon: Swords,
                span: 'md:col-span-1',
                title: 'Competitor Positioning Matrix',
                desc: 'Log manual competitor pricing, strengths, weaknesses, and visualize differentiation on an interactive chart.',
                tint: 'bg-[#E9B96D]/25 text-[#7A5210]',
              },
              {
                icon: MessageSquareText,
                span: 'md:col-span-1',
                title: 'Unbiased Interview Planner',
                desc: 'Generate 10 Mom-Test style questions across 7 themes, separate planned vs. completed calls, and capture answers.',
                tint: 'bg-[#70B99A]/20 text-[#1F6B4E]',
              },
              {
                icon: FileText,
                span: 'md:col-span-1',
                title: 'Printable Investor & Mentor Report',
                desc: 'Compile all inputs, hypotheses, and collected customer evidence into a clean printable PDF or Markdown brief.',
                tint: 'bg-[#A69AEF]/20 text-[#5D4BC4]',
              },
            ].map((feat) => {
              const Icon = feat.icon;
              return (
                <div
                  key={feat.title}
                  className={`clay-card clay-card-hover p-6 space-y-3 ${feat.span}`}
                >
                  <span
                    className={`inline-flex h-10 w-10 items-center justify-center rounded-2xl ${feat.tint}`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </span>
                  <h3 className="font-display text-lg font-bold text-[#25243A]">{feat.title}</h3>
                  <p className="text-sm text-[#77758D] leading-relaxed">{feat.desc}</p>
                </div>
              );
            })}
          </div>
        </section>

        {/* Why Startup Validation Matters */}
        <section id="why-validation" className="clay-card p-8 sm:p-10 space-y-6 scroll-mt-24">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-semibold text-[#7865D9]">Why Validation Matters</p>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#25243A] text-balance">
                AI can help you frame hypotheses—only customers can validate demand.
              </h2>
              <p className="text-sm sm:text-base text-[#77758D] leading-relaxed">
                Most early-stage startups fail not because the software couldn&apos;t be built,
                but because founders assumed a problem existed without testing it. Startup Idea
                Validator enforces intellectual honesty by separating founder claims, AI
                hypotheses, and observed customer behaviour.
              </p>
            </div>

            <div className="lg:col-span-5 space-y-3">
              {[
                {
                  icon: ShieldCheck,
                  text: 'Assumptions never auto-mark as validated from AI text.',
                },
                {
                  icon: ClipboardList,
                  text: 'Interview prompts probe past behaviour rather than pitching.',
                },
                {
                  icon: Compass,
                  text: 'Progress metrics reflect real completed tests and interviews.',
                },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.text} className="clay-inset px-4 py-3 flex items-center gap-3">
                    <CheckCircle2
                      className="h-4 w-4 text-[#1F6B4E] shrink-0 hidden"
                      aria-hidden="true"
                    />
                    <Icon className="h-4 w-4 text-[#7865D9] shrink-0" aria-hidden="true" />
                    <span className="text-sm font-medium text-[#25243A]">{item.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleStartValidating}
              className="clay-btn-primary px-6 py-3 text-sm font-semibold"
            >
              Start Validating Now
            </button>
            <button
              type="button"
              onClick={handleTryDemo}
              className="clay-btn-secondary px-5 py-3 text-sm font-semibold"
            >
              Launch Judge Demo Mode
            </button>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-[#DCD9EE] bg-[#EBEAF5]/70">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#77758D]">
          <div className="flex items-center gap-2 font-display font-semibold text-[#25243A]">
            <Lightbulb className="h-4 w-4 text-[#7865D9]" aria-hidden="true" />
            <span>Startup Idea Validator</span>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => scrollToSection('how-it-works')}
              className="hover:text-[#25243A]"
            >
              How It Works
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-[#25243A]"
            >
              Features
            </button>
            <Link to="/auth" className="hover:text-[#25243A]">
              Login / Sign Up
            </Link>
            <button type="button" onClick={handleTryDemo} className="hover:text-[#7865D9] font-medium">
              Demo Workspace
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
}
