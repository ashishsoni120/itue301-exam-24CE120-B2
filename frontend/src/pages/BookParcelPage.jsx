import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  PackagePlus,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { bookParcelRequest, fetchHubsRequest } from '@/services/api';
import { calculateParcelCharge, formatRupees } from '@/lib/parcelConstants';
import { Button } from '@/components/ui/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import { cn } from '@/lib/utils';

const WEIGHT_PRESETS = [0.5, 2, 5, 10];

export function BookParcelPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');

  const [originHubId, setOriginHubId] = useState('');
  const [destinationCity, setDestinationCity] = useState('');
  const [weightKg, setWeightKg] = useState('2');
  const [serviceType, setServiceType] = useState('standard');

  const [touched, setTouched] = useState({});
  const [fieldErrors, setFieldErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const [bookedParcel, setBookedParcel] = useState(null);
  const [copiedTracking, setCopiedTracking] = useState(false);

  const originTriggerRef = useRef(null);
  const destinationRef = useRef(null);
  const weightRef = useRef(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadHubs = useCallback(async () => {
    setHubsLoading(true);
    setHubsError('');
    try {
      const { hubs: fetchedHubs } = await fetchHubsRequest({
        token,
        onUnauthorized: handleUnauthorized,
      });
      setHubs(fetchedHubs);
    } catch (err) {
      if (err.status !== 401) {
        setHubsError('Unable to load dispatch hubs. Please retry.');
      }
    } finally {
      setHubsLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    loadHubs();
  }, [loadHubs]);

  const operationalCount = hubs.filter((h) => h.isOperational).length;
  const selectedOriginHub = hubs.find((h) => h._id === originHubId);

  // Derived estimate during render — never stored in separate state
  const numericWeight = Number(weightKg);
  const estimatedCharge = calculateParcelCharge(weightKg, serviceType);
  const isWeightValid =
    weightKg !== '' &&
    Number.isFinite(numericWeight) &&
    numericWeight >= 0.1 &&
    numericWeight <= 30;
  const weightSubtotal = isWeightValid ? Math.round(20 * numericWeight) : null;

  function validateForm() {
    const errors = {};
    const selectedHub = hubs.find((h) => h._id === originHubId);

    if (!originHubId) {
      errors.originHubId = 'Select an operational origin hub.';
    } else if (selectedHub && !selectedHub.isOperational) {
      errors.originHubId = 'Selected hub is currently non-operational.';
    }

    if (!destinationCity.trim()) {
      errors.destinationCity = 'Enter a destination city.';
    }

    if (!isWeightValid) {
      errors.weightKg = 'Enter a weight between 0.1 kg and 30 kg.';
    }

    if (serviceType !== 'standard' && serviceType !== 'express') {
      errors.serviceType = 'Select a service type.';
    }

    return errors;
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitError('');

    const errors = validateForm();
    setFieldErrors(errors);
    setTouched({
      originHubId: true,
      destinationCity: true,
      weightKg: true,
      serviceType: true,
    });

    if (Object.keys(errors).length > 0) {
      if (errors.originHubId) originTriggerRef.current?.focus();
      else if (errors.destinationCity) destinationRef.current?.focus();
      else if (errors.weightKg) weightRef.current?.focus();
      return;
    }

    setSubmitting(true);
    try {
      const response = await bookParcelRequest({
        originHubId,
        destinationCity: destinationCity.trim(),
        weightKg: Number(weightKg),
        serviceType,
        token,
        onUnauthorized: handleUnauthorized,
      });
      setBookedParcel(response.parcel);
      setCopiedTracking(false);
    } catch (err) {
      if (err.status !== 401) {
        setSubmitError(err.message || 'Unable to book parcel. Please try again.');
      }
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyTracking() {
    if (!bookedParcel?.trackingId) return;
    try {
      await navigator.clipboard.writeText(bookedParcel.trackingId);
      setCopiedTracking(true);
    } catch {
      setCopiedTracking(false);
    }
  }

  function handleResetForNewBooking() {
    setBookedParcel(null);
    setCopiedTracking(false);
    setDestinationCity('');
    setWeightKg('2');
    setServiceType('standard');
    setFieldErrors({});
    setTouched({});
    setSubmitError('');
  }

  if (bookedParcel) {
    return (
      <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
        <div className="sp-surface-card max-w-[620px] rounded-[12px] border border-[#D8E0DB] bg-white p-6 sm:p-8">
          <div className="flex items-start gap-3">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[8px] bg-[#E4F2EA] text-[#1F6245]">
              <CheckCircle2 className="h-5 w-5" aria-hidden="true" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-[#1F2925]">
                Parcel booked
              </h1>
              <p className="mt-1 text-sm text-[#58645E]">
                Your waybill has been generated and queued for dispatch.
              </p>
            </div>
          </div>

          <div
            role="status"
            aria-live="polite"
            className="mt-6 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] p-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-xs font-medium text-[#58645E]">Tracking ID</p>
                <p className="mt-0.5 font-mono text-lg font-semibold text-[#1F2925] break-all">
                  {bookedParcel.trackingId}
                </p>
              </div>
              <Button
                variant="secondary"
                size="sm"
                onClick={handleCopyTracking}
                aria-label="Copy tracking ID"
              >
                {copiedTracking ? (
                  <>
                    <Check className="h-4 w-4 text-[#1F6245]" aria-hidden="true" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-4 w-4 text-[#58645E]" aria-hidden="true" />
                    <span>Copy ID</span>
                  </>
                )}
              </Button>
            </div>

            <dl className="mt-4 grid grid-cols-2 gap-4 border-t border-[#D8E0DB] pt-4 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-[#69756F]">Origin</dt>
                <dd className="font-medium text-[#1F2925]">
                  {bookedParcel.originHubId?.city || bookedParcel.originHubId?.name || 'Origin hub'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#69756F]">Destination</dt>
                <dd className="font-medium text-[#1F2925]">{bookedParcel.destinationCity}</dd>
              </div>
              <div>
                <dt className="text-xs text-[#69756F]">Service</dt>
                <dd className="font-medium capitalize text-[#1F2925]">
                  {bookedParcel.serviceType}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-[#69756F]">Charge</dt>
                <dd className="sp-tabular font-mono font-semibold text-[#1F2925]">
                  {formatRupees(bookedParcel.charge)}
                </dd>
              </div>
            </dl>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Button asChild>
              <Link to="/my-parcels" className="no-underline">
                View My Parcels
              </Link>
            </Button>
            <Button variant="secondary" onClick={handleResetForNewBooking}>
              <PackagePlus className="h-4 w-4" aria-hidden="true" />
              <span>Book another parcel</span>
            </Button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <header className="mb-6 max-w-[68ch]">
        <h1 className="text-2xl font-bold tracking-tight text-[#1F2925] sm:text-3xl">
          Book a parcel
        </h1>
        <p className="mt-1.5 text-sm leading-relaxed text-[#58645E]">
          Select an operational origin hub, destination city, parcel weight, and dispatch speed.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Main booking form */}
        <section className="sp-surface-card rounded-[12px] border border-[#D8E0DB] bg-white p-5 sm:p-6 lg:col-span-7">
          {submitError && (
            <div
              role="alert"
              className="sp-banner-enter mb-5 flex items-start gap-2.5 rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] p-3 text-sm text-[#A0322A]"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{submitError}</span>
            </div>
          )}

          {hubsError && (
            <div
              role="alert"
              className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] p-3 text-sm text-[#A0322A]"
            >
              <span>{hubsError}</span>
              <Button variant="secondary" size="sm" onClick={loadHubs}>
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Retry hubs</span>
              </Button>
            </div>
          )}

          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            {/* Origin Hub */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="origin-hub-trigger"
                  className="block text-sm font-medium text-[#1F2925]"
                >
                  Origin hub
                </label>
                {!hubsLoading && hubs.length > 0 && (
                  <span className="rounded-[4px] bg-[#E7ECE9] px-2 py-0.5 font-mono text-[11px] text-[#58645E]">
                    {operationalCount} of {hubs.length} operational
                  </span>
                )}
              </div>
              <p id="origin-hub-hint" className="mt-0.5 text-xs text-[#69756F]">
                Only operational hubs can accept new bookings.
              </p>

              <div className="mt-1.5">
                {hubsLoading ? (
                  <div
                    role="status"
                    aria-live="polite"
                    className="flex min-h-[44px] items-center gap-2 rounded-[8px] border border-[#849089] bg-[#F2F5F3] px-3 text-sm text-[#58645E]"
                  >
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Loading operational hubs…</span>
                  </div>
                ) : (
                  <Select
                    value={originHubId}
                    onValueChange={(value) => {
                      setOriginHubId(value);
                      setTouched((prev) => ({ ...prev, originHubId: true }));
                      setFieldErrors((prev) => ({ ...prev, originHubId: undefined }));
                    }}
                  >
                    <SelectTrigger
                      ref={originTriggerRef}
                      id="origin-hub-trigger"
                      aria-invalid={Boolean(fieldErrors.originHubId)}
                      aria-describedby={
                        fieldErrors.originHubId
                          ? 'origin-hub-hint origin-hub-error'
                          : 'origin-hub-hint'
                      }
                      className={cn(
                        fieldErrors.originHubId && 'border-[#A0322A]'
                      )}
                    >
                      <SelectValue placeholder="Select an operational origin hub" />
                    </SelectTrigger>
                    <SelectContent>
                      {hubs.map((hub) => (
                        <SelectItem
                          key={hub._id}
                          value={hub._id}
                          disabled={!hub.isOperational}
                        >
                          {hub.city} — {hub.name} ({hub.pincode})
                          {!hub.isOperational ? ' — Unavailable (Non-operational)' : ''}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}
              </div>

              {touched.originHubId && fieldErrors.originHubId && (
                <p id="origin-hub-error" className="mt-1 text-xs font-medium text-[#A0322A]">
                  {fieldErrors.originHubId}
                </p>
              )}
            </div>

            {/* Destination City */}
            <div>
              <label
                htmlFor="destination-city"
                className="block text-sm font-medium text-[#1F2925]"
              >
                Destination city
              </label>
              <p id="destination-city-hint" className="mt-0.5 text-xs text-[#69756F]">
                City where the parcel will be delivered.
              </p>
              <input
                ref={destinationRef}
                id="destination-city"
                name="destinationCity"
                type="text"
                required
                value={destinationCity}
                onChange={(e) => {
                  setDestinationCity(e.target.value);
                  if (fieldErrors.destinationCity) {
                    setFieldErrors((prev) => ({ ...prev, destinationCity: undefined }));
                  }
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, destinationCity: true }))}
                aria-invalid={Boolean(fieldErrors.destinationCity)}
                aria-describedby={
                  fieldErrors.destinationCity
                    ? 'destination-city-hint destination-city-error'
                    : 'destination-city-hint'
                }
                placeholder="e.g. Mumbai"
                className="mt-1.5 min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white px-3 py-2 text-sm text-[#1F2925] placeholder:text-[#69756F]"
              />
              {touched.destinationCity && fieldErrors.destinationCity && (
                <p
                  id="destination-city-error"
                  className="mt-1 text-xs font-medium text-[#A0322A]"
                >
                  {fieldErrors.destinationCity}
                </p>
              )}
            </div>

            {/* Weight (kg) */}
            <div>
              <label htmlFor="weight-kg" className="block text-sm font-medium text-[#1F2925]">
                Weight (kg)
              </label>
              <p id="weight-kg-hint" className="mt-0.5 text-xs text-[#69756F]">
                Allowed range: 0.1 kg to 30 kg.
              </p>

              <div className="mt-2 flex flex-wrap gap-2" role="group" aria-label="Quick weight presets">
                {WEIGHT_PRESETS.map((preset) => {
                  const isSelected = Number(weightKg) === preset;
                  return (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => {
                        setWeightKg(String(preset));
                        setFieldErrors((prev) => ({ ...prev, weightKg: undefined }));
                      }}
                      aria-pressed={isSelected}
                      className={cn(
                        'sp-btn min-h-[44px] rounded-[8px] border px-3 font-mono text-xs font-medium cursor-pointer',
                        isSelected
                          ? 'border-[#B44725] bg-[#F7E5DF] text-[#923A1E]'
                          : 'border-[#849089] bg-white text-[#1F2925] hover:bg-[#E7ECE9]'
                      )}
                    >
                      {preset} kg
                    </button>
                  );
                })}
              </div>

              <input
                ref={weightRef}
                id="weight-kg"
                name="weightKg"
                type="number"
                inputMode="decimal"
                step="0.1"
                min="0.1"
                max="30"
                required
                value={weightKg}
                onChange={(e) => {
                  setWeightKg(e.target.value);
                  if (fieldErrors.weightKg) {
                    setFieldErrors((prev) => ({ ...prev, weightKg: undefined }));
                  }
                }}
                onBlur={() => setTouched((prev) => ({ ...prev, weightKg: true }))}
                aria-invalid={Boolean(fieldErrors.weightKg)}
                aria-describedby={
                  fieldErrors.weightKg ? 'weight-kg-hint weight-kg-error' : 'weight-kg-hint'
                }
                className="mt-2 min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white px-3 py-2 font-mono text-sm text-[#1F2925] sp-tabular"
              />
              <div className="mt-2.5">
                <label htmlFor="weight-slider" className="sr-only">
                  Adjust parcel weight slider
                </label>
                <input
                  id="weight-slider"
                  type="range"
                  min="0.1"
                  max="30"
                  step="0.1"
                  value={isWeightValid ? numericWeight : 2}
                  onChange={(e) => {
                    setWeightKg(e.target.value);
                    if (fieldErrors.weightKg) {
                      setFieldErrors((prev) => ({ ...prev, weightKg: undefined }));
                    }
                  }}
                  className="h-2 w-full cursor-pointer accent-[#B44725]"
                />
                <div className="mt-1 flex justify-between font-mono text-[11px] text-[#69756F]">
                  <span>0.1 kg</span>
                  <span>15 kg</span>
                  <span>30 kg</span>
                </div>
              </div>
              {touched.weightKg && fieldErrors.weightKg && (
                <p id="weight-kg-error" className="mt-1 text-xs font-medium text-[#A0322A]">
                  {fieldErrors.weightKg}
                </p>
              )}
            </div>

            {/* Service Type radio cards */}
            <fieldset>
              <legend className="block text-sm font-medium text-[#1F2925]">Service type</legend>
              <p className="mt-0.5 text-xs text-[#69756F]">
                Express applies a 1.5× priority handling multiplier.
              </p>
              <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-2">
                <label
                  className={cn(
                    'flex min-h-[72px] cursor-pointer flex-col justify-between rounded-[8px] border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#B44725] has-[:focus-visible]:outline-offset-2',
                    serviceType === 'standard'
                      ? 'border-[#B44725] bg-[#F7E5DF]/40'
                      : 'border-[#849089] bg-white hover:bg-[#F2F5F3]'
                  )}
                >
                  <input
                    type="radio"
                    name="serviceType"
                    value="standard"
                    checked={serviceType === 'standard'}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1F2925]">Standard</span>
                    <span className="font-mono text-xs text-[#58645E]">1.0×</span>
                  </div>
                  <span className="mt-1 text-xs text-[#58645E]">
                    Regular regional hub dispatch
                  </span>
                </label>

                <label
                  className={cn(
                    'flex min-h-[72px] cursor-pointer flex-col justify-between rounded-[8px] border p-3.5 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-[#B44725] has-[:focus-visible]:outline-offset-2',
                    serviceType === 'express'
                      ? 'border-[#B44725] bg-[#F7E5DF]/40'
                      : 'border-[#849089] bg-white hover:bg-[#F2F5F3]'
                  )}
                >
                  <input
                    type="radio"
                    name="serviceType"
                    value="express"
                    checked={serviceType === 'express'}
                    onChange={(e) => setServiceType(e.target.value)}
                    className="sr-only"
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-[#1F2925]">Express</span>
                    <span className="rounded-[4px] border border-[#E5BFB3] bg-[#F7E5DF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#923A1E]">
                      1.5× PRIORITY
                    </span>
                  </div>
                  <span className="mt-1 text-xs text-[#58645E]">
                    Priority line-haul routing
                  </span>
                </label>
              </div>
            </fieldset>

            <div className="pt-2">
              <Button type="submit" disabled={submitting || hubsLoading} className="w-full sm:w-auto">
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                    <span>Booking parcel…</span>
                  </>
                ) : (
                  <span>Book parcel</span>
                )}
              </Button>
            </div>
          </form>
        </section>

        {/* Sticky itemized estimate receipt panel */}
        <aside
          aria-label="Estimated charge summary"
          className="sp-surface-card rounded-[12px] border border-[#D8E0DB] bg-white p-5 sm:p-6 lg:sticky lg:top-20 lg:col-span-5"
        >
          <p className="font-mono text-xs uppercase tracking-wider text-[#58645E]">
            Rate Breakdown
          </p>
          <h2 className="mt-1 text-lg font-semibold text-[#1F2925]">
            Itemized dispatch estimate
          </h2>

          {/* Live Route Preview */}
          <div className="mt-3 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-2.5 text-xs">
            <p className="font-mono text-[11px] uppercase tracking-wider text-[#69756F]">
              Route Preview
            </p>
            <p className="mt-1 font-medium text-[#1F2925]">
              {selectedOriginHub ? selectedOriginHub.city : 'Select origin'} →{' '}
              {destinationCity.trim() || 'Destination city'}
            </p>
          </div>

          <dl className="mt-4 space-y-3 border-t border-[#D8E0DB] pt-4 text-sm">
            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#58645E]">Base handling fee</dt>
              <dd className="sp-tabular font-mono text-[#1F2925]">₹50</dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#58645E]">
                Weight ({isWeightValid ? `${numericWeight} kg` : '—'} × ₹20)
              </dt>
              <dd className="sp-tabular font-mono text-[#1F2925]">
                {weightSubtotal !== null ? formatRupees(weightSubtotal) : '₹—'}
              </dd>
            </div>

            <div className="flex items-center justify-between gap-2">
              <dt className="text-[#58645E]">Service multiplier</dt>
              <dd className="sp-tabular font-mono text-[#1F2925]">
                {serviceType === 'express' ? '× 1.5 (Express)' : '× 1.0 (Standard)'}
              </dd>
            </div>

            <div className="flex items-baseline justify-between gap-2 border-t border-[#D8E0DB] pt-4">
              <dt className="text-base font-semibold text-[#1F2925]">Estimated charge</dt>
              <dd
                key={`${estimatedCharge}-${serviceType}`}
                className="sp-estimate-tick sp-tabular font-mono text-2xl font-bold text-[#1F2925]"
              >
                {estimatedCharge !== null ? formatRupees(estimatedCharge) : '₹—'}
              </dd>
            </div>
          </dl>

          <p className="mt-4 text-xs leading-relaxed text-[#69756F]">
            Formula: <code className="font-mono text-[#1F2925]">round((50 + 20 × kg) × rate)</code>.
            Final charge is verified authoritatively by the server on booking.
          </p>

          <div className="sr-only" aria-live="polite" aria-atomic="true">
            {estimatedCharge !== null
              ? `Estimated charge: ${estimatedCharge} rupees for ${numericWeight} kg ${serviceType} service.`
              : 'Enter a valid weight between 0.1 and 30 kg to calculate the estimate.'}
          </div>
        </aside>
      </div>
    </div>
  );
}
