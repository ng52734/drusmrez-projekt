export default function RewardBalance({ points, loading, error }) {
    // Keep the last confirmed balance visible during a background refresh.
    const balance = points != null
        ? `${points.toLocaleString()} points`
        : loading && !error ? 'Loading points...' : 'Points unavailable';

    return (
        <div className="fc-panel" style={{ marginBottom: 24 }}>
            <span className="fc-overline">YOUR POINTS BALANCE</span>
            <h2 style={{ margin: '8px 0', color: 'var(--fc-text)', fontWeight: 600 }}>
                {balance}
            </h2>
            <p className="fc-footnote">
                Includes daily task points and permanent group challenge rewards.
            </p>
        </div>
    );
}
