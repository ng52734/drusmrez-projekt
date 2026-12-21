
import SectionHeading from '../components/SectionHeading.jsx';
import { rewards } from '../data/sampleData.js';

export default function RewardsPage({ points }) {
    return (
        <>
            <SectionHeading
                title="Rewards"
                subtitle="Celebrate consistency, curiosity and shared progress."
            />

            <div className="fc-panel" style={{ marginBottom: 24 }}>
                <span className="fc-overline">YOUR POINTS BALANCE</span>
            <h2 style={{
                margin: '8px 0',
                color: 'var(--fc-text)',
                fontWeight: 600
            }}>
                {points === undefined ? 'Loading points...' : points === null
                    ? 'Points unavailable' : `${points.toLocaleString()} points`}
            </h2>
                <p className="fc-footnote">
                    Earn points by completing your daily tasks.
                </p>
            </div>

            <div className="fc-rewards-grid">
                {rewards.map(reward => {
                    const percentage = Math.min(
                        100,
                        Math.round((reward.progress / reward.goal) * 100)
                    );

                    return (
                        <article
                            className={`fc-panel fc-reward ${reward.unlocked ? 'unlocked' : 'locked'}`}
                            key={reward.id}
                        >
                            <span className="fc-reward-icon">
                                {reward.icon}
                            </span>

                            <span className="fc-overline">
                                {reward.unlocked ? 'UNLOCKED' : 'MILESTONE'}
                            </span>

                            <h3>{reward.title}</h3>

                            <p>{reward.description}</p>

                            <div className="fc-reward-points">
                                <b>{reward.points} points</b>
                                <span>
                                    {reward.unlocked ? 'Reward earned' : 'Locked'}
                                </span>
                            </div>

                            <b className="fc-reward-progress-label">
                                {reward.progress} / {reward.goal} completed
                            </b>

                            <div className="fc-progress">
                                <span style={{ width: `${percentage}%` }} />
                            </div>
                        </article>
                    );
                })}
            </div>
        </>
    );
}
