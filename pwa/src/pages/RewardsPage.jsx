
import SectionHeading from '../components/SectionHeading.jsx';
import { rewards } from '../data/sampleData.js';

export default function RewardsPage() {
    return (
        <>
            <SectionHeading
                title="Rewards"
                subtitle="Celebrate consistency, curiosity and shared progress."
            />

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
