
import SectionHeading from '../components/SectionHeading.jsx';
import GroupCard from '../components/GroupCard.jsx';
import TaskList from '../components/TaskList.jsx';
import DailyVideoCard from '../components/DailyVideoCard.jsx';
import WeeklyStats from '../components/WeeklyStats.jsx';

export default function HomePage({
    displayName = 'there',
    stats,
    video,
    videoState,
    groups,
    tasks,
    onOpenGroup,
    onNavigate,
    onWatch
}) {
    return (
        <>
            <SectionHeading
                title={`Welcome back, ${displayName}`}
                subtitle="Here's what's happening in your Focus Club today."
            />

            {videoState === 'loading' ? (
                <section className="fc-panel">
                    <p>Finding a video for you...</p>
                </section>
            ) : videoState === 'ready' && video ? (
                <DailyVideoCard video={video} onWatch={onWatch} />
            ) : videoState === 'no-groups' ? (
                <section className="fc-panel">
                    <h3>Find your first group</h3>
                    <p>Join or create a group to discover daily videos together.</p>
                    <button
                        className="fc-button"
                        onClick={() => onNavigate('groups')}
                    >
                        Explore groups →
                    </button>
                </section>
            ) : videoState === 'all-complete' ? (
                <section className="fc-panel">
                    <h3>You're all caught up!</h3>
                    <p>You've completed all today's group videos. Check back tomorrow for new picks.</p>
                </section>
            ) : videoState === 'no-video' ? (
                <section className="fc-panel">
                    <h3>Waiting for today's pick</h3>
                    <p>Your group curator hasn't submitted today's video yet.</p>
                </section>
            ) : (
                <section className="fc-panel">
                    <p>We couldn't load today's video. Please try again later.</p>
                </section>
            )}

            <section className="fc-section">
                <SectionHeading
                    title="Your groups"
                    action="View all"
                    onAction={() => onNavigate('groups')}
                />

                <div className="fc-groups-grid">
                    {groups.map(g => (
                        <GroupCard
                            key={g.id}
                            group={g}
                            onOpen={onOpenGroup}
                        />
                    ))}
                </div>
            </section>

            <div className="fc-bottom-grid">
                <section className="fc-section">
                    <SectionHeading
                        title="Daily tasks"
                        subtitle="Updated automatically as you participate"
                        action="See all"
                        onAction={() => onNavigate('tasks')}
                    />

                    <TaskList tasks={tasks} compact />
                </section>

                <WeeklyStats stats={stats} />
            </div>
        </>
    );
}
