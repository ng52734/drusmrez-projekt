
const items = [
    ['home', 'Home', '⌂'],
    ['groups', 'My Groups', '♧'],
    ['video', 'Daily Video', '▷'],
    ['tasks', 'Daily Tasks', '✓'],
    ['leaderboard', 'Leaderboard', '▥'],
    ['rewards', 'Rewards', '✧'],
    ['profile', 'My Profile', '○']
];

export default function Sidebar({
    activePage,
    onNavigate,
    displayName = 'User',
    avatarUrl
}) {
    return (
        <aside className="fc-sidebar">
            <div className="fc-brand">
                <span className="fc-brand-mark">
                    F
                </span>
                <span>Focus club</span>
            </div>

            <span className="fc-nav-label">
                MENU
            </span>

            <nav>
                {items.map(([id, label, icon]) => (
                    <button
                        key={id}
                        className={`fc-nav-item ${activePage === id ? 'active' : ''}`}
                        onClick={() => onNavigate(id)}
                    >
                        <span className="fc-nav-icon">
                            {icon}
                        </span>
                        {label}
                    </button>
                ))}
            </nav>

            <div className="fc-sidebar-note">
                <b>
                    A little progress,
                    <br />
                    every day.
                </b>

                <span>
                    Small steps add up.
                </span>
            </div>

            <button
                className="fc-sidebar-profile"
                onClick={() => onNavigate('profile')}
            >
                <span className="fc-avatar avatar-lilac">
                    {avatarUrl ? (
                        <img src={avatarUrl} alt="Profile" />
                    ) : (
                        displayName.charAt(0).toUpperCase()
                    )}
                </span>

                <span>
                    <b>{displayName}</b>
                    <small>Member</small>
                </span>
            </button>
        </aside>
    );
}
