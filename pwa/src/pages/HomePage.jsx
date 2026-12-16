
import SectionHeading from '../components/SectionHeading.jsx';
import GroupCard from '../components/GroupCard.jsx';
import TaskList from '../components/TaskList.jsx';
import DailyVideoCard from '../components/DailyVideoCard.jsx';

export default function HomePage({
    displayName = 'there',
    stats,
    video,
    groups,
    tasks,
    onToggleTask,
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

            <DailyVideoCard video={video} onWatch={onWatch} />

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
                        subtitle="A few small actions for today"
                        action="See all"
                        onAction={() => onNavigate('tasks')}
                    />

                    <TaskList
                        tasks={tasks}
                        onToggle={onToggleTask}
                        compact
                    />
                </section>

                <section className="fc-section">
                    <SectionHeading
                        title="Your week"
                        subtitle="A quick look at your progress"
                    />

                    <div className="fc-stats-grid">
                        <div>
                            <b>{stats.focusedHours}h</b>
                            <span>Focused time</span>
                        </div>

                        <div>
                            <b>{stats.videosWatched}</b>
                            <span>Videos watched</span>
                        </div>

                        <div>
                            <b>{stats.currentStreak} days</b>
                            <span>Current streak</span>
                        </div>
                    </div>

                    <p className="fc-footnote">
                        A good day is built one choice at a time.
                    </p>
                </section>
            </div>
        </>
    );
}
