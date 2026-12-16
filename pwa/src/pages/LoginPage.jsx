
export default function LoginPage({
  onGoogleSignIn,
  loading,
  error
}) {
  return (
    <div className="fc-login-screen">
      <div className="fc-login-card">
        <div className="fc-login-logo">FC</div>

        <h1>Welcome to Focus Club</h1>

        <p>
          Watch with intention. Grow together.
        </p>

        <button
          className="fc-login-button"
          onClick={onGoogleSignIn}
          disabled={loading}
        >
          {loading ? 'Connecting...' : 'Continue with Google'}
        </button>

        {error && (
          <p className="fc-login-error">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
