import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  Loader2,
  MapPin,
  Pause,
  Play,
} from 'lucide-react';
import dispatchIllustration from '@/assets/dispatch-illustration.jpg';
import { useAuth } from '@/context/AuthContext';
import { fetchHubsRequest, loginRequest, registerRequest } from '@/services/api';
import { STATUS_FLOW, STATUS_META } from '@/lib/parcelConstants';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

const PREVIEW_STAGES = [
  {
    status: 'booked',
    note: 'Waybill issued at origin hub and queued for line-haul sorting.',
  },
  {
    status: 'in-transit',
    note: 'Dispatched from Ahmedabad Central Dispatch toward Mumbai corridor.',
  },
  {
    status: 'out-for-delivery',
    note: 'Assigned to local courier van for final doorstep delivery.',
  },
  {
    status: 'delivered',
    note: 'Signed and verified at destination address.',
  },
];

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

  // Interactive right-column showcase state
  const [previewIndex, setPreviewIndex] = useState(1);
  const [previewPlaying, setPreviewPlaying] = useState(true);
  const [hubs, setHubs] = useState([]);
  const [hubCache, setHubCache] = useState(null);

  const nameRef = useRef(null);
  const emailRef = useRef(null);
  const passwordRef = useRef(null);

  useEffect(() => {
    if (isAuthenticated) {
      navigate(role === 'agent' ? '/agent' : '/my-parcels', { replace: true });
    }
  }, [isAuthenticated, role, navigate]);

  useEffect(() => {
    let active = true;
    fetchHubsRequest()
      .then(({ hubs: data, cacheHeader }) => {
        if (!active) return;
        setHubs(data);
        setHubCache(cacheHeader);
      })
      .catch(() => {
        // Non-blocking decorative preview on login page
      });
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (!previewPlaying) return undefined;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return undefined;

    const timer = window.setInterval(() => {
      setPreviewIndex((prev) => (prev + 1) % PREVIEW_STAGES.length);
    }, 2800);
    return () => window.clearInterval(timer);
  }, [previewPlaying]);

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

  const activeStage = PREVIEW_STAGES[previewIndex];
  const activeMeta = STATUS_META[activeStage.status];

  return (
    <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6 sm:py-10">
      <div className="grid grid-cols-1 gap-8 lg:grid-cols-12 lg:items-start lg:gap-10">
        {/* Left column: Authentication Form */}
        <div className="lg:col-span-5">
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

          <section className="sp-surface-card rounded-[12px] border border-[#D8E0DB] bg-white p-5 sm:p-6">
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
                    ? 'border border-[#D8E0DB] bg-white text-[#1F2925]'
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
                    ? 'border border-[#D8E0DB] bg-white text-[#1F2925]'
                    : 'text-[#58645E] hover:text-[#1F2925]'
                )}
              >
                Create account
              </button>
            </div>

            {formError && (
              <div
                role="alert"
                className="sp-banner-enter mt-4 flex items-start gap-2.5 rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] p-3 text-sm text-[#A0322A]"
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
                  placeholder="you@example.com"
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
          </section>
        </div>

        {/* Right column: Bespoke Dispatch Illustration + Interactive Route Spine Showcase */}
        <aside
          aria-label="SwiftParcel dispatch network preview"
          className="space-y-4 lg:col-span-7"
        >
          <div className="sp-surface-card overflow-hidden rounded-[12px] border border-[#D8E0DB] bg-white">
            <div className="relative border-b border-[#D8E0DB] bg-[#F2F5F3]">
              <img
                src={dispatchIllustration}
                alt="Isometric architectural illustration of a SwiftParcel courier hub, parcel sorting lines, and delivery route pins"
                className="sp-image-reveal block h-[240px] w-full object-cover sm:h-[300px]"
              />
            </div>

            {/* Interactive Animated Route Spine Simulator */}
            <div className="p-5 sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="font-mono text-[11px] uppercase tracking-wider text-[#58645E]">
                    Interactive Waybill Preview
                  </p>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1F2925]">
                    <span>Ahmedabad</span>
                    <ArrowRight className="h-4 w-4 text-[#849089]" aria-hidden="true" />
                    <span>Mumbai</span>
                    <span className="rounded-[4px] border border-[#E5BFB3] bg-[#F7E5DF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#923A1E]">
                      EXPRESS
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span
                    style={{
                      backgroundColor: activeMeta.bg,
                      color: activeMeta.text,
                      borderColor: activeMeta.border,
                    }}
                    className="inline-flex items-center rounded-[4px] border px-2.5 py-1 text-xs font-medium"
                  >
                    {activeMeta.label}
                  </span>

                  <button
                    type="button"
                    onClick={() => setPreviewPlaying((prev) => !prev)}
                    aria-label={previewPlaying ? 'Pause route animation' : 'Play route animation'}
                    className="sp-btn inline-flex min-h-[36px] items-center gap-1.5 rounded-[8px] border border-[#849089] bg-white px-2.5 text-xs font-medium text-[#1F2925] cursor-pointer hover:bg-[#E7ECE9]"
                  >
                    {previewPlaying ? (
                      <>
                        <Pause className="h-3.5 w-3.5 text-[#58645E]" aria-hidden="true" />
                        <span>Pause</span>
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5 text-[#58645E]" aria-hidden="true" />
                        <span>Play</span>
                      </>
                    )}
                  </button>
                </div>
              </div>

              <ol
                aria-label="Interactive delivery stage preview"
                className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4 sm:gap-0"
              >
                {STATUS_FLOW.map((step, index) => {
                  const isCompleted =
                    previewIndex > index ||
                    (activeStage.status === 'delivered' && index === STATUS_FLOW.length - 1);
                  const isCurrent =
                    previewIndex === index && activeStage.status !== 'delivered';
                  const isDelivered =
                    activeStage.status === 'delivered' && index === STATUS_FLOW.length - 1;

                  return (
                    <li
                      key={step}
                      className="relative flex flex-col items-start sm:items-center sm:px-2"
                    >
                      {index > 0 && (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'sp-spine-line hidden sm:block absolute top-[11px] right-1/2 h-[2px] w-full -translate-y-1/2',
                            previewIndex >= index ? 'bg-[#1F2925]' : 'bg-[#D8E0DB]'
                          )}
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setPreviewPlaying(false);
                          setPreviewIndex(index);
                        }}
                        aria-current={previewIndex === index ? 'step' : undefined}
                        className="group relative z-10 flex cursor-pointer items-center gap-2 rounded-[6px] p-1 text-left sm:flex-col sm:items-center sm:text-center"
                      >
                        <span className="relative flex h-6 w-6 items-center justify-center">
                          {isCurrent && (
                            <span
                              aria-hidden="true"
                              className="sp-beacon-ring absolute inset-0 rounded-[4px] border border-[#B44725]"
                            />
                          )}
                          <span
                            className={cn(
                              'sp-spine-node relative flex h-6 w-6 items-center justify-center rounded-[4px] border',
                              isDelivered
                                ? 'border-[#1F6245] bg-[#1F6245] text-white'
                                : isCompleted
                                  ? 'border-[#1F2925] bg-[#1F2925] text-white'
                                  : isCurrent
                                    ? 'border-2 border-[#B44725] bg-[#F7E5DF] text-[#923A1E]'
                                    : 'border-[#849089] bg-white text-transparent group-hover:border-[#1F2925]'
                            )}
                          >
                            {isCompleted || isDelivered ? (
                              <Check className="h-3.5 w-3.5 stroke-[2.5]" aria-hidden="true" />
                            ) : isCurrent ? (
                              <span
                                className="h-2 w-2 rounded-[2px] bg-[#B44725]"
                                aria-hidden="true"
                              />
                            ) : null}
                          </span>
                        </span>

                        <span
                          className={cn(
                            'text-xs font-medium',
                            isDelivered
                              ? 'text-[#1F6245]'
                              : isCurrent
                                ? 'font-semibold text-[#923A1E]'
                                : isCompleted
                                  ? 'text-[#1F2925]'
                                  : 'text-[#58645E]'
                          )}
                        >
                          {STATUS_META[step].label}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>

              <p className="mt-4 rounded-[8px] border border-[#E7ECE9] bg-[#F2F5F3] px-3 py-2 text-xs text-[#58645E]">
                {activeStage.note}
              </p>
            </div>
          </div>

          {/* Live Regional Hub Network Snapshot */}
          {hubs.length > 0 && (
            <div className="rounded-[12px] border border-[#D8E0DB] bg-white p-4 sm:px-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#1F2925]">
                  <MapPin className="h-3.5 w-3.5 text-[#B44725]" aria-hidden="true" />
                  <span>Live regional dispatch hubs</span>
                </div>
                {hubCache && (
                  <span className="rounded-[4px] border border-[#D8E0DB] bg-[#F2F5F3] px-2 py-0.5 font-mono text-[11px] text-[#58645E]">
                    GET /hubs · X-Cache: {hubCache}
                  </span>
                )}
              </div>

              <div className="mt-3 flex flex-wrap gap-2">
                {hubs.map((hub) => (
                  <span
                    key={hub._id}
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-[6px] border px-2.5 py-1 text-xs',
                      hub.isOperational
                        ? 'border-[#D8E0DB] bg-[#F2F5F3] text-[#1F2925]'
                        : 'border-[#D9A7A2] bg-[#FCE9E6]/60 text-[#A0322A]'
                    )}
                  >
                    <span
                      aria-hidden="true"
                      className={cn(
                        'h-2 w-2 rounded-[2px]',
                        hub.isOperational ? 'bg-[#1F6245]' : 'bg-[#A0322A]'
                      )}
                    />
                    <span className="font-medium">{hub.city}</span>
                    <span className="font-mono text-[11px] text-[#58645E]">{hub.pincode}</span>
                  </span>
                ))}
              </div>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
