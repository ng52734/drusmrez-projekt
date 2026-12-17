
import { useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import GroupCard from '../components/GroupCard.jsx';

export default function GroupsPage({
    groups,
    selectedGroup,
    onOpenGroup,
    onBack,
    onCreateGroup,
    creatingGroup = false,
    onInviteMember,
    canInviteMembers = false,
    invitations = [],
    invitationsLoading = false,
    invitationsError = '',
    invitationActionLoading = '',
    onInvitationResponse,
}) {
    const [showCreateForm, setShowCreateForm] = useState(false);
    const [groupName, setGroupName] = useState('');
    const [description, setDescription] = useState('');
    const [formError, setFormError] = useState('');

    const [inviteUsername, setInviteUsername] = useState('');
    const [invitingMember, setInvitingMember] = useState(false);
    const [inviteError, setInviteError] = useState('');
    const [inviteMessage, setInviteMessage] = useState('');

    const [invitationResponseError, setInvitationResponseError] = useState('');

    async function handleInvitationResponse(invitationId, response) {
        setInvitationResponseError('');

        try {
            const result = await onInvitationResponse(invitationId, response);

            if (result?.error) {
                setInvitationResponseError(result.error);
            }
        } catch (error) {
            setInvitationResponseError(
                error.message || 'Could not update the invitation.'
            );
        }
    }

    async function handleInviteSubmit(event) {
        event.preventDefault();

        setInviteError('');
        setInviteMessage('');
        setInvitingMember(true);

        try {
            const result = await onInviteMember({
                groupId: selectedGroup.id,
                username: inviteUsername.trim(),
            });

            if (result?.error) {
                setInviteError(result.error);
                return;
            }

            setInviteMessage(
                `Invitation sent to @${inviteUsername.replace(/^@/, '')}!`
            );
            setInviteUsername('');
        } catch (error) {
            setInviteError(error.message || 'Could not send invitation.');
        } finally {
            setInvitingMember(false);
        }
    }

    async function handleCreateGroup(event) {
        event.preventDefault();
        setFormError('');

        if (!groupName.trim()) {
            setFormError('Please enter a group name.');
            return;
        }

        try {
            const result = await onCreateGroup({
                name: groupName.trim(),
                description: description.trim(),
            });

            if (result?.error) {
                setFormError(result.error);
                return;
            }

            setGroupName('');
            setDescription('');
            setShowCreateForm(false);
        } catch (error) {
            setFormError(error.message || 'Could not create the group.');
        }
    }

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
                            {selectedGroup.members} members · Today's curator:{' '}
                            {selectedGroup.curator}
                        </p>
                    </div>
                </div>

                <p>{selectedGroup.description}</p>

                {canInviteMembers && (
                    <div className="fc-profile-settings fc-invite-section">
                        <h3>Invite members</h3>

                        <p>
                            Invite someone to join this group using their
                            username.
                        </p>

                        <form onSubmit={handleInviteSubmit}>
                            <div className="fc-form-field">
                                <label htmlFor="invite-username">
                                    Username
                                </label>

                                <input
                                    id="invite-username"
                                    type="text"
                                    value={inviteUsername}
                                    onChange={event => {
                                        setInviteUsername(event.target.value);
                                        setInviteError('');
                                        setInviteMessage('');
                                    }}
                                    placeholder="@username"
                                    required
                                />
                            </div>

                            <button
                                type="submit"
                                className="fc-button"
                                disabled={invitingMember}
                            >
                                {invitingMember
                                    ? 'Sending...'
                                    : 'Send invitation'}
                            </button>
                        </form>

                        {inviteError && (
                            <p className="fc-login-error">{inviteError}</p>
                        )}

                        {inviteMessage && (
                            <p className="fc-success-message">
                                {inviteMessage}
                            </p>
                        )}
                    </div>
                )}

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
                    {[...(selectedGroup.memberList || [])]
                        .sort((a, b) => {
                            if (a.userId === selectedGroup.curatorUserId) return -1;
                            if (b.userId === selectedGroup.curatorUserId) return 1;

                            if (!a.lastCuratedAt && !b.lastCuratedAt) return 0;
                            if (!a.lastCuratedAt) return -1;
                            if (!b.lastCuratedAt) return 1;

                            return new Date(a.lastCuratedAt) - new Date(b.lastCuratedAt);
                        })
                        .map((member, index) => (
                            <span key={member.userId}>
                                {member.name}
                                <small>
                                    {index === 0
                                        ? 'Today'
                                        : index === 1
                                            ? 'Next'
                                            : 'In rotation'}
                                </small>
                            </span>
                        ))}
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

            {/* Group invitation inbox */}
            <section className="fc-panel fc-invitations-section">
                <h3>Group invitations</h3>

                {invitationsLoading ? (
                    <p>Loading invitations...</p>
                ) : invitationsError ? (
                    <p className="fc-login-error">{invitationsError}</p>
                ) : invitations.length === 0 ? (
                    <p>You don't have any pending invitations.</p>
                ) : (
                    <div className="fc-invitation-list">
                        {invitations.map(invitation => (
                            <div
                                className="fc-invitation-item"
                                key={invitation.id}
                            >
                                <div>
                                    <h4>{invitation.groupName}</h4>
                                    <p>
                                        Invited by {invitation.inviterName || 'a group admin'}.
                                    </p>
                                </div>

                                <div className="fc-invitation-actions">
                                    <button
                                        className="fc-button"
                                        onClick={() =>
                                            handleInvitationResponse(
                                                invitation.id,
                                                'accepted'
                                            )
                                        }
                                        disabled={
                                            invitationActionLoading !== ''
                                        }
                                    >
                                        {invitationActionLoading ===
                                        invitation.id
                                            ? 'Please wait...'
                                            : 'Accept'}
                                    </button>

                                    <button
                                        className="fc-text-button"
                                        onClick={() =>
                                            handleInvitationResponse(
                                                invitation.id,
                                                'declined'
                                            )
                                        }
                                        disabled={
                                            invitationActionLoading !== ''
                                        }
                                    >
                                        Decline
                                    </button>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {invitationResponseError && (
                    <p className="fc-login-error">
                        {invitationResponseError}
                    </p>
                )}
            </section>

            {/* Create group */}
            <div style={{ marginBottom: 24 }}>
                <button
                    className="fc-button"
                    onClick={() => {
                        setShowCreateForm(!showCreateForm);
                        setFormError('');
                    }}
                >
                    {showCreateForm ? 'Cancel' : '+ Create a group'}
                </button>
            </div>

            {showCreateForm && (
                <form
                    className="fc-panel fc-create-group-form"
                    onSubmit={handleCreateGroup}
                >
                    <h3>Create a new group</h3>

                    <div className="fc-form-field">
                        <label htmlFor="group-name">Group name</label>

                        <input
                            id="group-name"
                            type="text"
                            value={groupName}
                            onChange={event =>
                                setGroupName(event.target.value)
                            }
                            placeholder="e.g. The Reading Club"
                            maxLength={100}
                            required
                        />
                    </div>

                    <div className="fc-form-field">
                        <label htmlFor="group-description">
                            Description
                        </label>

                        <textarea
                            id="group-description"
                            value={description}
                            onChange={event =>
                                setDescription(event.target.value)
                            }
                            placeholder="What is your group about?"
                            maxLength={500}
                            rows={4}
                        />
                    </div>

                    {formError && (
                        <p className="fc-login-error">{formError}</p>
                    )}

                    <button
                        type="submit"
                        className="fc-button"
                        disabled={creatingGroup}
                    >
                        {creatingGroup ? 'Creating...' : 'Create group'}
                    </button>
                </form>
            )}

            {/* Groups list */}
            {groups.length === 0 ? (
                <section className="fc-panel">
                    <h3>No groups yet</h3>
                    <p>
                        Create your first group and invite people to join you.
                    </p>
                </section>
            ) : (
                <div className="fc-groups-grid fc-groups-page">
                    {groups.map(group => (
                        <GroupCard
                            key={group.id}
                            group={group}
                            onOpen={onOpenGroup}
                        />
                    ))}
                </div>
            )}

            <p className="fc-note">
                Your group's curator rotation is managed inside each group.
            </p>
        </>
    );
}
