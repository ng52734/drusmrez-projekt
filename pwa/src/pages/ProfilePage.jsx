
import { useEffect, useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { supabase } from '../lib/supabase.js';

export default function ProfilePage() {
    const { user, profile, signOut, refreshProfile } = useAuth();

    const [signOutError, setSignOutError] = useState('');
    const [username, setUsername] = useState('');
    const [savingUsername, setSavingUsername] = useState(false);
    const [usernameMessage, setUsernameMessage] = useState('');
    const [usernameError, setUsernameError] = useState('');
    const [displayNameInput, setDisplayNameInput] = useState('');
    const [bio, setBio] = useState('');
    const [savingProfile, setSavingProfile] = useState(false);
    const [profileMessage, setProfileMessage] = useState('');
    const [profileError, setProfileError] = useState('');
    const [stats, setStats] = useState({
    videosWatched: 0,
    focusedSeconds: 0,
    groupsCount: 0
    });
    const [statsLoading, setStatsLoading] = useState(true);

    useEffect(() => {
        setUsername(profile?.username || '');
    }, [profile]);

    useEffect(() => {
        setDisplayNameInput(profile?.display_name || '');
        setBio(profile?.bio || '');
    }, [profile]);

    useEffect(() => {
        let cancelled = false;

        async function loadStats() {
            if (!user?.id) return;

            setStatsLoading(true);

            try {
                const [usageResult, groupsResult] = await Promise.all([
                    supabase
                        .from('daily_usage')
                        .select('videos_watched, seconds_watched')
                        .eq('user_id', user.id),

                    supabase
                        .from('group_members')
                        .select('id', { count: 'exact', head: true })
                        .eq('user_id', user.id)
                ]);

                if (usageResult.error) throw usageResult.error;
                if (groupsResult.error) throw groupsResult.error;

                const totals = (usageResult.data || []).reduce(
                    (result, day) => ({
                        videosWatched: result.videosWatched + (day.videos_watched || 0),
                        focusedSeconds: result.focusedSeconds + (day.seconds_watched || 0)
                    }),
                    { videosWatched: 0, focusedSeconds: 0 }
                );

                if (!cancelled) {
                    setStats({
                        ...totals,
                        groupsCount: groupsResult.count || 0
                    });
                }
            } catch (error) {
                console.error('Could not load profile statistics:', error);
            } finally {
                if (!cancelled) setStatsLoading(false);
            }
        }

        loadStats();

        return () => {
            cancelled = true;
        };
    }, [user?.id]);

    const displayName =
        profile?.display_name ||
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'User';

    const avatarUrl =
        profile?.avatar_url ||
        user?.user_metadata?.avatar_url;

    const memberSince = user?.created_at
        ? new Date(user.created_at).toLocaleDateString(undefined, {
            month: 'long',
            year: 'numeric'
        })
        : 'Recently';

    async function handleSaveProfile(event) {
        event.preventDefault();

        setProfileError('');
        setProfileMessage('');

        const cleanName = displayNameInput.trim();

        if (!cleanName) {
            setProfileError('Please enter a display name.');
            return;
        }

        setSavingProfile(true);

        try {
            const { error } = await supabase
                .from('profiles')
                .update({
                    display_name: cleanName,
                    bio: bio.trim()
                })
                .eq('id', user.id);

            if (error) throw error;

            await refreshProfile();
            setProfileMessage('Your profile has been saved!');
        } catch (error) {
            setProfileError(error.message || 'Could not save your profile.');
        } finally {
            setSavingProfile(false);
        }
    }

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
            await refreshProfile();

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
                        <b>{statsLoading ? '...' : stats.videosWatched}</b>
                        Videos watched
                    </span>

                    <span>
                        <b>
                            {statsLoading
                                ? '...'
                                : (stats.focusedSeconds / 3600).toFixed(1) + 'h'}
                        </b>
                        Focused time
                    </span>

                    <span>
                        <b>{statsLoading ? '...' : stats.groupsCount}</b>
                        Groups
                    </span>
                </div>
                <div className="fc-profile-settings">
                    <h3>Edit your profile</h3>

                    <form onSubmit={handleSaveProfile}>
                        <div className="fc-username-field">
                            <label htmlFor="profile-display-name">
                                Display name
                            </label>

                            <input
                                id="profile-display-name"
                                type="text"
                                value={displayNameInput}
                                onChange={event => {
                                    setDisplayNameInput(event.target.value);
                                    setProfileMessage('');
                                    setProfileError('');
                                }}
                                placeholder="Your name"
                                maxLength={50}
                            />
                        </div>

                        <div className="fc-username-field">
                            <label htmlFor="profile-bio">About me</label>

                            <textarea
                                id="profile-bio"
                                value={bio}
                                onChange={event => {
                                    setBio(event.target.value);
                                    setProfileMessage('');
                                    setProfileError('');
                                }}
                                placeholder="Tell your group a little about yourself..."
                                maxLength={200}
                                rows={3}
                            />
                        </div>

                        <button
                            type="submit"
                            className="fc-button"
                            disabled={savingProfile}
                        >
                            {savingProfile ? 'Saving...' : 'Save profile'}
                        </button>

                        {profileMessage && (
                            <p className="fc-success-message">{profileMessage}</p>
                        )}

                        {profileError && (
                            <p className="fc-login-error">{profileError}</p>
                        )}
                    </form>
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
                    Your activity statistics are calculated from your recorded usage.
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
