import { Bus } from 'lucide-react';
import './Footer.css';

const CURRENT_YEAR = new Date().getFullYear();

function Footer({ onOpenDriverAccess }) {
  return (
    <footer className="footer">
      <div className="container footer-inner">
        <div className="footer-brand-block">
          <a href="#home" className="footer-brand">
            <span className="footer-brand-icon" aria-hidden="true">
              <Bus size={16} strokeWidth={2.2} />
            </span>
            <span className="footer-brand-name">BusSync</span>
          </a>
          <p className="footer-tagline">
            College transportation tracking platform
          </p>
        </div>

        <nav className="footer-links" aria-label="Footer navigation">
          <a href="#home">Home</a>
          <a href="#track">Track Bus</a>
          <a href="#about">About</a>
          <button
            type="button"
            className="footer-link-btn"
            onClick={onOpenDriverAccess}
          >
            Driver Access
          </button>
        </nav>
      </div>

      <div className="container footer-bottom">
        <p>© {CURRENT_YEAR} BusSync. Frontend interface preview.</p>
      </div>
    </footer>
  );
}

export default Footer;
