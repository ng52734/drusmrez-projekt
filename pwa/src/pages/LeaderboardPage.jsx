
import SectionHeading from '../components/SectionHeading.jsx';
import { leaderboard as initialLeaderboard } from '../data/sampleData.js';
import { useAuth } from '../auth/AuthProvider.jsx';

export default function LeaderboardPage() {
    const { user } = useAuth();

    const displayName =
        user?.user_metadata?.full_name ||
        user?.user_metadata?.name ||
        user?.email?.split('@')[0] ||
        'You';

    const people = initialLeaderboard
        .map(person => {
            if (person.name === 'Alex') {
                return {
                    ...person,
                    name: displayName,
                    isYou: true
                };
            }

            return {
                ...person,
                isYou: false
            };
        })
        .sort((a, b) => b.points - a.points);

    const yourPosition = people.findIndex(person => person.isYou) + 1;

    return (
        <div className="fc-narrow">
            <SectionHeading
                title="Leaderboard"
                subtitle="A little recognition for showing up."
            />

            <div className="fc-panel">
                {people.map((person, i) => (
                    <div
                        className={`fc-leader-row ${person.isYou ? 'you' : ''}`}
                        key={person.id}
                    >
                        <span className="fc-rank">
                            {String(i + 1).padStart(2, '0')}
                        </span>

                        <span className="fc-avatar avatar-blue">
                            {person.isYou
                                ? displayName.charAt(0).toUpperCase()
                                : person.avatar}
                        </span>

                        <b>
                            {person.name}
                            {person.isYou ? ' · You' : ''}
                        </b>

                        <strong>
                            {person.points} pts
                        </strong>
                    </div>
                ))}
            </div>

            {yourPosition === 1 ? (
                <p className="fc-footnote">
                    You're currently at the top of the leaderboard. Great work!
                </p>
            ) : (
                <p className="fc-footnote">
                    You're currently in position {yourPosition} of {people.length}.
                    Keep making progress!
                </p>
            )}

            <p className="fc-footnote">
                Rankings currently use demonstration points.
            </p>
        </div>
    );
}
