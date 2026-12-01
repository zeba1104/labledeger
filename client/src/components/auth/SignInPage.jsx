import React, { Suspense, useEffect, useId, useRef, useState } from 'react';
import { Lock, Mail, AlertCircle, LogIn, Eye, EyeOff, ArrowLeft, ChevronDown } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Button, Field, Input, Checkbox, Alert, RoleBadge, Logo, ThemeToggle } from '../ui';

// The 3D box is only loaded when the brand panel is actually visible (lg and up)
const HeroScene = React.lazy(() => import('../three/HeroScene'));

// Demo accounts for the quick-fill buttons (seeded test users, see the project README)
const DEMO_ACCOUNTS = [
  { name: 'Dr. Sarah Chen', role: 'Admin', email: 'admin@yopmail.com' },
  { name: 'Dr. Anita Rao', role: 'Researcher', email: 'researcher@yopmail.com' },
  { name: 'Ravi Patel', role: 'Technician', email: 'tech@yopmail.com' },
  { name: 'Dr. Marcus Vance', role: 'Viewer', email: 'auditor@yopmail.com' },
];

const LG_QUERY = '(min-width: 1024px)';

function useIsLarge() {
  const get = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function' && window.matchMedia(LG_QUERY).matches;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window.matchMedia !== 'function') return undefined;
    const mq = window.matchMedia(LG_QUERY);
    const onChange = () => setMatches(mq.matches);
    onChange();
    if (mq.addEventListener) mq.addEventListener('change', onChange);
    else mq.addListener(onChange);
    return () => {
      if (mq.removeEventListener) mq.removeEventListener('change', onChange);
      else mq.removeListener(onChange);
    };
  }, []);
  return matches;
}

const validateEmail = (val) => {
  const trimmed = val.trim();
  if (!trimmed) {
    return 'Enter your lab email address.';
  }
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(trimmed)) {
    return 'Enter a valid email address, for example name@yopmail.com.';
  }
  return '';
};

const validatePassword = (val) => {
  if (!val) {
    return 'Enter your password.';
  }
  if (val.length < 6) {
    return 'Password must be at least 6 characters.';
  }
  return '';
};

/**
 * Dedicated sign-in page: a calm brand panel on the left (lg and up) and the
 * form on the right. On success, AuthContext sets the user and hides the
 * landing page, so this page simply unmounts.
 *
 * Props: onBack: called by the "Back" button (return to the landing page).
 */
