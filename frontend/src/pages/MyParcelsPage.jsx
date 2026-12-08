import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AlertCircle, Package, Plus, RefreshCw, Search } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { cancelParcelRequest, fetchMyParcelsRequest } from '@/services/api';
import { STATUS_FILTER_OPTIONS, STATUS_META } from '@/lib/parcelConstants';
import { ParcelCard } from '@/components/ParcelCard';
import { Button } from '@/components/ui/Button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/Select';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/AlertDialog';
import { cn } from '@/lib/utils';

export function MyParcelsPage() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('newest');

  const [pendingCancelParcel, setPendingCancelParcel] = useState(null);
  const [cancellingId, setCancellingId] = useState(null);
  const [actionMessage, setActionMessage] = useState(null);
  const [staggerInitial, setStaggerInitial] = useState(true);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadParcels = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await fetchMyParcelsRequest({
        token,
        onUnauthorized: handleUnauthorized,
      });
      setParcels(data);
    } catch (err) {
      if (err.status !== 401) {
        setError('Unable to load your parcels. Please try again.');
      }
    } finally {
      setLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    loadParcels();
  }, [loadParcels]);

  useEffect(() => {
    if (!loading && parcels.length > 0 && staggerInitial) {
      const timer = window.setTimeout(() => setStaggerInitial(false), 450);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [loading, parcels.length, staggerInitial]);

  function handleRequestCancel(trackingId) {
    const target = parcels.find((p) => p.trackingId === trackingId);
    if (!target) return;
    setActionMessage(null);
    setPendingCancelParcel(target);
  }

  async function handleConfirmCancel() {
    if (!pendingCancelParcel) return;
    const targetParcel = pendingCancelParcel;
    setCancellingId(targetParcel._id);
    setActionMessage(null);

    try {
      const res = await cancelParcelRequest({
        parcelId: targetParcel._id,
        token,
        onUnauthorized: handleUnauthorized,
      });
      const updated = res.parcel;
      setParcels((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setActionMessage({
        type: 'success',
        text: `Parcel ${updated.trackingId} cancelled.`,
      });
    } catch (err) {
      if (err.status !== 401) {
        setActionMessage({
          type: 'error',
          text: err.message || 'Unable to cancel this parcel right now.',
        });
      }
    } finally {
      setCancellingId(null);
      setPendingCancelParcel(null);
    }
  }

  // Derived counts, filter, and sort during render — zero extra API calls
  const statusCounts = parcels.reduce(
    (acc, parcel) => {
      acc.all += 1;
      if (parcel.status) {
        acc[parcel.status] = (acc[parcel.status] || 0) + 1;
      }
      return acc;
    },
    {
      all: 0,
      booked: 0,
      'in-transit': 0,
      'out-for-delivery': 0,
      delivered: 0,
      cancelled: 0,
    }
  );

  const normalizedQuery = searchQuery.trim().toLowerCase();
  const filteredParcels = parcels
    .filter((parcel) => {
      const matchesStatus = statusFilter === 'all' || parcel.status === statusFilter;
      if (!matchesStatus) return false;
      if (!normalizedQuery) return true;
      const trackingMatch = parcel.trackingId?.toLowerCase().includes(normalizedQuery);
      const cityMatch = parcel.destinationCity?.toLowerCase().includes(normalizedQuery);
      return Boolean(trackingMatch || cityMatch);
    })
    .slice()
    .sort((a, b) => {
      if (sortBy === 'charge-desc') return (b.charge || 0) - (a.charge || 0);
      if (sortBy === 'weight-desc') return (b.weightKg || 0) - (a.weightKg || 0);
      return new Date(b.createdAt || 0).getTime() - new Date(a.createdAt || 0).getTime();
    });

  const summaryButtons = [
    { key: 'all', label: 'Total shipments', count: statusCounts.all },
    { key: 'booked', label: 'Booked', count: statusCounts.booked },
    { key: 'in-transit', label: 'In transit', count: statusCounts['in-transit'] },
    { key: 'delivered', label: 'Delivered', count: statusCounts.delivered },
  ];

  return (
    <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-[#1F2925] sm:text-3xl">
            My Parcels
          </h1>
          <p className="mt-1 text-sm text-[#58645E]">
            Track current delivery milestones or cancel a parcel while it is still booked.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={loadParcels} disabled={loading}>
            <RefreshCw
              className={cn('h-4 w-4', loading && 'animate-spin')}
              aria-hidden="true"
            />
            <span>Refresh</span>
          </Button>
          <Button asChild>
            <Link to="/book" className="no-underline">
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Book Parcel</span>
            </Link>
          </Button>
        </div>
      </div>

      {/* Interactive Summary KPI Strip */}
      {!loading && !error && parcels.length > 0 && (
        <div
          aria-label="Parcel status summary"
          className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4"
        >
          {summaryButtons.map((item) => {
            const active = statusFilter === item.key;
            return (
              <button
                key={item.key}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStaggerInitial(false);
                  setStatusFilter(item.key);
                }}
                className={cn(
                  'sp-btn sp-kpi-card flex flex-col items-start rounded-[10px] border px-4 py-3 text-left cursor-pointer',
                  active
                    ? 'border-[#B44725] bg-[#F7E5DF]/40'
                    : 'border-[#D8E0DB] bg-white hover:border-[#849089]'
                )}
              >
                <span className="text-xs font-medium text-[#58645E]">{item.label}</span>
                <span className="sp-tabular mt-1 font-mono text-2xl font-bold text-[#1F2925]">
                  {item.count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {actionMessage && (
        <div
          role={actionMessage.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={
            actionMessage.type === 'error'
              ? 'sp-banner-enter mt-5 flex items-start gap-2.5 rounded-[8px] border border-[#D9A7A2] bg-[#FCE9E6] p-3 text-sm text-[#A0322A]'
              : 'sp-banner-enter mt-5 rounded-[8px] border border-[#BADAC7] bg-[#E4F2EA] p-3 text-sm text-[#1F6245]'
          }
        >
          {actionMessage.type === 'error' && (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{actionMessage.text}</span>
        </div>
      )}

      {/* Search, Status Filter & Sort Landmark */}
      <search
        aria-label="Filter your parcels"
        className="sp-surface-card mt-5 rounded-[12px] border border-[#D8E0DB] bg-white p-4 sm:p-5"
      >
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-12 sm:items-end">
          <div className="sm:col-span-5">
            <label
              htmlFor="parcel-search"
              className="block text-xs font-medium text-[#58645E]"
            >
              Search by tracking ID or destination city
            </label>
            <div className="relative mt-1.5">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#69756F]"
                aria-hidden="true"
              />
              <input
                id="parcel-search"
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setStaggerInitial(false);
                  setSearchQuery(e.target.value);
                }}
                placeholder="e.g. SP2608 or Mumbai"
                className="min-h-[44px] w-full rounded-[8px] border border-[#849089] bg-white py-2 pl-9 pr-3 text-sm text-[#1F2925] placeholder:text-[#69756F]"
              />
            </div>
          </div>

          <div className="sm:col-span-4">
            <label
              htmlFor="status-filter-trigger"
              className="block text-xs font-medium text-[#58645E]"
            >
              Filter by status
            </label>
            <div className="mt-1.5">
              <Select
                value={statusFilter}
                onValueChange={(value) => {
                  setStaggerInitial(false);
                  setStatusFilter(value);
                }}
              >
                <SelectTrigger id="status-filter-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_FILTER_OPTIONS.map((option) => {
                    const label =
                      option === 'all'
                        ? 'All statuses'
                        : STATUS_META[option]?.label || option;
                    return (
                      <SelectItem key={option} value={option}>
                        {label} ({statusCounts[option] || 0})
                      </SelectItem>
                    );
                  })}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="sm:col-span-3">
            <label
              htmlFor="parcel-sort-trigger"
              className="block text-xs font-medium text-[#58645E]"
            >
              Sort order
            </label>
            <div className="mt-1.5">
              <Select value={sortBy} onValueChange={setSortBy}>
                <SelectTrigger id="parcel-sort-trigger">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest first</SelectItem>
                  <SelectItem value="charge-desc">Highest charge</SelectItem>
                  <SelectItem value="weight-desc">Heaviest weight</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* Quick status filter chips */}
        <div
          role="group"
          aria-label="Quick status filters"
          className="mt-3 flex flex-wrap gap-1.5 border-t border-[#E7ECE9] pt-3"
        >
          {STATUS_FILTER_OPTIONS.map((option) => {
            const label =
              option === 'all' ? 'All' : STATUS_META[option]?.label || option;
            const active = statusFilter === option;
            return (
              <button
                key={option}
                type="button"
                aria-pressed={active}
                onClick={() => {
                  setStaggerInitial(false);
                  setStatusFilter(option);
                }}
                className={cn(
                  'sp-btn inline-flex min-h-[32px] items-center gap-1.5 rounded-[6px] border px-2.5 text-xs font-medium cursor-pointer',
                  active
                    ? 'border-[#1F2925] bg-[#1F2925] text-white'
                    : 'border-[#D8E0DB] bg-[#F2F5F3] text-[#58645E] hover:border-[#849089] hover:text-[#1F2925]'
                )}
              >
                <span>{label}</span>
                <span
                  className={cn(
                    'font-mono text-[11px]',
                    active ? 'text-white/80' : 'text-[#69756F]'
                  )}
                >
                  {statusCounts[option] || 0}
                </span>
              </button>
            );
          })}
        </div>
      </search>

      {/* Content states */}
      <section aria-label="Parcel list" className="mt-5">
        {loading ? (
          <div className="sp-surface-card overflow-hidden rounded-[12px] border border-[#D8E0DB] bg-white">
            <p role="status" aria-live="polite" className="sr-only">
              Loading your parcels.
            </p>
            {[0, 1, 2].map((skeleton) => (
              <div
                key={skeleton}
                className="border-b border-[#D8E0DB] px-4 py-5 last:border-b-0 sm:px-6"
              >
                <div className="flex flex-wrap items-center gap-3">
                  <div className="sp-shimmer h-4 w-32 rounded-[4px]" />
                  <div className="sp-shimmer h-5 w-20 rounded-[4px]" />
                </div>
                <div className="sp-shimmer mt-3 h-5 w-56 rounded-[4px]" />
                <div className="mt-4 flex gap-6">
                  <div className="sp-shimmer h-4 w-16 rounded-[4px]" />
                  <div className="sp-shimmer h-4 w-20 rounded-[4px]" />
                  <div className="sp-shimmer h-4 w-16 rounded-[4px]" />
                </div>
              </div>
            ))}
          </div>
        ) : error ? (
          <div
            role="alert"
            className="rounded-[12px] border border-[#D9A7A2] bg-[#FCE9E6] p-6"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A0322A]" aria-hidden="true" />
              <div>
                <h2 className="text-base font-semibold text-[#A0322A]">{error}</h2>
                <p className="mt-1 text-sm text-[#A0322A]/90">
                  Check that the backend API is running and try again.
                </p>
                <div className="mt-4">
                  <Button variant="secondary" onClick={loadParcels}>
                    <RefreshCw className="h-4 w-4" aria-hidden="true" />
                    <span>Try again</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        ) : parcels.length === 0 ? (
          <div className="rounded-[12px] border border-[#D8E0DB] bg-white p-8 text-left">
            <span className="inline-flex h-10 w-10 items-center justify-center rounded-[8px] bg-[#E7ECE9] text-[#58645E]">
              <Package className="h-5 w-5" aria-hidden="true" />
            </span>
            <h2 className="mt-4 text-lg font-semibold text-[#1F2925]">No parcels booked yet</h2>
            <p className="mt-1 max-w-[52ch] text-sm text-[#58645E]">
              Once you book a parcel from an operational hub, its tracking ID, charge, and route
              milestones will appear here.
            </p>
            <div className="mt-5">
              <Button asChild>
                <Link to="/book" className="no-underline">
                  Book your first parcel
                </Link>
              </Button>
            </div>
          </div>
        ) : filteredParcels.length === 0 ? (
          <div className="rounded-[12px] border border-[#D8E0DB] bg-white p-6">
            <h2 className="text-base font-semibold text-[#1F2925]">
              No parcels match this filter
            </h2>
            <p className="mt-1 text-sm text-[#58645E]">
              Clear the search query or switch back to all statuses to view your {parcels.length}{' '}
              {parcels.length === 1 ? 'parcel' : 'parcels'}.
            </p>
            <div className="mt-4">
              <Button
                variant="secondary"
                onClick={() => {
                  setStatusFilter('all');
                  setSearchQuery('');
                }}
              >
                Show all parcels
              </Button>
            </div>
          </div>
        ) : (
          <div className="sp-surface-card overflow-hidden rounded-[12px] border border-[#D8E0DB] bg-white">
            <ul className={staggerInitial ? 'sp-stagger-list m-0 list-none p-0' : 'm-0 list-none p-0'}>
              {filteredParcels.map((parcel) => (
                <li key={parcel._id} className={staggerInitial ? 'sp-stagger-item' : undefined}>
                  <ParcelCard
                    trackingId={parcel.trackingId}
                    destinationCity={parcel.destinationCity}
                    weightKg={parcel.weightKg}
                    serviceType={parcel.serviceType}
                    status={parcel.status}
                    charge={parcel.charge}
                    originHub={parcel.originHubId}
                    createdAt={parcel.createdAt}
                    updatedAt={parcel.updatedAt}
                    isCancelling={cancellingId === parcel._id}
                    onCancel={handleRequestCancel}
                  />
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Accessible confirmation dialog for parcel cancellation */}
      <AlertDialog
        open={Boolean(pendingCancelParcel)}
        onOpenChange={(open) => {
          if (!open && !cancellingId) {
            setPendingCancelParcel(null);
          }
        }}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>
              Cancel parcel{' '}
              <span className="font-mono">{pendingCancelParcel?.trackingId}</span>?
            </AlertDialogTitle>
            <AlertDialogDescription>
              This marks the shipment to {pendingCancelParcel?.destinationCity} as cancelled.
              Cancelled parcels cannot be reopened or dispatched.
            </AlertDialogDescription>
          </AlertDialogHeader>

          <AlertDialogFooter>
            <AlertDialogCancel asChild>
              <Button variant="secondary" disabled={Boolean(cancellingId)}>
                Keep parcel
              </Button>
            </AlertDialogCancel>
            <AlertDialogAction asChild>
              <Button
                variant="dangerSolid"
                disabled={Boolean(cancellingId)}
                onClick={(e) => {
                  e.preventDefault();
                  handleConfirmCancel();
                }}
              >
                {cancellingId ? 'Cancelling…' : 'Confirm cancel'}
              </Button>
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}
