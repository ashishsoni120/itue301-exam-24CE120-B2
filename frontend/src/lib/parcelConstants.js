export const STATUS_FLOW = ['booked', 'in-transit', 'out-for-delivery', 'delivered'];

export const CANCELLABLE_STATUSES = ['booked'];

export function canCancelParcel(status) {
  return CANCELLABLE_STATUSES.includes(status);
}

export const STATUS_FILTER_OPTIONS = [
  'all',
  'booked',
  'in-transit',
  'out-for-delivery',
  'delivered',
  'cancelled',
];

export const STATUS_META = {
  booked: {
    label: 'Booked',
    shortLabel: 'Booked',
    bg: '#E7F0F5',
    text: '#31586E',
    border: '#C7DCE8',
  },
  'in-transit': {
    label: 'In transit',
    shortLabel: 'In transit',
    bg: '#FFF1D6',
    text: '#765000',
    border: '#EBD197',
  },
  'out-for-delivery': {
    label: 'Out for delivery',
    shortLabel: 'Out for delivery',
    bg: '#F7E5DF',
    text: '#923A1E',
    border: '#E5BFB3',
  },
  delivered: {
    label: 'Delivered',
    shortLabel: 'Delivered',
    bg: '#E4F2EA',
    text: '#1F6245',
    border: '#BADAC7',
  },
  cancelled: {
    label: 'Cancelled',
    shortLabel: 'Cancelled',
    bg: '#E7ECE9',
    text: '#58645E',
    border: '#D8E0DB',
  },
};

export function getNextStatus(currentStatus) {
  const index = STATUS_FLOW.indexOf(currentStatus);
  if (index === -1 || index >= STATUS_FLOW.length - 1) {
    return null;
  }
  return STATUS_FLOW[index + 1];
}

export function calculateParcelCharge(weightKg, serviceType) {
  const numericWeight = Number(weightKg);
  if (!Number.isFinite(numericWeight) || numericWeight < 0.1 || numericWeight > 30) {
    return null;
  }
  const base = 50 + 20 * numericWeight;
  const multiplier = serviceType === 'express' ? 1.5 : 1;
  return Math.round(base * multiplier);
}

export function formatRupees(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '₹—';
  }
  return `₹${Number(value).toLocaleString('en-IN')}`;
}

export function formatShortDate(isoString) {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return date.toLocaleDateString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}
