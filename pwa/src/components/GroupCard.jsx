export default function GroupCard({ group, onOpen }) {
    return (
        <article className="fc-group-card">
            <div className="fc-group-card-head">
                <span className={`fc-group-avatar ${group.tone}`}>
                    {group.initial}
                </span>

                <div>
                    <h3>
                        {group.name}
                    </h3>

                    <p>
                        {group.members} members
                    </p>
                </div>
            </div>

            <p className="fc-curator">
                Today's curator: <b>{group.curator}</b>
            </p>

            <button
                className="fc-text-button"
                onClick={() => onOpen(group)}
            >
                Open group →
            </button>
        </article>
    );
}