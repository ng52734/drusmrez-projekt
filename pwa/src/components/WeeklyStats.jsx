import SectionHeading from './SectionHeading.jsx';

export default function WeeklyStats({ stats }) {
    return (
        <section className="fc-section">
            <SectionHeading
                title="Your week"
                subtitle="Last 7 days · Group videos and ScrollGuard"
            />

            {stats === undefined ? (
                <p role="status">Loading your week...</p>
            ) : stats === null ? (
                <p role="alert">Couldn't load your activity. Retrying shortly.</p>
            ) : (
                <>
                    <div className="fc-stats-grid">
                        <div>
                            <b>{stats.watchedTime}</b>
                            <span>Watch time</span>
                        </div>
                        <div>
                            <b>{stats.videosWatched}</b>
                            <span>Videos watched</span>
                        </div>
                        <div>
                            <b>{stats.currentStreak} {stats.currentStreak === 1 ? 'day' : 'days'}</b>
                            <span>Current streak</span>
                        </div>
                    </div>
                    <p className="fc-footnote">
                        Each completed group video and each Short or Reel opened in
                        ScrollGuard counts once. Your streak counts consecutive active days.
                    </p>
                </>
            )}
        </section>
    );
}
