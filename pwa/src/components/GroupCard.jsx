export default function GroupCard({ group, onOpen }) {
    return (
        <article className="fc-group-card">
            <div className="fc-group-card-head">
                <span className={`fc-group-avatar ${group.tone}`}>
                    {group.initial}
                </span>

                <div>
                    <h3>{group.name}</h3>
                    <p>{group.members} members</p>
                </div>
            </div>

            <p className="fc-curator">
                Today's curator: <b>{group.curator}</b>
            </p>

            <div className="fc-group-progress">
                {group.today ? (
                    <>
                        <div className="fc-group-progress-label">
                            <span>Today's video progress</span>
                            <b>{group.today.percent}%</b>
                        </div>
                        <div className="fc-progress">
                            <span style={{ width: `${group.today.percent}%` }} />
                        </div>
                        <p>{group.today.watchedCount} of {group.today.totalMembers} members finished</p>
                    </>
                ) : (
                    <p>{group.progressError ? 'Progress unavailable' :
                        group.today === null ? 'No video assigned today' : 'Loading progress...'}</p>
                )}
            </div>

            <button
                className="fc-text-button"
                onClick={() => onOpen(group)}
            >
                Open group →
            </button>
        </article>
    );
}
