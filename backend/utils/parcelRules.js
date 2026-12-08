const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];
const ALL_STATUSES = [...STATUS_FLOW, 'cancelled'];
const CANCELLABLE_STATUSES = ['booked'];
const SERVICE_TYPES = ['standard', 'express'];

/**
 * Compute authoritative SwiftParcel shipping charge in INR.
 * Formula: round((50 + 20 * weightKg) * (express ? 1.5 : 1))
 */
function calculateCharge(weightKg, serviceType = 'standard') {
  const base = 50 + 20 * Number(weightKg);
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  return Math.round(base * multiplier);
}

/**
 * Generate a unique tracking ID prefixed with SP.
 */
function generateTrackingId() {
  const ts = Date.now().toString().slice(-6);
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `SP${ts}${rand}`;
}

/**
 * Validate forward-only status transition in STATUS_FLOW.
 */
function isValidNextStatus(currentStatus, nextStatus) {
  const currentIdx = STATUS_FLOW.indexOf(currentStatus);
  const nextIdx = STATUS_FLOW.indexOf(nextStatus);
  if (currentIdx === -1 || nextIdx === -1) return false;
  return nextIdx === currentIdx + 1;
}

/**
 * Parcels can be cancelled before reaching out-for-delivery.
 */
function canCancelStatus(status) {
  return CANCELLABLE_STATUSES.includes(status);
}

module.exports = {
  STATUS_FLOW,
  ALL_STATUSES,
  CANCELLABLE_STATUSES,
  SERVICE_TYPES,
  calculateCharge,
  generateTrackingId,
  isValidNextStatus,
  canCancelStatus,
};
