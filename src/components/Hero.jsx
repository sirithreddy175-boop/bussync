import { ArrowRight, KeyRound } from 'lucide-react';
import './Hero.css';

function Hero({ onTrackBus, onOpenDriverAccess }) {
  return (
    <section id="home" className="hero">
      <div className="container hero-inner">
        <div className="hero-badge">College Transportation Platform</div>

        <h1 className="hero-title">Your Bus. Your Time. Your Journey.</h1>

        <p className="hero-subtitle">
          BusSync gives students and campus commuters a single, reliable place to
          check active shuttle routes, view stop schedules, and monitor arrival
          status across campus—without the guesswork.
        </p>

        <div className="hero-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={onTrackBus}
          >
            <span>Track Your Bus</span>
            <ArrowRight size={17} aria-hidden="true" />
          </button>

          <button
            type="button"
            className="btn btn-secondary"
            onClick={onOpenDriverAccess}
          >
            <KeyRound size={16} aria-hidden="true" />
            <span>Driver Access</span>
          </button>
        </div>
      </div>
    </section>
  );
}

export default Hero;

