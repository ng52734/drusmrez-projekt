
import SectionHeading from '../components/SectionHeading.jsx';
import GroupCard from '../components/GroupCard.jsx';

export default function GroupsPage({
    groups,
    selectedGroup,
    onOpenGroup,
    onBack
}) {
    if (selectedGroup) {
        return (
            <section className="fc-panel fc-group-detail">
                <button
                    className="fc-text-button"
                    onClick={onBack}
                >
                    ← All groups
                </button>

                <div className="fc-group-card-head">
                    <span className={`fc-group-avatar ${selectedGroup.tone}`}>
                        {selectedGroup.initial}
                    </span>

                    <div>
                        <h2>{selectedGroup.name}</h2>

                        <p>
                            {selectedGroup.members} members · Today's curator: {selectedGroup.curator}
                        </p>
                    </div>
                </div>

                <p>{selectedGroup.description}</p>

                <div className="fc-group-members">
                    <h3>Group members</h3>

                    <div className="fc-member-list">
                        {selectedGroup.memberList?.map(member => (
                            <div
                                className="fc-member-item"
                                key={member.id}
                            >
                                <span className="fc-member-avatar">
                                    {member.avatar}
                                </span>

                                <span>{member.name}</span>

                                {member.name === selectedGroup.curator && (
                                    <small>Curator</small>
                                )}
                            </div>
                        ))}
                    </div>
                </div>

                <h3>Curator rotation</h3>

                <div className="fc-rotation">
                    <span>
                        Maya
                        <small>Today</small>
                    </span>

                    <span>
                        Leo
                        <small>Tomorrow</small>
                    </span>

                    <span>
                        Sam
                        <small>Next</small>
                    </span>
                </div>

                <p className="fc-footnote">
                    Members take turns choosing the group's daily video.
                </p>
            </section>
        );
    }

    return (
        <>
            <SectionHeading
                title="My Groups"
                subtitle="Good things are better when shared."
            />

            <div className="fc-groups-grid fc-groups-page">
                {groups.map(g => (
                    <GroupCard
                        key={g.id}
                        group={g}
                        onOpen={onOpenGroup}
                    />
                ))}
            </div>

            <p className="fc-note">
                Your group's curator rotation is managed inside each group.
            </p>
        </>
    );
}
