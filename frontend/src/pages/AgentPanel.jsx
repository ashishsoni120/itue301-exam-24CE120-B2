import { useCallback, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  AlertCircle,
  ArrowRight,
  Building2,
  Database,
  Loader2,
  RefreshCw,
} from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import {
  advanceParcelStatusRequest,
  fetchAllParcelsRequest,
  fetchHubsRequest,
  toggleHubOperationalRequest,
} from '@/services/api';
import {
  STATUS_META,
  formatRupees,
  getNextStatus,
} from '@/lib/parcelConstants';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export function AgentPanel() {
  const { token, logout } = useAuth();
  const navigate = useNavigate();

  const [parcels, setParcels] = useState([]);
  const [parcelsLoading, setParcelsLoading] = useState(true);
  const [parcelsError, setParcelsError] = useState('');
  const [updatingParcelId, setUpdatingParcelId] = useState(null);

  const [hubs, setHubs] = useState([]);
  const [hubsLoading, setHubsLoading] = useState(true);
  const [hubsError, setHubsError] = useState('');
  const [hubCacheStatus, setHubCacheStatus] = useState(null);
  const [lastHubFetchTime, setLastHubFetchTime] = useState(null);
  const [togglingHubId, setTogglingHubId] = useState(null);

  const [feedback, setFeedback] = useState(null);

  const handleUnauthorized = useCallback(() => {
    logout();
    navigate('/', { replace: true });
  }, [logout, navigate]);

  const loadParcels = useCallback(async () => {
    setParcelsLoading(true);
    setParcelsError('');
    try {
      const data = await fetchAllParcelsRequest({
        token,
        onUnauthorized: handleUnauthorized,
      });
      setParcels(data);
    } catch (err) {
      if (err.status !== 401) {
        setParcelsError(err.message || 'Unable to load dispatch queue.');
      }
    } finally {
      setParcelsLoading(false);
    }
  }, [token, handleUnauthorized]);

  const loadHubs = useCallback(async () => {
    setHubsLoading(true);
    setHubsError('');
    try {
      const { hubs: fetchedHubs, cacheHeader } = await fetchHubsRequest({
        token,
        onUnauthorized: handleUnauthorized,
      });
      setHubs(fetchedHubs);
      setHubCacheStatus(cacheHeader || 'UNKNOWN');
      setLastHubFetchTime(
        new Date().toLocaleTimeString('en-IN', {
          hour: '2-digit',
          minute: '2-digit',
          second: '2-digit',
        })
      );
    } catch (err) {
      if (err.status !== 401) {
        setHubsError(err.message || 'Unable to load hubs.');
      }
    } finally {
      setHubsLoading(false);
    }
  }, [token, handleUnauthorized]);

  useEffect(() => {
    loadParcels();
    loadHubs();
  }, [loadParcels, loadHubs]);

  async function handleAdvanceParcel(parcel) {
    const nextStatus = getNextStatus(parcel.status);
    if (!nextStatus) return;

    setUpdatingParcelId(parcel._id);
    setFeedback(null);
    try {
      const res = await advanceParcelStatusRequest({
        parcelId: parcel._id,
        status: nextStatus,
        token,
        onUnauthorized: handleUnauthorized,
      });
      const updated = res.parcel;
      setParcels((prev) =>
        prev.map((item) => (item._id === updated._id ? updated : item))
      );
      setFeedback({
        type: 'success',
        text: `Status updated: ${updated.trackingId} → ${STATUS_META[updated.status]?.label || updated.status}`,
      });
    } catch (err) {
      if (err.status !== 401) {
        setFeedback({
          type: 'error',
          text: err.message || 'Unable to update parcel status.',
        });
      }
    } finally {
      setUpdatingParcelId(null);
    }
  }

  async function handleToggleHub(hub) {
    setTogglingHubId(hub._id);
    setFeedback(null);
    try {
      const res = await toggleHubOperationalRequest({
        hubId: hub._id,
        isOperational: !hub.isOperational,
        token,
        onUnauthorized: handleUnauthorized,
      });
      const updatedHub = res.hub;
      setHubs((prev) =>
        prev.map((item) => (item._id === updatedHub._id ? updatedHub : item))
      );
      setFeedback({
        type: 'success',
        text: `${updatedHub.name} marked ${updatedHub.isOperational ? 'operational' : 'non-operational'} (hub cache invalidated).`,
      });
    } catch (err) {
      if (err.status !== 401) {
        setFeedback({
          type: 'error',
          text: err.message || 'Unable to update hub state.',
        });
      }
    } finally {
      setTogglingHubId(null);
    }
  }

  return (
    <div className="sp-route-enter mx-auto max-w-[1200px] px-4 py-8 sm:px-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="font-mono text-xs uppercase tracking-wider text-[#58645E]">
            Operations Console
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-[#1F2925] sm:text-3xl">
            Agent Panel
          </h1>
          <p className="mt-1 text-sm text-[#58645E]">
            Advance parcel handoffs along the route sequence and manage regional hub availability.
          </p>
        </div>

        <Button
          variant="secondary"
          onClick={() => {
            loadParcels();
            loadHubs();
          }}
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" />
          <span>Refresh all</span>
        </Button>
      </header>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={cn(
            'mt-5 flex items-start gap-2.5 rounded-[8px] border p-3 text-sm',
            feedback.type === 'error'
              ? 'border-[#D9A7A2] bg-[#FCE9E6] text-[#A0322A]'
              : 'border-[#BADAC7] bg-[#E4F2EA] text-[#1F6245]'
          )}
        >
          {feedback.type === 'error' && (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-start">
        {/* Parcel Status Updates */}
        <section
          aria-labelledby="parcel-queue-heading"
          className="rounded-[12px] border border-[#D8E0DB] bg-white lg:col-span-7"
        >
          <div className="flex items-center justify-between gap-3 border-b border-[#D8E0DB] px-5 py-4">
            <div>
              <h2 id="parcel-queue-heading" className="text-base font-semibold text-[#1F2925]">
                Parcel dispatch queue
              </h2>
              <p className="text-xs text-[#58645E]">
                Forward-only sequence: Booked → In transit → Out for delivery → Delivered
              </p>
            </div>
            <span className="rounded-[4px] bg-[#E7ECE9] px-2 py-0.5 font-mono text-xs text-[#58645E]">
              {parcels.length} total
            </span>
          </div>

          {parcelsLoading ? (
            <div className="p-6 text-sm text-[#58645E]" role="status" aria-live="polite">
              Loading dispatch queue…
            </div>
          ) : parcelsError ? (
            <div className="p-6 text-sm text-[#A0322A]" role="alert">
              {parcelsError}
            </div>
          ) : parcels.length === 0 ? (
            <div className="p-6 text-sm text-[#58645E]">
              No parcels found in the system.
            </div>
          ) : (
            <ul className="m-0 list-none divide-y divide-[#D8E0DB] p-0">
              {parcels.map((parcel) => {
                const statusMeta = STATUS_META[parcel.status] || {
                  label: parcel.status,
                  bg: '#E7ECE9',
                  text: '#58645E',
                  border: '#D8E0DB',
                };
                const nextStatus = getNextStatus(parcel.status);
                const nextMeta = nextStatus ? STATUS_META[nextStatus] : null;
                const isUpdating = updatingParcelId === parcel._id;

                return (
                  <li key={parcel._id} className="px-5 py-4">
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-mono text-sm font-semibold text-[#1F2925] break-all">
                            {parcel.trackingId}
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
                          {parcel.serviceType === 'express' && (
                            <span className="rounded-[4px] border border-[#E5BFB3] bg-[#F7E5DF] px-1.5 py-0.5 font-mono text-[11px] font-semibold text-[#923A1E]">
                              EXPRESS
                            </span>
                          )}
                        </div>

                        <p className="text-sm font-medium text-[#1F2925]">
                          {parcel.originHubId?.city || 'Origin'} → {parcel.destinationCity}
                        </p>

                        <p className="font-mono text-xs text-[#58645E]">
                          {parcel.weightKg} kg · {formatRupees(parcel.charge)}
                          {parcel.customerId?.name ? ` · ${parcel.customerId.name}` : ''}
                        </p>
                      </div>

                      <div className="shrink-0">
                        {nextStatus && nextMeta ? (
                          <Button
                            size="sm"
                            disabled={isUpdating}
                            onClick={() => handleAdvanceParcel(parcel)}
                            aria-label={`Advance ${parcel.trackingId} to ${nextMeta.label}`}
                          >
                            {isUpdating ? (
                              <>
                                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                                <span>Updating…</span>
                              </>
                            ) : (
                              <>
                                <span>Mark {nextMeta.label}</span>
                                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                              </>
                            )}
                          </Button>
                        ) : (
                          <span className="inline-flex min-h-[36px] items-center rounded-[6px] bg-[#F2F5F3] px-3 text-xs font-medium text-[#58645E]">
                            {parcel.status === 'delivered'
                              ? 'Completed'
                              : parcel.status === 'cancelled'
                                ? 'Cancelled'
                                : 'No action'}
                          </span>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* Hub Operations & Live X-Cache Monitor */}
        <section
          aria-labelledby="hub-ops-heading"
          className="rounded-[12px] border border-[#D8E0DB] bg-white lg:col-span-5"
        >
          <div className="border-b border-[#D8E0DB] px-5 py-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Building2 className="h-4 w-4 text-[#58645E]" aria-hidden="true" />
                <h2 id="hub-ops-heading" className="text-base font-semibold text-[#1F2925]">
                  Hub operations
                </h2>
              </div>

              <Button variant="secondary" size="sm" onClick={loadHubs} disabled={hubsLoading}>
                <RefreshCw
                  className={cn('h-3.5 w-3.5', hubsLoading && 'animate-spin')}
                  aria-hidden="true"
                />
                <span>Refresh hubs</span>
              </Button>
            </div>

            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-[8px] border border-[#D8E0DB] bg-[#F2F5F3] px-3 py-2 text-xs">
              <div className="flex items-center gap-2">
                <Database className="h-3.5 w-3.5 text-[#58645E]" aria-hidden="true" />
                <span className="text-[#58645E]">GET /hubs</span>
                {hubCacheStatus && (
                  <span
                    className={cn(
                      'rounded-[4px] border px-2 py-0.5 font-mono text-[11px] font-semibold',
                      hubCacheStatus === 'HIT'
                        ? 'border-[#BADAC7] bg-[#E4F2EA] text-[#1F6245]'
                        : 'border-[#EBD197] bg-[#FFF1D6] text-[#765000]'
                    )}
                  >
                    X-Cache: {hubCacheStatus}
                  </span>
                )}
              </div>
              {lastHubFetchTime && (
                <span className="font-mono text-[11px] text-[#58645E]">
                  {lastHubFetchTime}
                </span>
              )}
            </div>
          </div>

          {hubsLoading && hubs.length === 0 ? (
            <div className="p-6 text-sm text-[#58645E]" role="status" aria-live="polite">
              Loading hubs…
            </div>
          ) : hubsError ? (
            <div className="p-6 text-sm text-[#A0322A]" role="alert">
              {hubsError}
            </div>
          ) : (
            <ul className="m-0 list-none divide-y divide-[#D8E0DB] p-0">
              {hubs.map((hub) => {
                const isToggling = togglingHubId === hub._id;
                return (
                  <li
                    key={hub._id}
                    className="flex items-center justify-between gap-3 px-5 py-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#1F2925] truncate">
                        {hub.name}
                      </p>
                      <p className="mt-0.5 font-mono text-xs text-[#58645E]">
                        {hub.city} · {hub.pincode}
                      </p>
                      <span
                        className={cn(
                          'mt-1.5 inline-flex items-center rounded-[4px] border px-2 py-0.5 text-xs font-medium',
                          hub.isOperational
                            ? 'border-[#BADAC7] bg-[#E4F2EA] text-[#1F6245]'
                            : 'border-[#D9A7A2] bg-[#FCE9E6] text-[#A0322A]'
                        )}
                      >
                        {hub.isOperational ? 'Operational' : 'Non-operational'}
                      </span>
                    </div>

                    <Button
                      variant={hub.isOperational ? 'secondary' : 'primary'}
                      size="sm"
                      disabled={isToggling}
                      onClick={() => handleToggleHub(hub)}
                      aria-label={`${hub.isOperational ? 'Pause' : 'Activate'} ${hub.name}`}
                    >
                      {isToggling
                        ? 'Saving…'
                        : hub.isOperational
                          ? 'Set offline'
                          : 'Set online'}
                    </Button>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}

export default AgentPanel;
