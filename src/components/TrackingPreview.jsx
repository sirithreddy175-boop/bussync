import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Bus,
  Clock,
  Loader2,
  MapPin,
  Navigation,
  Radio,
  Route,
} from 'lucide-react';
import L from 'leaflet';
import { MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import { supabase } from '../lib/supabase';
import './TrackingPreview.css';

// Custom crisp SVG bus marker anchored at its center for smooth GPS movement
const busMarkerIcon = L.divIcon({
  className: '',
  html: `
    <div style="
      width: 36px;
      height: 36px;
      border-radius: 9999px;
      background-color: #2563eb;
      border: 2.5px solid #ffffff;
      box-shadow: 0 3px 10px rgba(15, 23, 42, 0.28);
      display: flex;
      align-items: center;
      justify-content: center;
      color: #ffffff;
    ">
      <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <path d="M8 6v6"/>
        <path d="M15 6v6"/>
        <path d="M2 12h19.6"/>
        <path d="M18 18h3s.5-1.7.8-2.8c.1-.4.2-.8.2-1.2 0-.4-.1-.8-.2-1.2l-1.4-5C20.1 6.8 19.1 6 18 6H4a2 2 0 0 0-2 2v10h3"/>
        <circle cx="7" cy="18" r="2"/>
        <path d="M9 18h5"/>
        <circle cx="16" cy="18" r="2"/>
      </svg>
    </div>
  `,
  iconSize: [36, 36],
  iconAnchor: [18, 18],
  popupAnchor: [0, -20],
});

const MARKER_ANIMATION_MS = 1000;

function MapCenterUpdater({ latitude, longitude }) {
  const map = useMap();
  const prevCoordsRef = useRef({ latitude: null, longitude: null });

  useEffect(() => {
    if (typeof latitude !== 'number' || typeof longitude !== 'number') {
      return;
    }

    const prev = prevCoordsRef.current;
    if (prev.latitude === latitude && prev.longitude === longitude) {
      return;
    }

    prevCoordsRef.current = { latitude, longitude };
    map.panTo([latitude, longitude], { animate: true, duration: 0.8 });
  }, [latitude, longitude, map]);

  return null;
}

function SmoothBusMarker({ latitude, longitude, icon, children }) {
  const markerRef = useRef(null);
  const [initialPosition] = useState(() => [latitude, longitude]);
  const animationFrameRef = useRef(null);

  useEffect(() => {
    const marker = markerRef.current;
    if (!marker) return;

    const startLatLng = marker.getLatLng();
    if (startLatLng.lat === latitude && startLatLng.lng === longitude) {
      return;
    }

    if (animationFrameRef.current !== null) {
      cancelAnimationFrame(animationFrameRef.current);
    }

    const startTime = performance.now();

    const step = (now) => {
      const elapsed = now - startTime;
      const progress = Math.min(elapsed / MARKER_ANIMATION_MS, 1);
      // Ease-out cubic for natural deceleration
      const eased = 1 - Math.pow(1 - progress, 3);

      const nextLat = startLatLng.lat + (latitude - startLatLng.lat) * eased;
      const nextLng = startLatLng.lng + (longitude - startLatLng.lng) * eased;

      marker.setLatLng([nextLat, nextLng]);

      if (progress < 1) {
        animationFrameRef.current = requestAnimationFrame(step);
      } else {
        animationFrameRef.current = null;
      }
    };

    animationFrameRef.current = requestAnimationFrame(step);

    return () => {
      if (animationFrameRef.current !== null) {
        cancelAnimationFrame(animationFrameRef.current);
        animationFrameRef.current = null;
      }
    };
  }, [latitude, longitude]);

  return (
    <Marker
      ref={markerRef}
      position={initialPosition}
      icon={icon}
    >
      {children}
    </Marker>
  );
}

const PUBLIC_LOCATION_POLL_MS = 5000;

function formatTimestamp(isoString) {
  if (!isoString) return 'Not available';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return 'Not available';
  return date.toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function TrackingPreview() {
  const [buses, setBuses] = useState([]);
  const [tripsByBusId, setTripsByBusId] = useState({});
  const [locationsByBusId, setLocationsByBusId] = useState({});
  const [selectedBusId, setSelectedBusId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    let isMounted = true;

    async function loadTrackingData() {
      setLoading(true);
      setErrorMessage('');

      try {
        const [busesRes, tripsRes, locationsRes] = await Promise.all([
          supabase
            .from('buses')
            .select('id, bus_code, display_name, route_name, is_active')
            .eq('is_active', true)
            .order('bus_code', { ascending: true }),
          supabase
            .from('trips')
            .select('id, bus_id, status, started_at, ended_at')
            .eq('status', 'active')
            .order('started_at', { ascending: false }),
          supabase.rpc('get_public_bus_locations'),
        ]);

        if (busesRes.error) throw busesRes.error;
        if (tripsRes.error) throw tripsRes.error;
        if (locationsRes.error) throw locationsRes.error;

        if (!isMounted) return;

        const activeBuses = busesRes.data || [];
        const nextTripsByBusId = {};
        for (const trip of tripsRes.data || []) {
          if (!nextTripsByBusId[trip.bus_id]) {
            nextTripsByBusId[trip.bus_id] = trip;
          }
        }

        const nextLocationsByBusId = {};
        for (const loc of locationsRes.data || []) {
          nextLocationsByBusId[loc.bus_id] = loc;
        }

        setBuses(activeBuses);
        setTripsByBusId(nextTripsByBusId);
        setLocationsByBusId(nextLocationsByBusId);

        if (activeBuses.length > 0) {
          setSelectedBusId((prev) =>
            prev && activeBuses.some((b) => b.id === prev)
              ? prev
              : activeBuses[0].id
          );
        }
      } catch (err) {
        if (!isMounted) return;
        console.error('Failed to load live tracking data:', err);
        setErrorMessage(
          err.message || 'Unable to load active bus tracking data.'
        );
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }

    loadTrackingData();

    let isRefreshing = false;

    async function refreshPublicLocations() {
      if (isRefreshing || !isMounted) return;
      isRefreshing = true;

      try {
        const { data, error } = await supabase.rpc('get_public_bus_locations');
        if (error) {
          console.error('Failed to refresh public bus locations:', error);
          return;
        }
        if (!isMounted) return;

        setLocationsByBusId((prev) => {
          const next = {};
          for (const loc of data || []) {
            const existing = prev[loc.bus_id];
            if (
              existing?.updated_at &&
              loc.updated_at &&
              new Date(loc.updated_at).getTime() <
                new Date(existing.updated_at).getTime()
            ) {
              next[loc.bus_id] = existing;
            } else {
              next[loc.bus_id] = loc;
            }
          }
          return next;
        });
      } catch (err) {
        console.error('Network error refreshing public bus locations:', err);
      } finally {
        isRefreshing = false;
      }
    }

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refreshPublicLocations();
      }
    };

    const pollTimer = setInterval(refreshPublicLocations, PUBLIC_LOCATION_POLL_MS);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      isMounted = false;
      clearInterval(pollTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, []);

  const activeBus = useMemo(() => {
    if (buses.length === 0) return null;
    return buses.find((bus) => bus.id === selectedBusId) || buses[0];
  }, [buses, selectedBusId]);

  const activeTrip = activeBus ? tripsByBusId[activeBus.id] || null : null;
  const activeLocation = activeBus
    ? locationsByBusId[activeBus.id] || null
    : null;

  const hasCoordinates =
    activeLocation &&
    typeof activeLocation.latitude === 'number' &&
    typeof activeLocation.longitude === 'number';

  return (
    <section id="track" className="tracking-section">
      <div className="container">
        <div className="section-header">
          <div>
            <h2 className="section-title">Live Bus Tracking</h2>
            <p className="section-subtitle">
              Track active campus shuttles, trip status, and real-time GPS
              coordinates in one view.
            </p>
          </div>

          <div className="live-notice" role="status">
            <Radio size={16} aria-hidden="true" />
            <span>
              <strong>Public Feed:</strong> Updates automatically every 5
              seconds.
            </span>
          </div>
        </div>

        {loading && (
          <div className="tracking-state-card" role="status">
            <Loader2 size={20} className="tracking-spin" aria-hidden="true" />
            <span>Loading active buses and GPS locations...</span>
          </div>
        )}

        {!loading && errorMessage && (
          <div className="tracking-state-card tracking-state-error" role="alert">
            <AlertCircle size={20} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        )}

        {!loading && !errorMessage && buses.length === 0 && (
          <div className="tracking-state-card" role="status">
            <Bus size={20} aria-hidden="true" />
            <span>No active buses are currently available to track.</span>
          </div>
        )}

        {!loading && !errorMessage && activeBus && (
          <>
            <div className="route-tabs" role="tablist" aria-label="Active buses">
              {buses.map((bus) => {
                const isSelected = bus.id === activeBus.id;
                return (
                  <button
                    key={bus.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    className={`route-tab ${isSelected ? 'route-tab-active' : ''}`}
                    onClick={() => setSelectedBusId(bus.id)}
                  >
                    <span className="route-tab-num">{bus.bus_code}</span>
                    <span className="route-tab-name">
                      {bus.display_name} — {bus.route_name}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="tracking-grid">
              <div className="map-card">
                <div className="map-card-header">
                  <div className="map-card-title">
                    <MapPin size={16} aria-hidden="true" />
                    <span>
                      {activeBus.display_name} ({activeBus.bus_code})
                    </span>
                  </div>
                  <span
                    className={`gps-pill ${
                      hasCoordinates ? 'gps-pill-live' : 'gps-pill-waiting'
                    }`}
                  >
                    {hasCoordinates ? 'GPS Active' : 'GPS Unavailable'}
                  </span>
                </div>

                {hasCoordinates ? (
                  <div className="leaflet-map-wrapper">
                    <MapContainer
                      center={[
                        activeLocation.latitude,
                        activeLocation.longitude,
                      ]}
                      zoom={16}
                      scrollWheelZoom={true}
                      className="leaflet-map-container"
                    >
                      <TileLayer
                        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                      />
                      <MapCenterUpdater
                        latitude={activeLocation.latitude}
                        longitude={activeLocation.longitude}
                      />
                      <SmoothBusMarker
                        key={activeBus.id}
                        latitude={activeLocation.latitude}
                        longitude={activeLocation.longitude}
                        icon={busMarkerIcon}
                      >
                        <Popup>
                          <strong>
                            {activeBus.display_name} ({activeBus.bus_code})
                          </strong>
                          <br />
                          {activeBus.route_name}
                        </Popup>
                      </SmoothBusMarker>
                    </MapContainer>
                  </div>
                ) : (
                  <div className="map-placeholder">
                    <div className="map-grid-overlay" aria-hidden="true" />
                    <div className="map-placeholder-content">
                      <div className="map-icon-circle">
                        <Navigation size={24} aria-hidden="true" />
                      </div>
                      <h3>Waiting for GPS Signal</h3>
                      <p>
                        No GPS coordinates have been recorded yet for{' '}
                        <strong>{activeBus.display_name}</strong>. The map will
                        appear automatically as soon as the driver broadcasts a
                        location.
                      </p>
                    </div>
                  </div>
                )}

                <div className="map-card-footer">
                  <div className="last-updated">
                    <Clock size={15} aria-hidden="true" />
                    <span>
                      Last updated:{' '}
                      {hasCoordinates
                        ? formatTimestamp(activeLocation.updated_at)
                        : 'No GPS update yet'}
                    </span>
                  </div>
                  <span className="footer-note">OpenStreetMap</span>
                </div>
              </div>

              <div className="info-column">
                <div className="info-card">
                  <div className="info-card-header">
                    <div className="info-card-title">
                      <Bus size={17} aria-hidden="true" />
                      <h3>Bus Information</h3>
                    </div>
                    <span className="status-badge">
                      {activeTrip ? 'Active Trip' : 'No Active Trip'}
                    </span>
                  </div>

                  <div className="bus-summary-row">
                    <div>
                      <span className="meta-label">Bus Code</span>
                      <div className="meta-value-lg">{activeBus.bus_code}</div>
                    </div>
                    <div>
                      <span className="meta-label">GPS Status</span>
                      <div className="meta-value-lg text-blue">
                        {hasCoordinates ? 'Live' : 'Unavailable'}
                      </div>
                    </div>
                  </div>

                  <dl className="bus-details-list">
                    <div className="detail-row">
                      <dt>Display Name</dt>
                      <dd>{activeBus.display_name}</dd>
                    </div>
                    <div className="detail-row">
                      <dt>Latitude</dt>
                      <dd>
                        {hasCoordinates
                          ? activeLocation.latitude.toFixed(6)
                          : 'Unavailable'}
                      </dd>
                    </div>
                    <div className="detail-row">
                      <dt>Longitude</dt>
                      <dd>
                        {hasCoordinates
                          ? activeLocation.longitude.toFixed(6)
                          : 'Unavailable'}
                      </dd>
                    </div>
                    <div className="detail-row">
                      <dt>GPS Accuracy</dt>
                      <dd>
                        {hasCoordinates &&
                        typeof activeLocation.accuracy_m === 'number'
                          ? `±${Math.round(activeLocation.accuracy_m)} m`
                          : 'Unavailable'}
                      </dd>
                    </div>
                    <div className="detail-row">
                      <dt>Last Updated</dt>
                      <dd>
                        {hasCoordinates
                          ? formatTimestamp(activeLocation.updated_at)
                          : 'Unavailable'}
                      </dd>
                    </div>
                  </dl>
                </div>

                <div className="info-card">
                  <div className="info-card-header">
                    <div className="info-card-title">
                      <Route size={17} aria-hidden="true" />
                      <h3>Route &amp; Trip Information</h3>
                    </div>
                    <span className="demo-tag">
                      {activeTrip ? activeTrip.status : 'Standby'}
                    </span>
                  </div>

                  <p className="route-heading">{activeBus.route_name}</p>

                  <dl className="bus-details-list">
                    <div className="detail-row">
                      <dt>Trip Status</dt>
                      <dd>{activeTrip ? activeTrip.status : 'No active trip'}</dd>
                    </div>
                    <div className="detail-row">
                      <dt>Trip Started</dt>
                      <dd>
                        {activeTrip?.started_at
                          ? formatTimestamp(activeTrip.started_at)
                          : '—'}
                      </dd>
                    </div>
                  </dl>
                </div>
              </div>
            </div>
          </>
        )}
      </div>
    </section>
  );
}

export default TrackingPreview;
