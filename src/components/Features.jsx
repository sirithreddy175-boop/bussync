import { Bus, Clock, MapPin, RefreshCw } from 'lucide-react';
import './Features.css';

const FEATURES = [
  {
    icon: MapPin,
    title: 'Live Location Tracking',
    description:
      'View active campus shuttles along their assigned routes so you always know where your bus is before heading to the stop.',
  },
  {
    icon: RefreshCw,
    title: 'Real-time Updates',
    description:
      'Stay informed with up-to-date route status, stop progress, and service notices whenever campus transit schedules shift.',
  },
  {
    icon: Bus,
    title: 'Easy Bus Access',
    description:
      'Switch between campus loops and express shuttles in seconds from any desktop or mobile browser—no extra setup required.',
  },
  {
    icon: Clock,
    title: 'Arrival Information',
    description:
      'Check clear stop-by-stop schedules and estimated arrival windows to plan your commute between classes and residence halls.',
  },
];

function Features() {
  return (
    <section id="about" className="features-section">
      <div className="container">
        <div className="features-header">
          <span className="features-eyebrow">Built for Campus Commuters</span>
          <h2 className="section-title">
            Everything you need for predictable campus transit
          </h2>
          <p className="section-subtitle">
            BusSync brings clarity to daily college transportation with a
            focused interface designed for students, faculty, and drivers.
          </p>
        </div>

        <div className="features-grid">
          {FEATURES.map((feature) => {
            const Icon = feature.icon;
            return (
              <article key={feature.title} className="feature-card">
                <div className="feature-icon-wrap" aria-hidden="true">
                  <Icon size={20} strokeWidth={2} />
                </div>
                <h3 className="feature-title">{feature.title}</h3>
                <p className="feature-description">{feature.description}</p>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}

export default Features;

