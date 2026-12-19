import { useEffect, useState } from 'react';
import { supabase } from './lib/supabase';
import Navbar from './components/Navbar';
import Hero from './components/Hero';
import TrackingPreview from './components/TrackingPreview';
import Features from './components/Features';
import Footer from './components/Footer';
import DriverAccessModal from './components/DriverAccessModal';
import DriverDashboard from './components/DriverDashboard';
import './App.css';

function App() {
  const [driverModalOpen, setDriverModalOpen] = useState(false);
  const [showDriverDashboard, setShowDriverDashboard] = useState(false);
  const [session, setSession] = useState(null);
  const [connectionStatus, setConnectionStatus] = useState('Checking connection');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) {
        setSession(data.session);
        setShowDriverDashboard(true);
      }
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession);
      if (!nextSession) {
        setShowDriverDashboard(false);
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    async function checkSupabaseConnection() {
      try {
        const { error } = await supabase.from('buses').select('id').limit(1);

        if (error) {
          console.error('Supabase connection error:', error);

          // PGRST205 / 42P01 means Supabase responded, but the table does not exist yet.
          if (error.code === 'PGRST205' || error.code === '42P01') {
            setConnectionStatus('Connected');
          } else {
            setConnectionStatus('Connection failed');
          }
          return;
        }

        setConnectionStatus('Connected');
      } catch (err) {
        console.error('Supabase connection error:', err);
        setConnectionStatus('Connection failed');
      }
    }

    checkSupabaseConnection();
  }, []);

  const handleOpenDriverAccess = () => {
    if (session) {
      setShowDriverDashboard(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setDriverModalOpen(true);
    }
  };

  const handleEnterDriverDashboard = (newSession) => {
    setSession(newSession);
    setShowDriverDashboard(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLogout = async () => {
    await supabase.auth.signOut();
    setSession(null);
    setShowDriverDashboard(false);
  };

  const handleTrackBus = () => {
    setShowDriverDashboard(false);
    const trackSection = document.getElementById('track');
    if (trackSection) {
      trackSection.scrollIntoView({ behavior: 'smooth' });
    }
  };

  const statusClass =
    connectionStatus === 'Connected'
      ? 'db-status-connected'
      : connectionStatus === 'Connection failed'
        ? 'db-status-failed'
        : 'db-status-checking';

  return (
    <div className="app-shell">
      <Navbar />

      <div className="db-status-bar">
        <div className="container db-status-inner">
          <span className="db-status-label">Database Status:</span>
          <span className={`db-status-badge ${statusClass}`}>
            <span className="db-status-dot" aria-hidden="true" />
            {connectionStatus}
          </span>
        </div>
      </div>

      <main className="app-main">
        {showDriverDashboard && session ? (
          <DriverDashboard
            session={session}
            onExit={() => setShowDriverDashboard(false)}
            onLogout={handleLogout}
          />
        ) : (
          <>
            <Hero
              onTrackBus={handleTrackBus}
              onOpenDriverAccess={handleOpenDriverAccess}
            />
            <TrackingPreview />
            <Features />
          </>
        )}
      </main>

      <Footer onOpenDriverAccess={handleOpenDriverAccess} />

      <DriverAccessModal
        isOpen={driverModalOpen}
        onClose={() => setDriverModalOpen(false)}
        onEnterDashboard={handleEnterDriverDashboard}
      />
    </div>
  );
}

export default App;
