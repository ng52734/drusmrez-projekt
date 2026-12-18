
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
    currentUserId,
    onDeleteGroup,
    onLeaveGroup,
    onRemoveMember,
    memberActionLoading = '',
    onTransferOwnership,
    onUpdateGroupDetails,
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
    const [memberActionError, setMemberActionError] = useState('');
    const [memberActionMessage, setMemberActionMessage] = useState('');


    const [showEditForm, setShowEditForm] = useState(false);
    const [editGroupName, setEditGroupName] = useState('');
    const [editGroupDescription, setEditGroupDescription] = useState('');
    const [editGroupError, setEditGroupError] = useState('');
    const [editGroupMessage, setEditGroupMessage] = useState('');

    const [showDeleteForm, setShowDeleteForm] = useState(false);
    const [deleteConfirmation, setDeleteConfirmation] = useState('');
    const [deleteGroupError, setDeleteGroupError] = useState('');

    const currentMember = selectedGroup?.memberList?.find(
        member => member.userId === currentUserId
    );

    const isOwner = currentMember?.role === 'owner';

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

    async function handleDeleteGroup() {
        setDeleteGroupError('');

        if (deleteConfirmation.trim() !== selectedGroup.name) {
            setDeleteGroupError(
                'The group name does not match. Please try again.'
            );
            return;
        }

        const result = await onDeleteGroup(selectedGroup.id);

        if (result?.error) {
            setDeleteGroupError(result.error);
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

    async function handleLeaveGroup() {
        setMemberActionError('');
        setMemberActionMessage('');

        const confirmed = window.confirm(
            `Are you sure you want to leave "${selectedGroup.name}"?`
        );

        if (!confirmed) return;

        try {
            const result = await onLeaveGroup(selectedGroup.id);

            if (result?.error) {
                setMemberActionError(result.error);
            }
        } catch (error) {
            setMemberActionError(
                error.message || 'Could not leave the group.'
            );
        }
    }

    async function handleRemoveMember(member) {
        setMemberActionError('');
        setMemberActionMessage('');

        const confirmed = window.confirm(
            `Remove ${member.name} from "${selectedGroup.name}"?`
        );

        if (!confirmed) return;

        try {
            const result = await onRemoveMember(
                selectedGroup.id,
                member.userId
            );

            if (result?.error) {
                setMemberActionError(result.error);
                return;
            }

            setMemberActionMessage(
                `${member.name} was removed from the group.`
            );
        } catch (error) {
            setMemberActionError(
                error.message || 'Could not remove this member.'
            );
        }
    }


    async function handleTransferOwnership(member) {
        setMemberActionError('');
        setMemberActionMessage('');

        const confirmed = window.confirm(
            `Transfer ownership of "${selectedGroup.name}" to ${member.name}? You will become a regular member.`
        );

        if (!confirmed) return;

        try {
            const result = await onTransferOwnership(
                selectedGroup.id,
                member.userId
            );

            if (result?.error) {
                setMemberActionError(result.error);
                return;
            }

            setMemberActionMessage(
                `Ownership transferred to ${member.name}. You are now a regular member.`
            );
        } catch (error) {
            setMemberActionError(
                error.message || 'Could not transfer group ownership.'
            );
        }
    }


    async function handleEditGroupSubmit(event) {
        event.preventDefault();

        setEditGroupError('');
        setEditGroupMessage('');

        if (!editGroupName.trim()) {
            setEditGroupError('Please enter a group name.');
            return;
        }

        try {
            const result = await onUpdateGroupDetails(
                selectedGroup.id,
                editGroupName.trim(),
                editGroupDescription.trim()
            );

            if (result?.error) {
                setEditGroupError(result.error);
                return;
            }

            setShowEditForm(false);
            setEditGroupMessage('Group details updated successfully.');
        } catch (error) {
            setEditGroupError(
                error.message || 'Could not update group details.'
            );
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

                {isOwner && (
                    <div className="fc-group-edit-section">
                        {!showEditForm ? (
                            <button
                                className="fc-text-button"
                                onClick={() => {
                                    setEditGroupName(selectedGroup.name || '');
                                    setEditGroupDescription(
                                        selectedGroup.description || ''
                                    );
                                    setEditGroupError('');
                                    setEditGroupMessage('');
                                    setShowEditForm(true);
                                }}
                            >
                                Edit group details
                            </button>
                        ) : (
                            <form
                                className="fc-profile-settings"
                                onSubmit={handleEditGroupSubmit}
                            >
                                <h3>Edit group details</h3>

                                <div className="fc-form-field">
                                    <label htmlFor="edit-group-name">Group name</label>
                                    <input
                                        id="edit-group-name"
                                        type="text"
                                        value={editGroupName}
                                        onChange={event =>
                                            setEditGroupName(event.target.value)
                                        }
                                        maxLength={100}
                                        required
                                    />
                                </div>

                                <div className="fc-form-field">
                                    <label htmlFor="edit-group-description">
                                        Description
                                    </label>
                                    <textarea
                                        id="edit-group-description"
                                        value={editGroupDescription}
                                        onChange={event =>
                                            setEditGroupDescription(event.target.value)
                                        }
                                        maxLength={500}
                                        rows={4}
                                    />
                                </div>

                                {editGroupError && (
                                    <p className="fc-login-error">{editGroupError}</p>
                                )}

                                <div className="fc-invitation-actions">
                                    <button
                                        type="submit"
                                        className="fc-button"
                                        disabled={memberActionLoading === 'edit'}
                                    >
                                        {memberActionLoading === 'edit'
                                            ? 'Saving...'
                                            : 'Save changes'}
                                    </button>

                                    <button
                                        type="button"
                                        className="fc-text-button"
                                        onClick={() => setShowEditForm(false)}
                                        disabled={memberActionLoading === 'edit'}
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        )}

                        {editGroupMessage && (
                            <p className="fc-success-message">
                                {editGroupMessage}
                            </p>
                        )}
                    </div>
                )}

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
                                className="fc-member-item fc-managed-member-item"
                                key={member.id}
                            >
                                <span className="fc-member-avatar">
                                    {member.avatar}
                                </span>

                                <span className="fc-managed-member-name">
                                    {member.name}
                                    {member.userId === currentUserId && (
                                        <small className="fc-you-label">
                                            You
                                        </small>
                                    )}
                                </span>

                                <span className={`fc-role-label ${
                                    member.role === 'owner'
                                        ? 'fc-role-owner'
                                        : 'fc-role-member'
                                }`}>
                                    {member.role === 'owner'
                                        ? 'Owner'
                                        : 'Member'}
                                </span>

                                {member.userId === selectedGroup.curatorUserId && (
                                    <small>Curator</small>
                                )}


                                {isOwner && member.role !== 'owner' && (
                                    <>
                                        <button
                                            className="fc-text-button"
                                            onClick={() => handleTransferOwnership(member)}
                                            disabled={memberActionLoading !== ''}
                                        >
                                            {memberActionLoading === `transfer:${member.userId}`
                                                ? 'Transferring...'
                                                : 'Transfer ownership'}
                                        </button>

                                        <button
                                            className="fc-text-button fc-remove-member-button"
                                            onClick={() => handleRemoveMember(member)}
                                            disabled={memberActionLoading !== ''}
                                        >
                                            {memberActionLoading === member.userId
                                                ? 'Removing...'
                                                : 'Remove'}
                                        </button>
                                    </>
                                )}

                            </div>
                        ))}
                    </div>
                </div>

                {memberActionError && (
                    <p className="fc-login-error">
                        {memberActionError}
                    </p>
                )}

                {memberActionMessage && (
                    <p className="fc-success-message">
                        {memberActionMessage}
                    </p>
                )}

                <h3>Curator rotation</h3>

                <div className="fc-rotation">
                    {[...(selectedGroup.memberList || [])]
                        .sort((a, b) => {
                            if (a.userId === selectedGroup.curatorUserId) return -1;
                            if (b.userId === selectedGroup.curatorUserId) return 1;

                            if (!a.lastCuratedAt && !b.lastCuratedAt) return 0;
                            if (!a.lastCuratedAt) return -1;
                            if (!b.lastCuratedAt) return 1;

                            return new Date(a.lastCuratedAt) -
                                new Date(b.lastCuratedAt);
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

                <div className="fc-leave-group-section">
                    {isOwner ? (
                        <p className="fc-footnote">
                            You are the group owner. Transfer ownership before
                            leaving this group.
                        </p>
                    ) : (
                        <button
                            className="fc-text-button fc-leave-group-button"
                            onClick={handleLeaveGroup}
                            disabled={memberActionLoading !== ''}
                        >
                            {memberActionLoading === 'leave'
                                ? 'Leaving...'
                                : 'Leave group'}
                        </button>
                    )}
                </div>

                {isOwner && (
                    <div className="fc-delete-group-section">
                        {!showDeleteForm ? (
                            <button
                                className="fc-text-button fc-delete-group-button"
                                onClick={() => {
                                    setShowDeleteForm(true);
                                    setDeleteConfirmation('');
                                    setDeleteGroupError('');
                                }}
                            >
                                Delete group
                            </button>
                        ) : (
                            <div className="fc-profile-settings">
                                <h3>Delete this group</h3>

                                <p>
                                    This permanently deletes the group, its members,
                                    invitations, videos, comments, votes and watch
                                    history, including associated legacy backup records.
                                    This cannot be undone.
                                </p>

                                <p>
                                    Type <strong>{selectedGroup.name}</strong> to confirm.
                                </p>

                                <div className="fc-form-field">
                                    <label htmlFor="delete-group-confirmation">
                                        Group name
                                    </label>

                                    <input
                                        id="delete-group-confirmation"
                                        type="text"
                                        value={deleteConfirmation}
                                        onChange={event =>
                                            setDeleteConfirmation(event.target.value)
                                        }
                                        placeholder={selectedGroup.name}
                                    />
                                </div>

                                {deleteGroupError && (
                                    <p className="fc-login-error">
                                        {deleteGroupError}
                                    </p>
                                )}

                                <div className="fc-invitation-actions">
                                    <button
                                        className="fc-text-button"
                                        type="button"
                                        onClick={() => setShowDeleteForm(false)}
                                        disabled={memberActionLoading === 'delete'}
                                    >
                                        Cancel
                                    </button>

                                    <button
                                        className="fc-button fc-delete-confirm-button"
                                        type="button"
                                        onClick={handleDeleteGroup}
                                        disabled={
                                            memberActionLoading !== '' ||
                                            deleteConfirmation.trim() !== selectedGroup.name
                                        }
                                    >
                                        {memberActionLoading === 'delete'
                                            ? 'Deleting...'
                                            : 'Permanently delete group'}
                                    </button>
                                </div>
                            </div>
                        )}
                    </div>
                )}

            </section>
        );
    }

    return (
        <>
            <SectionHeading
                title="My Groups"
                subtitle="Good things are better when shared."
            />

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
                                        Invited by{' '}
                                        {invitation.inviterName || 'a group admin'}.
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
                                        disabled={invitationActionLoading !== ''}
                                    >
                                        {invitationActionLoading === invitation.id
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
                                        disabled={invitationActionLoading !== ''}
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
