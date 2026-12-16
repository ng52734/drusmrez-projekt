
export default function DailyVideoCard({ video, onWatch }) {
    return (
        <section className="fc-video-card">
            <div className="fc-video-copy">
                <span className="fc-overline">TODAY'S PICK</span>

                <h2>{video.title}</h2>

                <p>{video.description}</p>

                <div className="fc-video-meta">
                    <span>◷ &nbsp;{video.duration}</span>
                    <span>{video.category}</span>
                <b>
                    {video.watchedCount} of {video.totalMembers} members watched
                </b>

                <div className="fc-progress">
                    <span
                        style={{
                            width: `${
                                video.totalMembers > 0
                                    ? (video.watchedCount / video.totalMembers) * 100
                                    : 0
                            }%`
                        }}
                    />
                </div>
                </div>

                <button
                    className="fc-button fc-watch-button"
                    onClick={onWatch}
                >
                    Watch video&nbsp; →
                </button>
            </div>

            <div className="fc-video-art">
                <div className="fc-art-orbit orbit-one" />
                <div className="fc-art-orbit orbit-two" />
                <div className="fc-art-sun" />

                <button
                    className="fc-play-button"
                    onClick={onWatch}
                    aria-label="Preview today's video"
                >
                    ▶
                </button>

                <span className="fc-art-caption">
                    SLOW DOWN · TUNE IN
                </span>
            </div>
        </section>
    );
}
