import SectionHeading from '../components/SectionHeading.jsx';

const rewards = [
    [
        '✧',
        'Curious mind',
        'Complete 10 daily videos with your groups.',
        '6 / 10 completed',
        60
    ],
    [
        '♧',
        'Better together',
        'Help your group reach its weekly watch goal.',
        '6 / 8 members watched',
        75
    ],
    [
        '✓',
        'Steady steps',
        'Complete daily tasks consistently.',
        '4 / 7 days',
        57
    ]
];

export default function RewardsPage() {
    return (
        <>
            <SectionHeading
                title="Rewards"
                subtitle="Celebrate consistency, curiosity and shared progress."
            />

            <div className="fc-rewards-grid">
                {rewards.map(([icon, title, desc, progress, pct]) => (
                    <article
                        className="fc-panel fc-reward"
                        key={title}
                    >
                        <span className="fc-reward-icon">
                            {icon}
                        </span>

                        <span className="fc-overline">
                            MILESTONE
                        </span>

                        <h3>
                            {title}
                        </h3>

                        <p>
                            {desc}
                        </p>

                        <b>
                            {progress}
                        </b>

                        <div className="fc-progress">
                            <span
                                style={{
                                    width: `${pct}%`
                                }}
                            />
                        </div>
                    </article>
                ))}
            </div>
        </>
    );
}