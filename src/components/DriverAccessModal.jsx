import { useEffect, useState } from 'react';
import { AlertCircle, KeyRound, Loader2, X } from 'lucide-react';
import { supabase } from '../lib/supabase';
import './DriverAccessModal.css';

function DriverAccessModal({ isOpen, onClose, onEnterDashboard }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (event) => {
      if (event.key === 'Escape' && !loading) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, loading, onClose]);

  if (!isOpen) {
    return null;
  }

  const handleClose = () => {
    if (loading) return;
    setErrorMessage('');
    onClose();
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    setErrorMessage('');
    setLoading(true);

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });

      if (error) {
        setErrorMessage(error.message || 'Invalid email or password.');
        setLoading(false);
        return;
      }

      setPassword('');
      setLoading(false);
      onEnterDashboard(data.session);
      onClose();
    } catch (err) {
      setErrorMessage(err.message || 'Unable to sign in right now.');
      setLoading(false);
    }
  };

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-labelledby="driver-access-title"
      onClick={handleClose}
    >
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-header">
          <div className="modal-title-group">
            <span className="modal-icon" aria-hidden="true">
              <KeyRound size={18} />
            </span>
            <div>
              <h2 id="driver-access-title">Driver Sign In</h2>
              <p className="modal-subtitle">
                Authorized campus shuttle operators only
              </p>
            </div>
          </div>

          <button
            type="button"
            className="modal-close-btn"
            onClick={handleClose}
            aria-label="Close driver access dialog"
            disabled={loading}
          >
            <X size={18} />
          </button>
        </div>

        {errorMessage ? (
          <div className="modal-error-banner" role="alert">
            <AlertCircle size={16} aria-hidden="true" />
            <span>{errorMessage}</span>
          </div>
        ) : (
          <div className="modal-info-banner">
            <AlertCircle size={16} aria-hidden="true" />
            <span>
              Sign in with the driver account credentials provided by your
              administrator.
            </span>
          </div>
        )}

        <form className="driver-form" onSubmit={handleSubmit}>
          <div className="form-field">
            <label htmlFor="driver-email">Email</label>
            <input
              id="driver-email"
              type="email"
              placeholder="driver@college.edu"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="email"
              disabled={loading}
              required
            />
          </div>

          <div className="form-field">
            <label htmlFor="driver-password">Password</label>
            <input
              id="driver-password"
              type="password"
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
              disabled={loading}
              required
            />
          </div>

          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-secondary"
              onClick={handleClose}
              disabled={loading}
            >
              Cancel
            </button>
            <button
              type="submit"
              className="btn btn-primary"
              disabled={loading}
            >
              {loading ? (
                <>
                  <Loader2 size={16} className="modal-spin" aria-hidden="true" />
                  <span>Signing in...</span>
                </>
              ) : (
                <span>Sign In</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export default DriverAccessModal;
