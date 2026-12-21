import { useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Bus,
  CheckCircle2,
  Compass,
  Loader2,
  LogOut,
  MapPin,
  Play,
  Radio,
  ShieldAlert,
  Square,
} from 'lucide-react';
import { supabase } from '../lib/supabase';
import './DriverDashboard.css';

const BROADCAST_INTERVAL_MS = 4000;
const TAB_CHANNEL_NAME = 'bussync-driver-tracking';

function DriverDashboard({ session, onExit, onLogout }) {
  const [assignedBus, setAssignedBus] = useState(null);
  const [activeTrip, setActiveTrip] = useState(null);
  const [busLoading, setBusLoading] = useState(true);
  const [busError, setBusError] = useState('');

  const [trackingState, setTrackingState] = useState('idle');
  // Possible states: 'idle' | 'loading' | 'active' | 'stopped' | 'permission-denied' | 'gps-error'
  const [isRemoteWatcher, setIsRemoteWatcher] = useState(false);
  const [isStopping, setIsStopping] = useState(false);
  const [location, setLocation] = useState(null);
  const [errorMessage, setErrorMessage] = useState('');
  const [lastFixTime, setLastFixTime] = useState(null);

  const [broadcastState, setBroadcastState] = useState('idle');
  // Possible states: 'idle' | 'sending' | 'synced' | 'error'
  const [lastBroadcastTime, setLastBroadcastTime] = useState(null);
  const [broadcastError, setBroadcastError] = useState('');

  const watchIdRef = useRef(null);
  const lastSentAtRef = useRef(0);
  const isSendingRef = useRef(false);
  const pendingLocationRef = useRef(null);
  const pendingTimerRef = useRef(null);
  const wakeLockRef = useRef(null);
  const isTrackingActiveRef = useRef(false);
  const isStoppingRef = useRef(false);
  const channelRef = useRef(null);
  const tabIdRef = useRef('');

  useEffect(() => {
    if (!tabIdRef.current) {
      tabIdRef.current =
        typeof crypto !== 'undefined' && crypto.randomUUID
          ? crypto.randomUUID()
          : `tab-${Date.now()}`;
    }
  }, []);

  const postTabMessage = useCallback((message) => {
    if (channelRef.current) {
      channelRef.current.postMessage({
        ...message,
        tabId: tabIdRef.current,
      });
    }
  }, []);

  const releaseWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      wakeLockRef.current.release().catch(() => {});
      wakeLockRef.current = null;
    }
  }, []);

  const requestWakeLock = useCallback(async () => {
    if (
      typeof navigator !== 'undefined' &&
      'wakeLock' in navigator &&
      !wakeLockRef.current
    ) {
      try {
        wakeLockRef.current = await navigator.wakeLock.request('screen');
        wakeLockRef.current.addEventListener('release', () => {
          wakeLockRef.current = null;
        });
      } catch {
        // Wake Lock may be unavailable or denied; continue tracking normally
      }
    }
  }, []);

  const clearPendingBroadcast = useCallback(() => {
    if (pendingTimerRef.current !== null) {
      clearTimeout(pendingTimerRef.current);
      pendingTimerRef.current = null;
    }
    pendingLocationRef.current = null;
  }, []);

  const clearGpsWatch = useCallback(() => {
    clearPendingBroadcast();
    releaseWakeLock();
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current);
      watchIdRef.current = null;
    }
  }, [clearPendingBroadcast, releaseWakeLock]);

  const fetchActiveTrip = useCallback(async (busId) => {
    const { data, error } = await supabase
      .from('trips')
      .select('id, bus_id, status, started_at, ended_at')
      .eq('bus_id', busId)
      .eq('status', 'active')
      .order('started_at', { ascending: false })
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    return data;
  }, []);

  // Load assigned bus and any existing active trip from Supabase on mount
  useEffect(() => {
    let isMounted = true;

    async function loadDriverBusAndTrip() {
      if (!session?.user?.id) {
        setBusLoading(false);
        return;
      }

      setBusLoading(true);
      setBusError('');

      try {
        const { data: busData, error: busFetchError } = await supabase
          .from('buses')
          .select('id, bus_code, display_name, route_name, is_active')
          .eq('driver_id', session.user.id)
          .eq('is_active', true)
          .maybeSingle();

        if (busFetchError) throw busFetchError;
        if (!isMounted) return;

        if (!busData) {
          setAssignedBus(null);
          setActiveTrip(null);
          setBusError('No active bus is assigned to your driver account.');
          return;
        }

        setAssignedBus(busData);

        const tripData = await fetchActiveTrip(busData.id);
        if (!isMounted) return;

        if (tripData) {
          setActiveTrip(tripData);
          setTrackingState('active');
          setIsRemoteWatcher(true);
          postTabMessage({
            type: 'PING_ACTIVE_WATCHER',
            busId: busData.id,
          });
        } else {
          setActiveTrip(null);
          setTrackingState('idle');
          setIsRemoteWatcher(false);
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load driver bus/trip state:', err);
        setBusError(err.message || 'Unable to load assigned bus and trip.');
      } finally {
        if (isMounted) {
          setBusLoading(false);
        }
      }
    }

    loadDriverBusAndTrip();

    return () => {
      isMounted = false;
    };
  }, [session?.user?.id, postTabMessage, fetchActiveTrip]);

  // Cross-tab synchronization via BroadcastChannel
  useEffect(() => {
    if (typeof BroadcastChannel === 'undefined') {
      return undefined;
    }

    const channel = new BroadcastChannel(TAB_CHANNEL_NAME);
    channelRef.current = channel;

    channel.onmessage = (event) => {
      const msg = event.data;
      if (!msg || msg.tabId === tabIdRef.current) return;

      if (msg.type === 'PING_ACTIVE_WATCHER') {
        if (watchIdRef.current !== null) {
          channel.postMessage({
            type: 'WATCHER_ALIVE',
            tabId: tabIdRef.current,
            busId: msg.busId,
            trip: activeTrip,
            location,
            lastFixTime,
            lastBroadcastTime,
          });
        }
        return;
      }

      if (msg.type === 'WATCHER_ALIVE' || msg.type === 'TRACKING_STARTED') {
        if (msg.trip) setActiveTrip(msg.trip);
        if (msg.location) setLocation(msg.location);
        if (msg.lastFixTime) setLastFixTime(msg.lastFixTime);
        if (msg.lastBroadcastTime) {
          setLastBroadcastTime(msg.lastBroadcastTime);
          setBroadcastState('synced');
        }
        setTrackingState('active');
        setIsRemoteWatcher(true);
        setErrorMessage('');
        return;
      }

      if (msg.type === 'LOCATION_UPDATE') {
        if (msg.location) setLocation(msg.location);
        if (msg.lastFixTime) setLastFixTime(msg.lastFixTime);
        if (msg.lastBroadcastTime) {
          setLastBroadcastTime(msg.lastBroadcastTime);
          setBroadcastState('synced');
        }
        setTrackingState('active');
        setIsRemoteWatcher(true);
        return;
      }

      if (msg.type === 'TRACKING_STOPPED') {
        isTrackingActiveRef.current = false;
        clearGpsWatch();
        setActiveTrip(null);
        setTrackingState('stopped');
        setIsRemoteWatcher(false);
        setBroadcastState('idle');
      }
    };

    return () => {
      channel.close();
      channelRef.current = null;
    };
  }, [activeTrip, location, lastFixTime, lastBroadcastTime, clearGpsWatch]);

  useEffect(() => {
    return () => {
      isTrackingActiveRef.current = false;
      clearGpsWatch();
    };
  }, [clearGpsWatch]);

  const broadcastLocation = useCallback(async (coords) => {
    const send = async ({ latitude, longitude, accuracy, fixTime }) => {
      if (!isTrackingActiveRef.current) {
        return;
      }

      const now = Date.now();
      const elapsed = now - lastSentAtRef.current;

      if (isSendingRef.current || elapsed < BROADCAST_INTERVAL_MS) {
        // Queue the newest coordinates so they are not dropped between 4s windows
        pendingLocationRef.current = { latitude, longitude, accuracy, fixTime };
        if (pendingTimerRef.current === null) {
          const delay = Math.max(0, BROADCAST_INTERVAL_MS - elapsed);
          pendingTimerRef.current = setTimeout(() => {
            pendingTimerRef.current = null;
            const queued = pendingLocationRef.current;
            pendingLocationRef.current = null;
            if (queued && isTrackingActiveRef.current) {
              send(queued);
            }
          }, delay);
        }
        return;
      }

      isSendingRef.current = true;
      lastSentAtRef.current = now;
      setBroadcastState('sending');
      setBroadcastError('');

      try {
        const { data, error } = await supabase.functions.invoke(
          'update-bus-location',
          {
            body: { latitude, longitude, accuracy },
          }
        );

        if (!isTrackingActiveRef.current) {
          return;
        }

        if (error) {
          setBroadcastState('error');
          setBroadcastError(
            error.message || 'Unable to broadcast location to server.'
          );
          if (!pendingLocationRef.current) {
            pendingLocationRef.current = {
              latitude,
              longitude,
              accuracy,
              fixTime,
            };
          }
          return;
        }

        if (data?.error) {
          setBroadcastState('error');
          setBroadcastError(data.error);
          return;
        }

        const syncedTime = data?.updated_at
          ? new Date(data.updated_at).toLocaleTimeString()
          : new Date().toLocaleTimeString();

        setBroadcastState('synced');
        setLastBroadcastTime(syncedTime);

        postTabMessage({
          type: 'LOCATION_UPDATE',
          location: { latitude, longitude, accuracy },
          lastFixTime: fixTime,
          lastBroadcastTime: syncedTime,
        });
      } catch (err) {
        if (!isTrackingActiveRef.current) {
          return;
        }
        setBroadcastState('error');
        setBroadcastError(
          err.message || 'Network error while broadcasting location.'
        );
        if (!pendingLocationRef.current) {
          pendingLocationRef.current = {
            latitude,
            longitude,
            accuracy,
            fixTime,
          };
        }
      } finally {
        isSendingRef.current = false;
        if (
          pendingLocationRef.current &&
          pendingTimerRef.current === null &&
          isTrackingActiveRef.current
        ) {
          pendingTimerRef.current = setTimeout(() => {
            pendingTimerRef.current = null;
            const queued = pendingLocationRef.current;
            pendingLocationRef.current = null;
            if (queued && isTrackingActiveRef.current) {
              send(queued);
            }
          }, BROADCAST_INTERVAL_MS);
        }
      }
    };

    await send(coords);
  }, [postTabMessage]);

  const attachGpsWatcher = useCallback(() => {
    if (!('geolocation' in navigator) || watchIdRef.current !== null) {
      return;
    }

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        if (!isTrackingActiveRef.current) return;

        const nextLocation = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };
        const fixTime = new Date(position.timestamp).toLocaleTimeString();

        setLocation(nextLocation);
        setLastFixTime(fixTime);
        setTrackingState('active');
        setIsRemoteWatcher(false);
        setErrorMessage('');

        postTabMessage({
          type: 'LOCATION_UPDATE',
          location: nextLocation,
          lastFixTime: fixTime,
        });

        broadcastLocation({ ...nextLocation, fixTime });
      },
      (error) => {
        if (!isTrackingActiveRef.current) return;

        if (error.code === error.PERMISSION_DENIED) {
          clearGpsWatch();
          isTrackingActiveRef.current = false;
          setTrackingState('permission-denied');
          setErrorMessage(
            'Location permission was denied. Please allow location access in your browser settings and try again.'
          );
        } else {
          // Keep watchPosition alive on transient TIMEOUT / POSITION_UNAVAILABLE
          setBroadcastState('error');
          setBroadcastError(
            error.message || 'Waiting for a fresh GPS fix from this device...'
          );
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 15000,
        maximumAge: 0,
      }
    );
  }, [broadcastLocation, clearGpsWatch, postTabMessage]);

  // Recover wake lock, watcher, and fresh GPS fix when driver returns to foreground
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (
        document.visibilityState === 'visible' &&
        isTrackingActiveRef.current &&
        'geolocation' in navigator
      ) {
        requestWakeLock();
        attachGpsWatcher();
        navigator.geolocation.getCurrentPosition(
          (position) => {
            if (!isTrackingActiveRef.current) return;
            const nextLocation = {
              latitude: position.coords.latitude,
              longitude: position.coords.longitude,
              accuracy: position.coords.accuracy,
            };
            const fixTime = new Date(position.timestamp).toLocaleTimeString();
            setLocation(nextLocation);
            setLastFixTime(fixTime);
            setTrackingState('active');
            setErrorMessage('');
            broadcastLocation({ ...nextLocation, fixTime });
          },
          () => {
            // Keep watchPosition running if immediate foreground check times out
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          }
        );
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [attachGpsWatcher, broadcastLocation, requestWakeLock]);

  const ensureActiveTrip = async () => {
    if (!assignedBus) {
      throw new Error('No active bus is assigned to this driver.');
    }

    // Check database first so we never create a duplicate active trip
    const existingTrip = await fetchActiveTrip(assignedBus.id);
    if (existingTrip) return existingTrip;

    const { data: createdTrip, error: insertError } = await supabase
      .from('trips')
      .insert({
        bus_id: assignedBus.id,
        status: 'active',
        started_at: new Date().toISOString(),
      })
      .select('id, bus_id, status, started_at, ended_at')
      .single();

    if (insertError) throw insertError;
    return createdTrip;
  };

  const handleStartTracking = async () => {
    if (!('geolocation' in navigator)) {
      setTrackingState('gps-error');
      setErrorMessage('Geolocation is not supported by this browser.');
      return;
    }

    clearGpsWatch();
    isTrackingActiveRef.current = true;
    lastSentAtRef.current = 0;
    setErrorMessage('');
    setBroadcastError('');
    setBroadcastState('idle');
    setIsRemoteWatcher(false);
    setTrackingState('loading');

    let tripRecord;
    try {
      tripRecord = await ensureActiveTrip();
      if (!isTrackingActiveRef.current) return;
      setActiveTrip(tripRecord);
    } catch (err) {
      isTrackingActiveRef.current = false;
      setTrackingState('gps-error');
      setErrorMessage(
        err.message || 'Unable to start or verify the active trip.'
      );
      return;
    }

    if (!isTrackingActiveRef.current) return;

    postTabMessage({
      type: 'TRACKING_STARTED',
      trip: tripRecord,
    });

    requestWakeLock();
    attachGpsWatcher();
  };

  const handleStopTracking = async () => {
    if (isStoppingRef.current) return;

    isStoppingRef.current = true;
    setIsStopping(true);
    isTrackingActiveRef.current = false;
    clearGpsWatch();
    setIsRemoteWatcher(false);
    setErrorMessage('');

    try {
      const endedAt = new Date().toISOString();

      if (activeTrip?.id || assignedBus?.id) {
        let updateQuery = supabase
          .from('trips')
          .update({
            status: 'completed',
            ended_at: endedAt,
          });

        if (activeTrip?.id) {
          updateQuery = updateQuery.eq('id', activeTrip.id).eq('status', 'active');
        } else {
          updateQuery = updateQuery
            .eq('bus_id', assignedBus.id)
            .eq('status', 'active');
        }

        const { data: updatedTrips, error: endError } = await updateQuery.select(
          'id'
        );

        if (endError || !updatedTrips || updatedTrips.length === 0) {
          setBroadcastState('error');
          setBroadcastError(
            endError?.message ||
              'Unable to complete the active trip in database (0 rows updated).'
          );

          if (assignedBus?.id) {
            try {
              const currentTrip = await fetchActiveTrip(assignedBus.id);
              setActiveTrip(currentTrip);
              if (currentTrip) {
                setTrackingState('active');
                setIsRemoteWatcher(true);
                return;
              }
            } catch {
              // Keep error visible if refresh fails
            }
          }
          return;
        }
      }

      // Refresh from actual database state to confirm no active trip remains
      if (assignedBus?.id) {
        const remainingTrip = await fetchActiveTrip(assignedBus.id);
        setActiveTrip(remainingTrip);
        if (remainingTrip) {
          setTrackingState('active');
          setIsRemoteWatcher(true);
          setBroadcastState('error');
          setBroadcastError('Active trip is still open in the database.');
          return;
        }
      } else {
        setActiveTrip(null);
      }

      setBroadcastState('idle');
      setTrackingState('stopped');
      postTabMessage({ type: 'TRACKING_STOPPED' });
    } catch (err) {
      setBroadcastState('error');
      setBroadcastError(
        err.message || 'Unable to verify trip completion in database.'
      );
    } finally {
      isStoppingRef.current = false;
      setIsStopping(false);
    }
  };

  const isTrackingOrLoading =
    trackingState === 'loading' || trackingState === 'active';

  const getStatusLabel = () => {
    switch (trackingState) {
      case 'loading':
        return 'Requesting GPS permission...';
      case 'active':
        return isRemoteWatcher ? 'Tracking Active (Synced)' : 'Tracking Active';
      case 'stopped':
        return 'Tracking Stopped';
      case 'permission-denied':
        return 'Permission Denied';
      case 'gps-error':
        return 'GPS Error';
      default:
        return 'Not Tracking';
    }
  };

  const getStatusBadgeClass = () => {
    switch (trackingState) {
      case 'active':
        return 'driver-badge-active';
      case 'loading':
        return 'driver-badge-loading';
      case 'permission-denied':
      case 'gps-error':
        return 'driver-badge-error';
      default:
        return 'driver-badge-idle';
    }
  };

  return (
    <section className="driver-dashboard">
      <div className="container">
        <div className="driver-topbar">
          <button
            type="button"
            className="btn btn-secondary driver-back-btn"
            onClick={() => {
              clearGpsWatch();
              onExit();
            }}
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to BusSync</span>
          </button>

          <div className="driver-topbar-actions">
            {session?.user?.email && (
              <div className="driver-id-pill">
                <span>Signed in:</span>
                <strong>{session.user.email}</strong>
              </div>
            )}

            <button
              type="button"
              className="btn btn-secondary driver-logout-btn"
              onClick={() => {
                clearGpsWatch();
                onLogout();
              }}
            >
              <LogOut size={15} aria-hidden="true" />
              <span>Log Out</span>
            </button>
          </div>
        </div>

        <div className="driver-header">
          <div>
            <span className="driver-eyebrow">Operator Console</span>
            <h1 className="driver-title">Driver Dashboard</h1>
            <p className="driver-subtitle">
              Manage your assigned shuttle trip and monitor device GPS
              telemetry.
            </p>
          </div>
          <span className={`driver-status-badge ${getStatusBadgeClass()}`}>
            <span className="driver-status-dot" aria-hidden="true" />
            {getStatusLabel()}
          </span>
        </div>

        <div className="driver-grid">
          {/* Assigned Bus & Trip Card */}
          <div className="driver-card">
            <div className="driver-card-header">
              <div className="driver-card-title">
                <Bus size={18} aria-hidden="true" />
                <h2>Assigned Bus &amp; Trip</h2>
              </div>
              <span
                className={
                  activeTrip ? 'trip-active-pill' : 'trip-standby-pill'
                }
              >
                {activeTrip ? 'Active Trip' : 'No Active Trip'}
              </span>
            </div>

            {busLoading ? (
              <div className="gps-state-box gps-state-loading" role="status">
                <Loader2 size={20} className="spin-icon" aria-hidden="true" />
                <div>
                  <h3>Loading Bus Assignment</h3>
                  <p>Checking your assigned bus and active trip status...</p>
                </div>
              </div>
            ) : busError ? (
              <div className="gps-state-box gps-state-error" role="alert">
                <AlertTriangle size={20} aria-hidden="true" />
                <div>
                  <h3>Assignment Unavailable</h3>
                  <p>{busError}</p>
                </div>
              </div>
            ) : (
              <div className="assigned-bus-box">
                <div>
                  <span className="assigned-label">Assigned Bus</span>
                  <div className="assigned-bus-name">
                    {assignedBus?.display_name || 'Bus 1U'}
                  </div>
                </div>
                <div>
                  <span className="assigned-label">Trip Status</span>
                  <div className="assigned-trip-status">
                    {activeTrip ? 'In Progress' : 'Standby'}
                  </div>
                </div>
              </div>
            )}

            <div className="driver-controls">
              <button
                type="button"
                className="btn btn-primary driver-control-btn"
                onClick={handleStartTracking}
                disabled={
                  busLoading ||
                  isStopping ||
                  Boolean(busError) ||
                  isTrackingOrLoading
                }
              >
                <Play size={16} aria-hidden="true" />
                <span>Start Tracking</span>
              </button>

              <button
                type="button"
                className="btn btn-danger-outline driver-control-btn"
                onClick={handleStopTracking}
                disabled={busLoading || isStopping || !isTrackingOrLoading}
              >
                <Square size={15} aria-hidden="true" />
                <span>{isStopping ? 'Stopping...' : 'Stop Tracking'}</span>
              </button>
            </div>

            <div
              className={`broadcast-notice ${
                broadcastState === 'error'
                  ? 'broadcast-notice-error'
                  : broadcastState === 'synced'
                    ? 'broadcast-notice-synced'
                    : ''
              }`}
              role="status"
            >
              <Radio size={16} aria-hidden="true" />
              <span>
                {broadcastState === 'sending' && (
                  <>
                    <strong>Broadcasting:</strong> Sending GPS update to{' '}
                    <code>update-bus-location</code>...
                  </>
                )}
                {broadcastState === 'synced' && (
                  <>
                    <strong>Server Synced:</strong> Last broadcast at{' '}
                    {lastBroadcastTime}.
                  </>
                )}
                {broadcastState === 'error' && (
                  <>
                    <strong>Broadcast Error:</strong> {broadcastError}
                  </>
                )}
                {broadcastState === 'idle' && (
                  <>
                    {isRemoteWatcher ? (
                      <>
                        <strong>Active Trip Detected:</strong> Tracking is
                        active for this bus. Click <strong>Stop Tracking</strong>{' '}
                        to end the trip.
                      </>
                    ) : (
                      <>
                        <strong>Ready to Broadcast:</strong> Start tracking to
                        send encrypted GPS updates via{' '}
                        <code>update-bus-location</code>.
                      </>
                    )}
                  </>
                )}
              </span>
            </div>
          </div>

          {/* Live Device GPS Readout Card */}
          <div className="driver-card">
            <div className="driver-card-header">
              <div className="driver-card-title">
                <Compass size={18} aria-hidden="true" />
                <h2>Device GPS Telemetry</h2>
              </div>
              {lastFixTime && (
                <span className="gps-timestamp">Updated {lastFixTime}</span>
              )}
            </div>

            {trackingState === 'loading' && (
              <div className="gps-state-box gps-state-loading" role="status">
                <Loader2 size={20} className="spin-icon" aria-hidden="true" />
                <div>
                  <h3>Waiting for GPS Permission &amp; Fix</h3>
                  <p>
                    Please approve the browser location prompt to begin reading
                    your coordinates.
                  </p>
                </div>
              </div>
            )}

            {trackingState === 'permission-denied' && (
              <div className="gps-state-box gps-state-error" role="alert">
                <ShieldAlert size={20} aria-hidden="true" />
                <div>
                  <h3>Location Permission Denied</h3>
                  <p>{errorMessage}</p>
                </div>
              </div>
            )}

            {trackingState === 'gps-error' && (
              <div className="gps-state-box gps-state-error" role="alert">
                <AlertTriangle size={20} aria-hidden="true" />
                <div>
                  <h3>GPS Error</h3>
                  <p>{errorMessage}</p>
                </div>
              </div>
            )}

            {trackingState === 'active' && (
              <div className="gps-state-box gps-state-success" role="status">
                <CheckCircle2 size={20} aria-hidden="true" />
                <div>
                  <h3>
                    {isRemoteWatcher
                      ? 'Active Trip Synced Across Tabs'
                      : 'Receiving Live GPS Coordinates'}
                  </h3>
                  <p>
                    {isRemoteWatcher ? (
                      <>
                        An active trip is already running for this bus. This tab
                        will not start a duplicate GPS watcher.
                      </>
                    ) : (
                      <>
                        Your device is actively reporting position updates via{' '}
                        <code>watchPosition()</code>.
                      </>
                    )}
                  </p>
                </div>
              </div>
            )}

            {trackingState === 'stopped' && (
              <div className="gps-state-box gps-state-idle" role="status">
                <MapPin size={20} aria-hidden="true" />
                <div>
                  <h3>Tracking Stopped</h3>
                  <p>
                    GPS updates have been paused. Click Start Tracking to resume.
                  </p>
                </div>
              </div>
            )}

            {trackingState === 'idle' && (
              <div className="gps-state-box gps-state-idle" role="status">
                <MapPin size={20} aria-hidden="true" />
                <div>
                  <h3>Ready to Track</h3>
                  <p>
                    Click <strong>Start Tracking</strong> to request GPS access
                    and view live coordinates.
                  </p>
                </div>
              </div>
            )}

            <div className="coords-grid">
              <div className="coord-tile">
                <span className="coord-label">Latitude</span>
                <span className="coord-value">
                  {location ? location.latitude.toFixed(6) : '—'}
                </span>
              </div>

              <div className="coord-tile">
                <span className="coord-label">Longitude</span>
                <span className="coord-value">
                  {location ? location.longitude.toFixed(6) : '—'}
                </span>
              </div>

              <div className="coord-tile">
                <span className="coord-label">GPS Accuracy</span>
                <span className="coord-value">
                  {location ? `±${Math.round(location.accuracy)} m` : '—'}
                </span>
              </div>

              <div className="coord-tile">
                <span className="coord-label">Tracking Status</span>
                <span className="coord-value">{getStatusLabel()}</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default DriverDashboard;
