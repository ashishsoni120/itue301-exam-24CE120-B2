import { useId, useState } from 'react';
import { ArrowRight, Check, ChevronDown, Copy, X } from 'lucide-react';
import {
  STATUS_FLOW,
  STATUS_META,
  canCancelParcel,
  formatRupees,
  formatShortDate,
} from '@/lib/parcelConstants';
import { cn } from '@/lib/utils';

const STEP_LABELS = {
  booked: 'Booked',
  'in-transit': 'In transit',
  'out-for-delivery': 'Out for delivery',
  delivered: 'Delivered',
};

export function ParcelCard({
  trackingId,
  destinationCity,
  weightKg,
  serviceType,
  status,
  charge,
  onCancel,
  originHub,
  createdAt,
  updatedAt,
  isCancelling = false,
  className,
}) {
  const [detailsOpen, setDetailsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const detailsId = useId();

  const statusMeta = STATUS_META[status] || {
    label: status || 'Unknown',
    bg: '#E7ECE9',
    text: '#58645E',
    border: '#D8E0DB',
  };

  const isExpress = serviceType === 'express';
  const isCancellable = canCancelParcel(status);
  const isCancelled = status === 'cancelled';
  const activeStepIndex = STATUS_FLOW.indexOf(status);
  const bookedDate = formatShortDate(createdAt);
  const updatedDate = formatShortDate(updatedAt);

  const originLabel = originHub
    ? originHub.city
      ? `${originHub.city}${originHub.name ? ` (${originHub.name})` : ''}`
      : originHub.name
    : null;

  const weightCost = Math.round(20 * Number(weightKg || 0));

  async function handleCopyId() {
    if (!trackingId) return;
    try {
      await navigator.clipboard.writeText(trackingId);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <article
      className={cn(
        'sp-card-row border-b border-[#D8E0DB] bg-white px-4 py-5 hover:bg-[#FAFBF9] sm:px-6',
        className
      )}
    >
      <div className="flex flex-col gap-5 lg:flex-row lg:items-start lg:justify-between">
        {/* Left column: Waybill identity, route, and facts */}
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-mono text-sm font-semibold tracking-tight text-[#1F2925] break-all">
              {trackingId}
            </span>

            <button
              type="button"
              onClick={handleCopyId}
              aria-label={`Copy tracking ID ${trackingId}`}
              className="sp-btn inline-flex min-h-[28px] items-center gap-1 rounded-[6px] border border-[#D8E0DB] bg-[#F2F5F3] px-2 py-0.5 text-[11px] font-medium text-[#58645E] cursor-pointer hover:border-[#849089] hover:text-[#1F2925]"
            >
              {copied ? (
                <>
                  <Check className="h-3 w-3 text-[#1F6245]" aria-hidden="true" />
                  <span className="text-[#1F6245]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3 w-3" aria-hidden="true" />
                  <span>Copy</span>
                </>
              )}
            </button>

            <span
              style={{
                backgroundColor: statusMeta.bg,
                color: statusMeta.text,
                borderColor: statusMeta.border,
              }}
              className="inline-flex items-center rounded-[4px] border px-2 py-0.5 text-xs font-medium"
            >
              {statusMeta.label}
            </span>

            {isExpress && (
              <span className="inline-flex items-center rounded-[4px] border border-[#E5BFB3] bg-[#F7E5DF] px-2 py-0.5 font-mono text-[11px] font-semibold tracking-wide text-[#923A1E]">
                EXPRESS
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-base font-semibold text-[#1F2925]">
            {originLabel ? (
              <>
                <span className="font-medium text-[#58645E]">{originLabel}</span>
                <ArrowRight className="h-4 w-4 shrink-0 text-[#849089]" aria-hidden="true" />
              </>
            ) : (
              <span className="text-sm font-medium text-[#58645E]">To</span>
            )}
            <span>{destinationCity}</span>
          </div>

          <dl className="grid grid-cols-2 gap-x-6 gap-y-2 border-t border-[#E7ECE9] pt-3 text-sm sm:flex sm:flex-wrap sm:items-center">
            <div>
              <dt className="text-xs text-[#69756F]">Weight</dt>
              <dd className="sp-tabular font-mono font-medium text-[#1F2925]">
                {weightKg} kg
              </dd>
            </div>

            <div>
              <dt className="text-xs text-[#69756F]">Service</dt>
              <dd className="font-medium capitalize text-[#1F2925]">{serviceType}</dd>
            </div>

            <div>
              <dt className="text-xs text-[#69756F]">Charge</dt>
              <dd className="sp-tabular font-mono font-semibold text-[#1F2925]">
                {formatRupees(charge)}
              </dd>
            </div>

            {bookedDate && (
              <div>
                <dt className="text-xs text-[#69756F]">Booked</dt>
                <dd className="sp-tabular pt-0.5 font-mono text-xs text-[#58645E]">
                  {bookedDate}
                </dd>
              </div>
            )}
          </dl>

          {/* Expandable Waybill Details toggle */}
          <div>
            <button
              type="button"
              aria-expanded={detailsOpen}
              aria-controls={detailsId}
              onClick={() => setDetailsOpen((prev) => !prev)}
              className="sp-btn inline-flex min-h-[32px] items-center gap-1.5 rounded-[6px] px-1.5 py-1 text-xs font-medium text-[#58645E] cursor-pointer hover:bg-[#E7ECE9] hover:text-[#1F2925]"
            >
              <span>{detailsOpen ? 'Hide waybill breakdown' : 'Waybill breakdown'}</span>
              <ChevronDown
                className={cn(
                  'h-3.5 w-3.5 transition-transform duration-200',
                  detailsOpen && 'rotate-180'
                )}
                aria-hidden="true"
              />
            </button>

            <div
              id={detailsId}
              data-open={detailsOpen}
              hidden={!detailsOpen}
              className="sp-details-drawer"
            >
              <div className="mt-2 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] p-3 text-xs text-[#58645E]">
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  <div>
                    <span className="block text-[11px] text-[#69756F]">Origin hub</span>
                    <span className="font-medium text-[#1F2925]">
                      {originLabel || 'Standard dispatch hub'}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#69756F]">Rate formula</span>
                    <span className="font-mono text-[#1F2925]">
                      (₹50 + ₹{weightCost}) × {isExpress ? '1.5' : '1.0'} = {formatRupees(charge)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[11px] text-[#69756F]">Cancellation window</span>
                    <span className="font-medium text-[#1F2925]">
                      {isCancellable
                        ? 'Eligible while booked'
                        : status === 'cancelled'
                          ? 'Cancelled'
                          : 'Closed (already dispatched)'}
                    </span>
                  </div>
                </div>
                {updatedDate && (
                  <p className="mt-2 border-t border-[#D8E0DB] pt-2 font-mono text-[11px] text-[#69756F]">
                    Last updated: {updatedDate}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Middle/Right: Waybill route spine + conditional Cancel */}
        <div className="flex flex-col justify-between gap-4 lg:min-w-[360px] lg:items-end">
          {isCancelled ? (
            <div
              className="flex items-center gap-2.5 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-2 text-xs text-[#58645E]"
              aria-label="Delivery milestone: Cancelled"
            >
              <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border border-[#849089] bg-[#E7ECE9] text-[#58645E]">
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </span>
              <span>Cancelled at booking stage</span>
            </div>
          ) : (
            <ol
              aria-label={`Delivery progress for ${trackingId}`}
              className="flex flex-col gap-2 sm:grid sm:min-w-[360px] sm:grid-cols-4 sm:items-start sm:gap-0"
            >
              {STATUS_FLOW.map((step, index) => {
                const isCompleted =
                  activeStepIndex > index ||
                  (status === 'delivered' && index === STATUS_FLOW.length - 1);
                const isCurrent = activeStepIndex === index && status !== 'delivered';
                const isFinalDelivered =
                  status === 'delivered' && index === STATUS_FLOW.length - 1;

                return (
                  <li
                    key={step}
                    aria-current={activeStepIndex === index ? 'step' : undefined}
                    className="relative flex items-center gap-2.5 sm:flex-col sm:items-center sm:gap-1.5 sm:px-2"
                  >
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'sp-spine-line hidden sm:block absolute top-[9px] right-1/2 h-[2px] w-full -translate-y-1/2',
                          activeStepIndex >= index ? 'bg-[#1F2925]' : 'bg-[#D8E0DB]'
                        )}
                      />
                    )}

                    <span className="relative z-10 flex h-5 w-5 shrink-0 items-center justify-center">
                      {isCurrent && (
                        <span
                          aria-hidden="true"
                          className="sp-beacon-ring absolute inset-0 rounded-[4px] border border-[#B44725]"
                        />
                      )}
                      <span
                        className={cn(
                          'sp-spine-node relative flex h-5 w-5 items-center justify-center rounded-[4px] border',
                          isFinalDelivered
                            ? 'border-[#1F6245] bg-[#1F6245] text-white'
                            : isCompleted
                              ? 'border-[#1F2925] bg-[#1F2925] text-white'
                              : isCurrent
                                ? 'border-2 border-[#B44725] bg-[#F7E5DF] text-[#923A1E]'
                                : 'border-[#849089] bg-white text-transparent'
                        )}
                      >
                        {isCompleted || isFinalDelivered ? (
                          <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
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
                        'text-xs whitespace-nowrap',
                        isFinalDelivered
                          ? 'font-semibold text-[#1F6245]'
                          : isCurrent
                            ? 'font-semibold text-[#923A1E]'
                            : isCompleted
                              ? 'font-medium text-[#1F2925]'
                              : 'text-[#69756F]'
                      )}
                    >
                      {STEP_LABELS[step]}
                    </span>
                  </li>
                );
              })}
            </ol>
          )}

          {isCancellable && typeof onCancel === 'function' && (
            <div className="flex items-center justify-start lg:justify-end">
              <button
                type="button"
                disabled={isCancelling}
                onClick={() => onCancel(trackingId)}
                aria-label={`Cancel parcel ${trackingId}`}
                className="sp-btn inline-flex min-h-[44px] items-center justify-center rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] px-4 py-2 text-sm font-medium text-[#A0322A] cursor-pointer hover:bg-[#F7D7D2] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isCancelling ? 'Cancelling…' : 'Cancel'}
              </button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