export default function SignInPage({ onBack }) {
  const { login } = useAuth();
  const isLarge = useIsLarge();
  const emailRef = useRef(null);
  const mountedRef = useRef(true);
  const demoId = useId();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(true);
  const [demoOpen, setDemoOpen] = useState(false);

  // Field errors
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [formError, setFormError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    mountedRef.current = true;
    emailRef.current?.focus({ preventScroll: true });
    return () => {
      mountedRef.current = false;
    };
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    const emailErr = validateEmail(email);
    const passwordErr = validatePassword(password);

    setEmailError(emailErr);
    setPasswordError(passwordErr);

    if (emailErr || passwordErr) {
      return;
    }

    setLoading(true);
    try {
      await login(email.trim().toLowerCase(), password);
    } catch (err) {
      if (mountedRef.current) setFormError(err.message || 'Check your email and password, then try again.');
    } finally {
      if (mountedRef.current) setLoading(false);
    }
  };

  const fillDemo = (acct) => {
    setEmail(acct.email);
    setPassword('password123');
    setEmailError('');
    setPasswordError('');
    setFormError('');
  };

  return (
    <div className="min-h-screen flex bg-white text-slate-900 antialiased">
      {/* Brand panel */}
      <aside className="hidden lg:flex lg:w-[46%] xl:w-1/2 flex-col justify-between gap-8 bg-slate-50 border-r border-slate-200 px-12 py-10">
        <Logo />
        <div className="w-full max-w-lg mx-auto">
          <div className="h-[420px] w-full" aria-hidden={isLarge ? undefined : true}>
            {isLarge && (
              <Suspense fallback={<div className="h-full w-full" />}>
                <HeroScene className="h-full w-full" />
              </Suspense>
            )}
          </div>
          <p className="mt-8 text-lg leading-relaxed text-slate-700 tracking-tight">
            LabLedger keeps every sample traceable, from registration and storage to transfers and disposal.
          </p>
        </div>
        <p className="text-xs text-slate-500">Sample tracking for research labs</p>
      </aside>

      {/* Form */}
      <main className="flex-1 min-w-0 flex flex-col">
        <div className="flex items-center justify-between gap-4 px-4 sm:px-8 pt-4 sm:pt-6">
          <Logo size="sm" subtitle={null} className="lg:invisible" />
          <ThemeToggle />
        </div>

        <div className="flex-1 flex items-center justify-center px-4 sm:px-8 py-10">
          <div className="w-full max-w-sm">
            <Button variant="ghost" size="sm" icon={ArrowLeft} onClick={onBack} className="-ml-3">
              Back
            </Button>

            <div className="mt-6">
              <h1 className="text-2xl font-semibold tracking-tight text-slate-900">Sign in to LabLedger</h1>
              <p className="mt-1.5 text-sm text-slate-500">Use the account your lab admin set up for you.</p>
            </div>

            <form onSubmit={handleSubmit} className="mt-8 space-y-4">
              {formError && (
                <Alert tone="danger" icon={AlertCircle} title="Sign-in failed">
                  {formError}
                </Alert>
              )}

              <Field label="Email" error={emailError}>
                <Input
                  ref={emailRef}
                  type="email"
                  icon={Mail}
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailError) setEmailError(validateEmail(e.target.value));
                  }}
                  onBlur={() => setEmailError(validateEmail(email))}
                  placeholder="name@yopmail.com"
                  autoComplete="email"
                  required
                />
              </Field>

              <Field
                label="Password"
                error={passwordError}
                labelAction={
                  <button
                    type="button"
                    onClick={() => setShowPassword(!showPassword)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-slate-500 hover:text-slate-800 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                  >
                    {showPassword ? <EyeOff className="w-3.5 h-3.5" aria-hidden="true" /> : <Eye className="w-3.5 h-3.5" aria-hidden="true" />}
                    {showPassword ? 'Hide' : 'Show'}
                  </button>
                }
              >
                <Input
                  type={showPassword ? 'text' : 'password'}
                  icon={Lock}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (passwordError) setPasswordError(validatePassword(e.target.value));
                  }}
                  onBlur={() => setPasswordError(validatePassword(password))}
                  placeholder="Your password"
                  autoComplete="current-password"
                  required
                />
              </Field>

              <Checkbox
                label="Keep me signed in"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
              />

              <div className="pt-2">
                <Button type="submit" variant="primary" size="lg" fullWidth loading={loading} icon={LogIn}>
                  {loading ? 'Signing in…' : 'Sign in'}
                </Button>
              </div>
            </form>

            {/* Demo accounts */}
            <div className="mt-8 border-t border-slate-200 pt-4">
              <button
                type="button"
                aria-expanded={demoOpen}
                aria-controls={demoId}
                onClick={() => setDemoOpen((o) => !o)}
                className="w-full flex items-center justify-between gap-2 py-1.5 text-[13px] font-medium text-slate-700 hover:text-slate-900 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
              >
                Try a demo account
                <ChevronDown
                  className={`w-4 h-4 text-slate-400 transition-transform duration-200 ease-out ${demoOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>
              <div id={demoId} hidden={!demoOpen} className="pt-3">
                <p className="text-xs text-slate-500 mb-3">Pick a role to fill in its sign-in details.</p>
                <div className="grid grid-cols-2 gap-2">
                  {DEMO_ACCOUNTS.map((acct) => (
                    <button
                      key={acct.email}
                      type="button"
                      onClick={() => fillDemo(acct)}
                      className="flex flex-col items-start gap-1 px-2.5 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 hover:border-slate-300 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/70"
                      aria-label={`Fill in ${acct.name} (${acct.role})`}
                    >
                      <span className="w-full truncate text-[13px] font-medium text-slate-800">{acct.name}</span>
                      <RoleBadge role={acct.role} size="sm" />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <p className="mt-8 text-xs text-slate-500 leading-relaxed">
              Accounts are created by your lab admin, who sends your sign-in details by email.
            </p>
          </div>
        </div>
      </main>
    </div>
  );
}
