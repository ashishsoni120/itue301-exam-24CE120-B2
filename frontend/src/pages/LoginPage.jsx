import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, KeyRound, Loader2 } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { loginRequest, registerRequest } from '@/services/api';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export function LoginPage() {
  const { isAuthenticated, role, login } = useAuth();
  const navigate = useNavigate();

  const [mode, setMode] = useState('signin'); // 'signin' | 'register'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [formError, setFormError] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(role === 'agent' ? '/agent' : '/my-parcels', { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  function validate(currentMode = mode) {
    const errors = {};
    const trimmedEmail = email.trim();

    if (currentMode === 'register' && name.trim().length < 2) {
      errors.name = 'Enter your full name (at least 2 characters).';
    }
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password || password.length < 6) {
      errors.password = 'Password must be at least 6 characters.';
    }
    return errors;
  }

  function handleModeSwitch(nextMode) {
    setMode(nextMode);
    setFieldErrors({});
    setFormError('');
    setStatusNote('');
    setTouched({});
  }

  function fillDemoAccount(demoEmail) {
    setMode('signin');
    setEmail(demoEmail);
    setPassword('Swift@123');
    setFieldErrors({});
    setFormError('');
    setStatusNote(`Filled demo credentials for ${demoEmail}.`);
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setFormError('');
    setStatusNote('');

    const errors = validate(mode);
    setFieldErrors(errors);
    setTouched({ name: true, email: true, password: true });

    if (Object.keys(errors).length > 0) {
      if (errors.name) nameRef.current?.focus();
      else if (errors.email) emailRef.current?.focus();
      else if (errors.password) passwordRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      if (mode === 'register') {
        await registerRequest({
          name: name.trim(),
          email: email.trim(),
          password,
          phone: phone.trim(),
        });
        try {
          const authData = await loginRequest({
            email: email.trim(),
            password,
          });
          login(authData);
          navigate(authData.role === 'agent' ? '/agent' : '/my-parcels', {
            replace: true,
          });
          return;
        } catch {
          setMode('signin');
          setStatusNote('Account created. Sign in with your email and password.');
          setSubmitting(false);
          return;
        }
      }

      const authData = await loginRequest({
        email: email.trim(),
        password,
      });
      login(authData);
      navigate(authData.role === 'agent' ? '/agent' : '/my-parcels', {
        replace: true,
      });
    } catch (err) {
      setFormError(err.message || 'Unable to sign in. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-12">
      <div className="max-w-[460px]">
        <div className="mb-6">
          <p className="font-mono text-xs uppercase tracking-wider text-[#58645E]">
            Regional Dispatch Desk
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1F2925] sm:text-3xl">
            {mode === 'signin' ? 'Sign in to SwiftParcel' : 'Create customer account'}
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-[#58645E]">
            Book parcels across operational hubs, track delivery milestones, or manage dispatch
            updates.
          </p>
        </div>

        <section className="rounded-[12px] border border-[#D8E0DB] bg-white p-5 sm:p-6">
          {/* Mode switcher */}
          <div
            role="group"
            aria-label="Authentication mode"
            className="grid grid-cols-2 gap-1 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] p-1"
          >
            <button
              type="button"
              aria-pressed={mode === 'signin'}
              onClick={() => handleModeSwitch('signin')}
              className={cn(
                'sp-btn min-h-[44px] rounded-[6px] px-3 text-sm font-medium cursor-pointer',
                mode === 'signin'
                  ? 'bg-white text-[#1F2925] border border-[#D8E0DB]'
                  : 'text-[#58645E] hover:text-[#1F2925]'
              )}
            >
              Sign in
            </button>
            <button
              type="button"
              aria-pressed={mode === 'register'}
              onClick={() => handleModeSwitch('register')}
              className={cn(
                'sp-btn min-h-[44px] rounded-[6px] px-3 text-sm font-medium cursor-pointer',
                mode === 'register'
                  ? 'bg-white text-[#1F2925] border border-[#D8E0DB]'
                  : 'text-[#58645E] hover:text-[#1F2925]'
              )}
            >
              Create account
            </button>
          </div>

          {formError && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] p-3 text-sm text-[#A0322A]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{formError}</span>
            </div>
          )}

          {statusNote && !formError && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 rounded-[8px] border border-[#C7DCE8] bg-[#E7F0F5] p-3 text-sm text-[#31586E]"
            >
              {statusNote}
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-name"
                  className="block text-sm font-medium text-[#1F2925]"
                >
                  Full name
                </label>
                <p id="auth-name-hint" className="mt-0.5 text-xs text-[#69756F]">
                  Used on your parcel booking receipts.
                </p>
                <input
                  ref={nameRef}
                  id="auth-name"
                  name="name"
                  type="text"
                  autoComplete="name"
                  required
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (fieldErrors.name) {
                      setFieldErrors((prev) => ({ ...prev, name: undefined }));
                    }
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, name: true }))}
                  aria-invalid={Boolean(fieldErrors.name)}
                  aria-describedby={
                    fieldErrors.name ? 'auth-name-hint auth-name-error' : 'auth-name-hint'
                  }
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white px-3 py-2 text-sm text-[#1F2925] placeholder:text-[#69756F]"
                  placeholder="Aarav Patel"
                />
                {touched.name && fieldErrors.name && (
                  <p id="auth-name-error" className="mt-1 text-xs font-medium text-[#A0322A]">
                    {fieldErrors.name}
                  </p>
                )}
              </div>
            )}

            <div>
              <label
                htmlFor="auth-email"
                className="block text-sm font-medium text-[#1F2925]"
              >
                Email address
              </label>
              <p id="auth-email-hint" className="mt-0.5 text-xs text-[#69756F]">
                Enter the email registered with SwiftParcel.
              </p>
              <input
                ref={emailRef}
                id="auth-email"
                name="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (fieldErrors.email) {
                    setFieldErrors((prev) => ({ ...prev, email: undefined }));
                  }
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, email: true }))}
                aria-invalid={Boolean(fieldErrors.email)}
                aria-describedby={
                  fieldErrors.email ? 'auth-email-hint auth-email-error' : 'auth-email-hint'
                }
                className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white px-3 py-2 text-sm text-[#1F2925] placeholder:text-[#69756F]"
                placeholder="customer@swiftparcel.in"
              />
              {touched.email && fieldErrors.email && (
                <p id="auth-email-error" className="mt-1 text-xs font-medium text-[#A0322A]">
                  {fieldErrors.email}
                </p>
              )}
            </div>

            {mode === 'register' && (
              <div>
                <label
                  htmlFor="auth-phone"
                  className="block text-sm font-medium text-[#1F2925]"
                >
                  Phone number <span className="font-normal text-[#69756F]">(optional)</span>
                </label>
                <p id="auth-phone-hint" className="mt-0.5 text-xs text-[#69756F]">
                  10-digit mobile number for delivery updates.
                </p>
                <input
                  id="auth-phone"
                  name="phone"
                  type="tel"
                  autoComplete="tel"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  aria-describedby="auth-phone-hint"
                  className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white px-3 py-2 font-mono text-sm text-[#1F2925] placeholder:text-[#69756F]"
                  placeholder="9876543210"
                />
              </div>
            )}

            <div>
              <label
                htmlFor="auth-password"
                className="block text-sm font-medium text-[#1F2925]"
              >
                Password
              </label>
              <p id="auth-password-hint" className="mt-0.5 text-xs text-[#69756F]">
                Minimum 6 characters.
              </p>
              <div className="relative mt-1.5">
                <input
                  ref={passwordRef}
                  id="auth-password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete={mode === 'signin' ? 'current-password' : 'new-password'}
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    if (fieldErrors.password) {
                      setFieldErrors((prev) => ({ ...prev, password: undefined }));
                    }
                  }}
                  onBlur={() => setTouched((prev) => ({ ...prev, password: true }))}
                  aria-invalid={Boolean(fieldErrors.password)}
                  aria-describedby={
                    fieldErrors.password
                      ? 'auth-password-hint auth-password-error'
                      : 'auth-password-hint'
                  }
                  className="min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white py-2 pl-3 pr-12 text-sm text-[#1F2925] placeholder:text-[#69756F]"
                  placeholder="••••••"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  aria-pressed={showPassword}
                  className="absolute right-0.5 top-1/2 flex h-[40px] w-[44px] -translate-y-1/2 items-center justify-center rounded-[6px] text-[#58645E] cursor-pointer hover:bg-[#E7ECE9] hover:text-[#1F2925]"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
              {touched.password && fieldErrors.password && (
                <p id="auth-password-error" className="mt-1 text-xs font-medium text-[#A0322A]">
                  {fieldErrors.password}
                </p>
              )}
            </div>

            <Button type="submit" disabled={submitting} className="w-full">
              {submitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                  <span>{mode === 'signin' ? 'Signing in…' : 'Creating account…'}</span>
                </>
              ) : (
                <span>{mode === 'signin' ? 'Sign in' : 'Create account'}</span>
              )}
            </Button>
          </form>

          {/* Evaluator quick-fill demo accounts */}
          <div className="mt-6 border-t border-[#D8E0DB] pt-4">
            <div className="flex items-center gap-1.5 text-xs font-medium text-[#58645E]">
              <KeyRound className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Demo accounts (password: </span>
              <code className="font-mono text-[#1F2925]">Swift@123</code>
              <span>)</span>
            </div>
            <div className="mt-2.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => fillDemoAccount('customer@swiftparcel.in')}
                className="sp-btn flex min-h-[44px] flex-col items-start justify-center rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-1.5 text-left cursor-pointer hover:border-[#849089] hover:bg-[#E7ECE9]"
              >
                <span className="text-xs font-semibold text-[#1F2925]">Customer demo</span>
                <span className="font-mono text-[11px] text-[#58645E] truncate max-w-full">
                  customer@swiftparcel.in
                </span>
              </button>

              <button
                type="button"
                onClick={() => fillDemoAccount('agent@swiftparcel.in')}
                className="sp-btn flex min-h-[44px] flex-col items-start justify-center rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-1.5 text-left cursor-pointer hover:border-[#849089] hover:bg-[#E7ECE9]"
              >
                <span className="text-xs font-semibold text-[#1F2925]">Agent demo</span>
                <span className="font-mono text-[11px] text-[#58645E] truncate max-w-full">
                  agent@swiftparcel.in
                </span>
              </button>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
