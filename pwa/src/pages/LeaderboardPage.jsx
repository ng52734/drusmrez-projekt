
import { useEffect, useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import { useAuth } from '../auth/AuthProvider.jsx';
import { supabase } from '../lib/supabase.js';

export default function LeaderboardPage({
    groups = [],
    groupsLoading = false
}) {
    const { user } = useAuth();

    const [selectedGroupId, setSelectedGroupId] = useState('');
    const [people, setPeople] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');

    // Select the first available group automatically
    useEffect(() => {
        if (groups.length === 0) {
            setSelectedGroupId('');
            return;
        }

        const groupStillExists = groups.some(
            group => group.id === selectedGroupId
        );

        if (!groupStillExists) {
            setSelectedGroupId(groups[0].id);
        }
    }, [groups, selectedGroupId]);


    // Load and periodically refresh the selected group's leaderboard
    useEffect(() => {
        let cancelled = false;
        let firstLoad = true;

        async function loadLeaderboard() {
            if (!selectedGroupId || !user?.id) {
                setPeople([]);
                setLoading(false);
                return;
            }

            if (firstLoad) {
                setLoading(true);
            }

            setError('');

            try {
                const { data, error } = await supabase.rpc(
                    'get_group_leaderboard',
                    {
                        p_group_id: selectedGroupId
                    }
                );

                if (error) throw error;

                if (!cancelled) {
                    setPeople(data || []);
                }
            } catch (error) {
                console.error('Leaderboard loading error:', error);

                if (!cancelled) {
                    setError(
                        error.message || 'Could not load the leaderboard.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoading(false);
                    firstLoad = false;
                }
            }
        }

        loadLeaderboard();

        const interval = setInterval(() => {
            loadLeaderboard();
        }, 15000);

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [selectedGroupId, user?.id]);


    const yourPosition = people.findIndex(
        person => person.user_id === user?.id
    ) + 1;

    const selectedGroup = groups.find(
        group => group.id === selectedGroupId
    );

    return (
        <div className="fc-narrow">
            <SectionHeading
                title="Leaderboard"
                subtitle="A little recognition for showing up."
            />

            {groupsLoading ? (
                <p>Loading your groups...</p>
            ) : groups.length === 0 ? (
                <div className="fc-panel">
                    <p>You haven't joined a group yet.</p>
                    <p className="fc-footnote">
                        Join or create a group to see its leaderboard.
                    </p>
                </div>
            ) : (
                <>
                    <div className="fc-panel" style={{ marginBottom: 20 }}>
                        <label
                            htmlFor="leaderboard-group"
                            className="fc-overline"
                        >
                            SELECT GROUP
                        </label>

                        <select
                            id="leaderboard-group"
                            value={selectedGroupId}
                            onChange={event =>
                                setSelectedGroupId(event.target.value)
                            }
                            className="fc-input"
                            style={{
                                width: '100%',
                                marginTop: 10
                            }}
                        >
                            {groups.map(group => (
                                <option key={group.id} value={group.id}>
                                    {group.name}
                                </option>
                            ))}
                        </select>
                    </div>

                    {loading ? (
                        <p>Loading leaderboard...</p>
                    ) : error ? (
                        <p className="fc-login-error">{error}</p>
                    ) : people.length === 0 ? (
                        <div className="fc-panel">
                            <p>No leaderboard members found.</p>
                        </div>
                    ) : (
                        <>
                            <div className="fc-panel">
                                {people.map((person, i) => {
                                    const isYou =
                                        person.user_id === user?.id;

                                    const name =
                                        person.display_name || 'Member';

                                    return (
                                        <div
                                            className={`fc-leader-row ${
                                                isYou ? 'you' : ''
                                            }`}
                                            key={person.user_id}
                                        >
                                            <span className="fc-rank">
                                                {String(i + 1).padStart(2, '0')}
                                            </span>

                                            <span className="fc-avatar avatar-blue">
                                                {person.avatar_url ? (
                                                    <img
                                                        src={person.avatar_url}
                                                        alt=""
                                                    />
                                                ) : (
                                                    name.charAt(0).toUpperCase()
                                                )}
                                            </span>

                                            <div>
                                                <b>
                                                    {name}
                                                    {isYou ? ' · You' : ''}
                                                </b>

                                                <small style={{
                                                    display: 'block',
                                                    color: 'var(--fc-muted)'
                                                }}>
                                                    {person.completed_tasks} tasks completed
                                                </small>
                                            </div>

                                            <strong>
                                                {Number(person.points).toLocaleString()} pts
                                            </strong>
                                        </div>
                                    );
                                })}
                            </div>

                            {yourPosition > 0 && (
                                <p className="fc-footnote">
                                    {yourPosition === 1
                                        ? `You're currently at the top of ${selectedGroup?.name || 'the leaderboard'}!`
                                        : `You're currently in position ${yourPosition} of ${people.length}. Keep making progress!`
                                    }
                                </p>
                            )}
                        </>
                    )}
                </>
            )}
        </div>
    );
}
