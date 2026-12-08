import { Check, ArrowRight, X } from 'lucide-react';
import {
  STATUS_FLOW,
  STATUS_META,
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
  isCancelling = false,
  className,
}) {
  const statusMeta = STATUS_META[status] || {
    label: status || 'Unknown',
    bg: '#E7ECE9',
    text: '#58645E',
    border: '#D8E0DB',
  };

  const isExpress = serviceType === 'express';
  const isBooked = status === 'booked';
  const isCancelled = status === 'cancelled';
  const activeStepIndex = STATUS_FLOW.indexOf(status);
  const bookedDate = formatShortDate(createdAt);

  const originLabel = originHub
    ? originHub.city
      ? `${originHub.city}${originHub.name ? ` (${originHub.name})` : ''}`
      : originHub.name
    : null;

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
                <span className="text-[#58645E] font-medium">{originLabel}</span>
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
                <dd className="sp-tabular font-mono text-xs text-[#58645E] pt-0.5">
                  {bookedDate}
                </dd>
              </div>
            )}
          </dl>
        </div>

        {/* Middle/Right: Waybill route spine + conditional Cancel */}
        <div className="flex flex-col justify-between gap-4 lg:min-w-[330px] lg:items-end">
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
              className="flex flex-col gap-2 sm:grid sm:grid-cols-4 sm:items-start sm:gap-0 sm:min-w-[360px]"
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
                    aria-current={
                      activeStepIndex === index ? 'step' : undefined
                    }
                    className="relative flex items-center gap-2.5 sm:flex-col sm:items-center sm:gap-1.5 sm:px-2"
                  >
                    {/* Connector line on desktop between square hub markers */}
                    {index > 0 && (
                      <span
                        aria-hidden="true"
                        className={cn(
                          'sp-spine-line hidden sm:block absolute top-[9px] right-1/2 h-[2px] w-full -translate-y-1/2',
                          activeStepIndex >= index ? 'bg-[#1F2925]' : 'bg-[#D8E0DB]'
                        )}
                      />
                    )}

                    {/* Square waybill hub marker */}
                    <span
                      className={cn(
                        'sp-spine-node relative z-10 flex h-5 w-5 shrink-0 items-center justify-center rounded-[4px] border',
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
                        <span className="h-2 w-2 rounded-[2px] bg-[#B44725]" aria-hidden="true" />
                      ) : null}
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

          {isBooked && typeof onCancel === 'function' && (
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
