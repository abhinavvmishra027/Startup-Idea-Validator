import { Moon, Sun } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

interface ThemeToggleProps {
  compact?: boolean;
}

export function ThemeToggle({ compact = false }: ThemeToggleProps) {
  const { isDark, toggleTheme } = useTheme();

  return (
    <button
      type="button"
      onClick={toggleTheme}
      aria-label={isDark ? 'Dark Mode active, switch to Light Mode' : 'Light Mode active, switch to Dark Mode'}
      title={isDark ? 'Dark Mode (click for Light Mode)' : 'Light Mode (click for Dark Mode)'}
      className="clay-btn-secondary inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-semibold whitespace-nowrap shrink-0"
    >
      {isDark ? (
        <Moon className="h-4 w-4 text-[#A99AF5]" aria-hidden="true" />
      ) : (
        <Sun className="h-4 w-4 text-[#E9B96D]" aria-hidden="true" />
      )}
      {!compact && (
        <span className="hidden sm:inline">
          {isDark ? 'Dark' : 'Light'}
        </span>
      )}
    </button>
  );
}
