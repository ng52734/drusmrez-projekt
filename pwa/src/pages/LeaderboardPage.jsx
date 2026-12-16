import SectionHeading from '../components/SectionHeading.jsx';

const people = [
    ['Maya Chen', 420, 'M'],
    ['Leo Martin', 385, 'L'],
    ['Alex Morgan', 340, 'A'],
    ['Sam Rivera', 310, 'S']
];

export default function LeaderboardPage() {
    return (
        <div className="fc-narrow">
            <SectionHeading
                title="Leaderboard"
                subtitle="A little recognition for showing up."
            />

            <div className="fc-panel">
                {people.map(([name, points, initial], i) => (
                    <div
                        className={`fc-leader-row ${name === 'Alex Morgan' ? 'you' : ''}`}
                        key={name}
                    >
                        <span className="fc-rank">
                            {String(i + 1).padStart(2, '0')}
                        </span>

                        <span className="fc-avatar avatar-blue">
                            {initial}
                        </span>

                        <b>
                            {name}
                            {name === 'Alex Morgan' ? ' · You' : ''}
                        </b>

                        <strong>
                            {points} pts
                        </strong>
                    </div>
                ))}
            </div>

            <p className="fc-footnote">
                Sample points for layout preview only.
            </p>
        </div>
    );
}