
import { useEffect, useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { profile as sampleProfile, groups } from '../data/sampleData.js';
import { supabase } from '../lib/supabase.js';

export default function ProfilePage() {
    const { user, profile, signOut } = useAuth();

    const [signOutError, setSignOutError] = useState('');
    const [username, setUsername] = useState('');
    const [savingUsername, setSavingUsername] = useState(false);
    const [usernameMessage, setUsernameMessage] = useState('');
    const [usernameError, setUsernameError] = useState('');

    useEffect(() => {
        setUsername(profile?.username || '');
    }, [profile]);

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

    async function handleSaveUsername(event) {
        event.preventDefault();

        setUsernameError('');
        setUsernameMessage('');

        const cleanUsername = username
            .trim()
            .replace(/^@/, '')
            .toLowerCase();

        if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
            setUsernameError(
                'Username must be 3–20 characters and contain only letters, numbers, and underscores.'
            );
            return;
        }

        setSavingUsername(true);

        try {
            const { error } = await supabase
                .from('profiles')
                .update({ username: cleanUsername })
                .eq('id', user.id);

            if (error) {
                if (error.code === '23505') {
                    throw new Error('That username is already taken. Please choose another.');
                }

                throw error;
            }

            setUsername(cleanUsername);
            setUsernameMessage('Your username has been saved!');
        } catch (error) {
            setUsernameError(error.message || 'Could not save username.');
        } finally {
            setSavingUsername(false);
        }
    }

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

                <p className="fc-profile-username">
                    @{username || 'Choose a username'}
                </p>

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
                    <h3>Choose your username</h3>

                    <form onSubmit={handleSaveUsername}>
                        <div className="fc-username-field">
                            <label htmlFor="profile-username">
                                Username
                            </label>

                            <div className="fc-username-input">
                                <span>@</span>
                                <input
                                    id="profile-username"
                                    type="text"
                                    value={username}
                                    onChange={event => {
                                        setUsername(event.target.value);
                                        setUsernameMessage('');
                                        setUsernameError('');
                                    }}
                                    placeholder="yourusername"
                                    maxLength={20}
                                    autoComplete="username"
                                />
                            </div>

                            <small>
                                3–20 characters. Letters, numbers, and underscores only.
                            </small>
                        </div>

                        <button
                            type="submit"
                            className="fc-button"
                            disabled={savingUsername}
                        >
                            {savingUsername ? 'Saving...' : 'Save username'}
                        </button>

                        {usernameMessage && (
                            <p className="fc-success-message">
                                {usernameMessage}
                            </p>
                        )}

                        {usernameError && (
                            <p className="fc-login-error">
                                {usernameError}
                            </p>
                        )}
                    </form>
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
