
import { useEffect, useRef, useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import GroupCard from '../components/GroupCard.jsx';
import TaskList from '../components/TaskList.jsx';
import DailyVideoCard from '../components/DailyVideoCard.jsx';
import WeeklyStats from '../components/WeeklyStats.jsx';

export default function HomePage({
    displayName = 'there',
    stats,
    video,
    videos = [],
    videoState,
    groups,
    tasks,
    onOpenGroup,
    onNavigate,
    onWatch
}) {
    const [activeIndex, setActiveIndex] = useState(0);
    const carouselRef = useRef(null);
    const pauseUntilRef = useRef(0);
    const interactionActiveRef = useRef(false);
    const lastWheelAtRef = useRef(0);

    const videoList = videos.length
        ? videos
        : video
            ? [video]
            : [];

    const safeIndex = Math.min(
        activeIndex,
        Math.max(0, videoList.length - 1)
    );

    const selectedVideo = videoList[safeIndex];

    // Keep the selected index valid if the available groups change.
    useEffect(() => {
        setActiveIndex(current =>
            Math.min(current, Math.max(0, videoList.length - 1))
        );
    }, [videoList.length]);

    // Automatically advance every 30 seconds.
    useEffect(() => {
        if (videoList.length <= 1) return;

        const timer = setInterval(() => {
            if (interactionActiveRef.current) return;
            if (Date.now() < pauseUntilRef.current) return;

            setActiveIndex(current =>
                (current + 1) % videoList.length
            );
        }, 30000);

        return () => clearInterval(timer);
    }, [videoList.length]);

    function handlePointerDown() {
        interactionActiveRef.current = true;
        pauseUntilRef.current = Infinity;
    }

    function handlePointerUp() {
        interactionActiveRef.current = false;
        pauseUntilRef.current = Date.now() + 5000;
    }


    useEffect(() => {
        const element = carouselRef.current;

        if (!element || videoList.length <= 1) return;

        function handleWheel(event) {
            const movement =
                Math.abs(event.deltaX) > Math.abs(event.deltaY)
                    ? event.deltaX
                    : event.deltaY;

            if (Math.abs(movement) < 12) return;

            // Prevent the page from scrolling vertically.
            event.preventDefault();

            const now = Date.now();

            // Avoid skipping several groups in one gesture.
            if (now - lastWheelAtRef.current < 450) return;

            lastWheelAtRef.current = now;
            pauseUntilRef.current = now + 5000;

            setActiveIndex(current =>
                (current + (movement > 0 ? 1 : -1) + videoList.length)
                % videoList.length
            );
        }

        element.addEventListener('wheel', handleWheel, {
            passive: false
        });

        return () => {
            element.removeEventListener('wheel', handleWheel);
        };
    }, [videoList.length]);


    function handleSliderChange(event) {
        setActiveIndex(Number(event.target.value));
        pauseUntilRef.current = Date.now() + 5000;
    }

    return (
        <>
            <SectionHeading
                title={`Welcome back, ${displayName}`}
                subtitle="Here's what's happening in your Focus Club today."
            />

            {videoList.length > 0 ? (
                <div
                    ref={carouselRef}
                    className="fc-home-carousel"
                    onPointerDown={handlePointerDown}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                >
                    <DailyVideoCard
                        video={selectedVideo}
                        onWatch={() => onWatch(selectedVideo.groupId)}
                    />

                    {videoList.length > 1 && (
                        <div className="fc-carousel-controls">
                            <div className="fc-carousel-label">
                                <span>
                                    {selectedVideo.groupName}
                                </span>

                                <span>
                                    {safeIndex + 1} / {videoList.length}
                                </span>
                            </div>

                            <input
                                className="fc-carousel-slider"
                                type="range"
                                min="0"
                                max={videoList.length - 1}
                                step="1"
                                value={safeIndex}
                                onChange={handleSliderChange}
                                onFocus={() => {
                                    pauseUntilRef.current = Date.now() + 5000;
                                }}
                                onPointerDown={handlePointerDown}
                                onPointerUp={handlePointerUp}
                                onPointerCancel={handlePointerUp}
                                onBlur={handlePointerUp}
                                aria-label="Choose a group's video"
                            />

                            <p className="fc-carousel-hint">
                                Scroll horizontally or drag the slider to
                                switch groups. Videos change automatically
                                every 30 seconds.
                            </p>
                        </div>
                    )}
                </div>
            ) : videoState === 'loading' ? (
                <section className="fc-panel">
                    <p>Finding a video for you...</p>
                </section>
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
                    {groups.some(group => group.today) ? (
                        <p>You've watched all available videos. Other groups haven't posted their picks yet.</p>
                    ) : (
                        <p>Your group curators haven't submitted today's videos yet.</p>
                    )}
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
