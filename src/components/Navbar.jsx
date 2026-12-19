import { useState } from 'react';
import { Bus, Menu, X } from 'lucide-react';
import './Navbar.css';

function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false);

  const handleLinkClick = () => {
    setMenuOpen(false);
  };

  return (
    <header className="navbar">
      <div className="container navbar-inner">
        <a href="#home" className="navbar-brand">
          <span className="brand-icon" aria-hidden="true">
            <Bus size={18} strokeWidth={2.2} />
          </span>
          <span className="brand-name">BusSync</span>
        </a>

        <nav className="navbar-links" aria-label="Main navigation">
          <a href="#home" className="nav-link">
            Home
          </a>
          <a href="#track" className="nav-link">
            Track Bus
          </a>
          <a href="#about" className="nav-link">
            About
          </a>
        </nav>

        <div className="navbar-actions">
          <div className="status-pill" title="Frontend preview mode">
            <span className="status-dot" aria-hidden="true" />
            <span>Preview Mode</span>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            onClick={() => setMenuOpen((prev) => !prev)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
          >
            {menuOpen ? <X size={20} /> : <Menu size={20} />}
          </button>
        </div>
      </div>

      {menuOpen && (
        <div className="mobile-menu">
          <div className="container mobile-menu-inner">
            <a href="#home" className="mobile-nav-link" onClick={handleLinkClick}>
              Home
            </a>
            <a href="#track" className="mobile-nav-link" onClick={handleLinkClick}>
              Track Bus
            </a>
            <a href="#about" className="mobile-nav-link" onClick={handleLinkClick}>
              About
            </a>
          </div>
        </div>
      )}
    </header>
  );
}

export default Navbar;

