
export default function DailyVideoCard({ onWatch }) {
    return (
        <section className="fc-video-card">
            <div className="fc-video-copy">
                <span className="fc-overline">
                    TODAY'S PICK
                </span>

                <h2>
                    The art of doing
                    <br />
                    one thing well
                </h2>

                <p>
                    A thoughtful 18-minute watch selected by your group curator.
                </p>

                <div className="fc-video-meta">
                    <span>
                        ◷ &nbsp;18 min
                    </span>

                    <span>
                        Group progress
                    </span>

                    <b>
                        6 of 8 members watched
                    </b>

                    <div className="fc-progress">
                        <span style={{ width: '75%' }} />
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
