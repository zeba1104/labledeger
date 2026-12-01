import React from 'react';
import { Sun, Moon } from 'lucide-react';
import { useTheme } from '../../context/ThemeContext';

/**
 * Light / dark switch. The knob slides and the sun and moon spin past each other;
 * the page itself is revealed with a circle that grows out of this button.
 */
export default function ThemeToggle({ className = '' }) {
  const { isDark, toggleTheme } = useTheme();
  const label = isDark ? 'Switch to light mode' : 'Switch to dark mode';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      aria-label={label}
      title={label}
      data-on={isDark}
      onClick={(e) => toggleTheme(e)}
      className={`theme-toggle ${className}`}
    >
      <span className="theme-toggle__knob" aria-hidden="true">
        <Sun className="theme-toggle__icon theme-toggle__sun" strokeWidth={2.5} />
        <Moon className="theme-toggle__icon theme-toggle__moon" strokeWidth={2.5} />
      </span>
    </button>
  );
}
