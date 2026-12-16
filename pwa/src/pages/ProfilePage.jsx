
import { useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { profile as sampleProfile, groups } from '../data/sampleData.js';

export default function ProfilePage() {
    const { user, profile, signOut } = useAuth();
    const [signOutError, setSignOutError] = useState('');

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

    async function handleSignOut() {
        setSignOutError('');

        const { error } = await signOut();

        if (error) {
            setSignOutError(error.message);
        }
    }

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
                        <b>{sampleProfile.videosWatched}</b>
                        Videos watched
                    </span>

                    <span>
                        <b>{sampleProfile.focusedHours}h</b>
                        Focused time
                    </span>

                    <span>
                        <b>{groups.length}</b>
                        Groups
                    </span>
                </div>

                <div className="fc-profile-settings">
                    <h3>Account settings</h3>

                    <div className="fc-profile-setting">
                        <span>Daily video limit</span>
                        <b>{profile?.daily_video_limit ?? 'Not set'}</b>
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
                    Account settings are loaded from Supabase.
                    Activity statistics are demonstration data for now.
                </p>

                <button
                    className="fc-button fc-logout-button"
                    onClick={handleSignOut}
                >
                    Log out
                </button>

                {signOutError && (
                    <p className="fc-login-error">{signOutError}</p>
                )}
            </section>
        </div>
    );
}
