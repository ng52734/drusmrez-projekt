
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
                {video.thumbnailUrl ? (
                    <img
                        className="fc-video-thumbnail"
                        src={video.thumbnailUrl}
                        alt={`${video.title} thumbnail`}
                    />
                ) : (
                    <div className="fc-video-thumbnail-placeholder">
                        No thumbnail available
                    </div>
                )}

                <button
                    className="fc-play-button"
                    onClick={onWatch}
                    aria-label="Watch today's video"
                >
                    ▶
                </button>
            </div>
        </section>
    );
}
