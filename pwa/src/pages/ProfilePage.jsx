
import SectionHeading from '../components/SectionHeading.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';

export default function ProfilePage() {
    const { user, profile } = useAuth();

    const displayName =
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'User';

    const avatarUrl = user?.user_metadata?.avatar_url;

    const memberSince = user?.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric'
        })
        : 'Recently';

    return (
        <div className="fc-narrow">
            <SectionHeading
                title="My Profile"
                subtitle="Your Focus Club space."
            />

            <section className="fc-panel fc-profile-card">
                <span className="fc-profile-avatar">
                    {avatarUrl ? (
                        <img src={avatarUrl} alt="Profile" />
                    ) : (
                        displayName.charAt(0).toUpperCase()
                    )}
                </span>

                <h2>{displayName}</h2>

                <p>{user?.email}</p>

                <p>Member since {memberSince}</p>

                <div className="fc-profile-stats">
                    <span>
                        <b>12</b>
                        Videos watched
                    </span>

                    <span>
                        <b>4.5h</b>
                        Focused time
                    </span>

                    <span>
                        <b>3</b>
                        Groups
                    </span>
                </div>

                <div className="fc-profile-settings">
                    <h3>Account settings</h3>

                    <div className="fc-profile-setting">
                        <span>Daily video limit</span>
                        <b>
                            {profile?.daily_video_limit ?? 'Not set'}
                        </b>
                    </div>

                    <div className="fc-profile-setting">
                        <span>Daily time limit</span>
                        <b>
                            {profile?.daily_time_limit_sec != null
                                ? `${Math.round(profile.daily_time_limit_sec / 60)} minutes`
                                : 'Not set'}
                        </b>
                    </div>

                    <div className="fc-profile-setting">
                        <span>Consent</span>
                        <b>
                            {profile?.consent_given ? 'Given' : 'Not given'}
                        </b>
                    </div>
                </div>

                <p className="fc-footnote">
                    Your account settings are loaded from Supabase.
                    Activity statistics are sample data for now.
                </p>
            </section>
        </div>
    );
}
