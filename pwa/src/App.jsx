
import { useEffect, useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import HomePage from './pages/HomePage.jsx';
import GroupsPage from './pages/GroupsPage.jsx';
import DailyVideoPage from './pages/DailyVideoPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import RewardsPage from './pages/RewardsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
import { useAuth } from './auth/AuthProvider.jsx';
import NotificationCenter from './components/NotificationCenter.jsx';
import './styles/focus-club.css';


import {
    dailyVideo as sampleDailyVideo
} from './data/sampleData.js';

import { supabase } from './lib/supabase.js';
import { zagrebDate } from './lib/homeMetrics.js';
import { useGroupVideos, useWeeklyStats } from './lib/useHomeMetrics.js';
import { useDailyTasks } from './lib/useDailyTasks.js';

export default function App() {
    const { user, profile,  loading, signInWithGoogle, signOut } = useAuth();

    // Groups state
    const [groups, setGroups] = useState([]);
    const [groupsLoading, setGroupsLoading] = useState(true);
    const [groupsError, setGroupsError] = useState('');
    const [creatingGroup, setCreatingGroup] = useState(false);
    const [groupsRefreshKey, setGroupsRefreshKey] = useState(0);

    // Invitations state
    const [invitations, setInvitations] = useState([]);
    const [invitationsLoading, setInvitationsLoading] = useState(true);
    const [invitationsError, setInvitationsError] = useState('');
    const [invitationActionLoading, setInvitationActionLoading] = useState('');
    const [invitationsRefreshKey, setInvitationsRefreshKey] = useState(0);

    // General app state
    const [activePage, setActivePage] = useState(() => {
        const page = window.location.hash.replace('#', '');

        const validPages = [
            'home',
            'groups',
            'video',
            'tasks',
            'leaderboard',
            'rewards',
            'profile'
        ];

        return validPages.includes(page) ? page : 'home';
    });

    const [selectedGroup, setSelectedGroup] = useState(null);
    const [showVideo, setShowVideo] = useState(false);
    const [homeVideoGroupId, setHomeVideoGroupId] = useState('');
    const [authError, setAuthError] = useState('');
    const [signingIn, setSigningIn] = useState(false);

    const [memberActionLoading, setMemberActionLoading] = useState('');

    const [today, setToday] = useState(() => zagrebDate());
    const showCards = activePage === 'home' || (activePage === 'groups' && !selectedGroup);
    const overview = useGroupVideos(
        groups, showCards && !groupsLoading ? user?.id : null, today
    );
    const showStats = activePage === 'home' || activePage === 'profile';
    const stats = useWeeklyStats(showStats ? user?.id : null, today);
    const showTasks = ['home', 'tasks', 'rewards'].includes(activePage);
    const daily = useDailyTasks(showTasks ? user?.id : null, today);
    const tasks = daily === null ? null : daily?.tasks;

    // Share the logged-in Supabase session with the extension when requested.
    useEffect(() => {
        const extensionId = new URLSearchParams(window.location.search).get('extension_id');
        if (!extensionId || !user?.id || !window.chrome?.runtime?.sendMessage) return;

        supabase.auth.getSession().then(({ data, error }) => {
            if (error || !data.session?.access_token) return;

            window.chrome.runtime.sendMessage(extensionId, {
                type: 'CONNECT_SESSION',
                accessToken: data.session.access_token
            }, response => {
                if (window.chrome.runtime.lastError) {
                    console.error('Extension connection error:', window.chrome.runtime.lastError.message);
                } else if (!response?.ok) {
                    console.error('Extension connection failed:', response?.reason);
                }
            });
        });
    }, [user?.id]);


    // Also refresh the day when a sleeping tab returns after midnight.
    useEffect(() => {
        function refreshDay() {
            if (!document.hidden) setToday(zagrebDate());
        }
        const interval = setInterval(refreshDay, 30000);
        document.addEventListener('visibilitychange', refreshDay);
        return () => {
            clearInterval(interval);
            document.removeEventListener('visibilitychange', refreshDay);
        };
    }, []);

    // Load groups
    useEffect(() => {
        let cancelled = false;

        async function loadGroups() {
            if (!user?.id) {
                setGroups([]);
                setGroupsLoading(false);
                return;
            }

            setGroupsLoading(true);
            setGroupsError('');

            try {
                const { data: groupData, error: groupError } = await supabase
                    .from('groups')
                    .select('id, name, description')
                    .order('created_at', { ascending: true });

                if (groupError) throw groupError;

                const formattedGroups = await Promise.all(
                    (groupData || []).map(async (group, index) => {
                        const { data: members, error: membersError } =
                            await supabase.rpc('get_group_members', {
                                p_group_id: group.id
                            });

                        if (membersError) throw membersError;

                        const memberList = (members || []).map(member => {
                            const name = member.display_name || 'Member';

                            return {
                                id: member.member_id,
                                userId: member.user_id,
                                name,
                                avatar: name.charAt(0).toUpperCase(),
                                avatarUrl: member.avatar_url,
                                role: member.role,
                                lastCuratedAt: member.last_curated_at
                            };
                        });

                        const { data: curatorId, error: curatorError } =
                            await supabase.rpc('get_daily_curator', {
                                p_group_id: group.id
                            });

                        if (curatorError) throw curatorError;

                        const curator = memberList.find(
                            member => member.userId === curatorId
                        );

                        return {
                            id: group.id,
                            name: group.name,
                            description: group.description || '',
                            members: memberList.length,
                            curator: curator?.name || 'Not assigned',
                            curatorUserId: curatorId || 'Not assigned',
                            color: ['lavender', 'blue', 'green'][index % 3],
                            tone: ['lavender', 'blue', 'green'][index % 3],
                            initial: group.name.charAt(0).toUpperCase(),
                            memberList
                        };
                    })
                );

                if (!cancelled) {
                    setGroups(formattedGroups);
                }
            } catch (error) {
                console.error('Groups loading error:', error);

                if (!cancelled) {
                    setGroupsError(error.message || 'Could not load groups.');
                }
            } finally {
                if (!cancelled) {
                    setGroupsLoading(false);
                }
            }
        }

        loadGroups();

        return () => {
            cancelled = true;
        };
    }, [user?.id, groupsRefreshKey, today]);


    useEffect(() => {
        if (!selectedGroup) return;

        const updatedGroup = groups.find(
            group => group.id === selectedGroup.id
        );

        if (updatedGroup) {
            setSelectedGroup(updatedGroup);
        } else if (!groupsLoading) {
            setSelectedGroup(null);
        }
    }, [groups, groupsLoading]);

    // Load pending invitations

 
    useEffect(() => {
        if (!user?.id) return;

        const channel = supabase
            .channel(`group-invitations-${user.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'group_invitations',
                    filter: `invited_user_id=eq.${user.id}`,
                },
                payload => {
                    console.log('New invitation received:', payload);

                    setInvitationsRefreshKey(previous => previous + 1);
                }
            )
            .subscribe(status => {
                console.log('Invitation Realtime status:', status);

                if (status === 'SUBSCRIBED') {
                    setInvitationsRefreshKey(previous => previous + 1);
                }

                if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT') {
                    console.error('Invitation Realtime connection problem:', status);
                }
            });

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);


    useEffect(() => {
        if (!user) {
            setInvitations([]);
            setInvitationsLoading(false);
            return;
        }

        async function loadInvitations() {
            setInvitationsLoading(true);
            setInvitationsError('');

            try {
                const { data, error } = await supabase.rpc(
                    'get_pending_group_invitations'
                );

                if (error) {
                    throw error;
                }

                setInvitations(
                    (data || []).map(invitation => ({
                        id: invitation.invitation_id,
                        groupId: invitation.group_id,
                        groupName: invitation.group_name,
                        invitedBy: invitation.invited_by,
                        inviterName: invitation.inviter_display_name,
                        createdAt: invitation.created_at,
                    }))
                );
            } catch (error) {
                console.error('Error loading invitations:', error);
                setInvitationsError(
                    error.message || 'Could not load group invitations.'
                );
            } finally {
                setInvitationsLoading(false);
            }
        }

        loadInvitations();
    }, [user, invitationsRefreshKey]);


    useEffect(() => {
        if (!user?.id) return;

        const channel = supabase
            .channel('group-members-live-updates')
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'group_members',
                },
                () => {
                    setGroupsRefreshKey(previous => previous + 1);
                }
            )
            .on(
                'postgres_changes',
                {
                    event: '*',
                    schema: 'public',
                    table: 'groups',
                },
                () => {
                    setGroupsRefreshKey(previous => previous + 1);
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [user?.id]);

    async function handleDeleteGroup(groupId) {
        setMemberActionLoading('delete');

        try {
            const { error } = await supabase.rpc('delete_group', {
                p_group_id: groupId,
            });

            if (error) throw error;

            setSelectedGroup(null);
            setGroupsRefreshKey(previous => previous + 1);

            return { success: true };
        } catch (error) {
            console.error('Error deleting group:', error);

            return {
                error: error.message || 'Could not delete the group.',
            };
        } finally {
            setMemberActionLoading('');
        }
    }

    async function handleUpdateGroupDetails(groupId, name, description) {
        setMemberActionLoading('edit');

        try {
            const { error } = await supabase.rpc('update_group_details', {
                p_group_id: groupId,
                p_name: name,
                p_description: description,
            });

            if (error) throw error;

            setGroupsRefreshKey(previous => previous + 1);

            return { success: true };
        } catch (error) {
            console.error('Error updating group details:', error);

            return {
                error: error.message || 'Could not update group details.',
            };
        } finally {
            setMemberActionLoading('');
        }
    }


    // Send an invitation using a username
    async function handleInviteMember({ groupId, username }) {
        const cleanUsername = username.trim().replace(/^@/, '');

        try {
            const { data: users, error: lookupError } = await supabase.rpc(
                'find_user_by_username',
                { p_username: cleanUsername }
            );

            if (lookupError) throw lookupError;

            if (!users || users.length === 0) {
                return {
                    error: 'No account found with that username.'
                };
            }

            const invitedUser = users[0];

            const { data: existingMember, error: memberError } =
                await supabase
                    .from('group_members')
                    .select('id')
                    .eq('group_id', groupId)
                    .eq('user_id', invitedUser.user_id)
                    .maybeSingle();

            if (memberError) throw memberError;

            if (existingMember) {
                return {
                    error: 'This person is already in the group.'
                };
            }

            const { data: existingInvitation, error: invitationCheckError } =
                await supabase
                    .from('group_invitations')
                    .select('id')
                    .eq('group_id', groupId)
                    .eq('invited_user_id', invitedUser.user_id)
                    .eq('status', 'pending')
                    .maybeSingle();

            if (invitationCheckError) throw invitationCheckError;

            if (existingInvitation) {
                return {
                    error: 'This person already has a pending invitation.'
                };
            }

            const { error: insertError } = await supabase
                .from('group_invitations')
                .insert({
                    group_id: groupId,
                    invited_by: user.id,
                    invited_user_id: invitedUser.user_id,
                    status: 'pending'
                });

            if (insertError) throw insertError;

            return {};
        } catch (error) {
            console.error('Invitation error:', error);

            return {
                error: error.message || 'Could not send invitation.'
            };
        }
    }

    // Accept or decline an invitation

    async function handleInvitationResponse(invitationId, response) {
        setInvitationActionLoading(invitationId);

        try {
            const functionName =
                response === 'accepted'
                    ? 'accept_group_invitation'
                    : 'decline_group_invitation';

            const { error } = await supabase.rpc(functionName, {
                invitation_id: invitationId,
            });

            if (error) {
                return { error: error.message };
            }

            setInvitationsRefreshKey(previous => previous + 1);

            if (response === 'accepted') {
                setGroupsRefreshKey(previous => previous + 1);
            }

            return { success: true };
        } catch (error) {
            return {
                error: error.message || 'Could not update the invitation.',
            };
        } finally {
            setInvitationActionLoading('');
        }
    }


    // Create a group
    async function handleCreateGroup({ name, description }) {
        if (!user) {
            return {
                error: 'You must be logged in to create a group.'
            };
        }

        setCreatingGroup(true);

        try {
            const { error } = await supabase
                .from('groups')
                .insert({
                    name,
                    description: description || null,
                    created_by: user.id
                });

            if (error) throw error;

            setGroupsRefreshKey(current => current + 1);

            return {};
        } catch (error) {
            console.error('Group creation error:', error);

            return {
                error: error.message || 'Could not create group.'
            };
        } finally {
            setCreatingGroup(false);
        }
    }

        // Leave a group
    async function handleLeaveGroup(groupId) {
        setMemberActionLoading('leave');

        try {
            const { error } = await supabase.rpc('leave_group', {
                p_group_id: groupId
            });

            if (error) throw error;

            setSelectedGroup(null);
            setGroupsRefreshKey(previous => previous + 1);

            return { success: true };
        } catch (error) {
            console.error('Leave group error:', error);

            return {
                error: error.message || 'Could not leave the group.'
            };
        } finally {
            setMemberActionLoading('');
        }
    }


    async function handleTransferOwnership(groupId, newOwnerUserId) {
        setMemberActionLoading(`transfer:${newOwnerUserId}`);

        try {
            const { error } = await supabase.rpc(
                'transfer_group_ownership',
                {
                    p_group_id: groupId,
                    p_new_owner_user_id: newOwnerUserId,
                }
            );

            if (error) throw error;

            setGroupsRefreshKey(previous => previous + 1);

            return { success: true };
        } catch (error) {
            console.error('Error transferring group ownership:', error);

            return {
                error: error.message || 'Could not transfer group ownership.',
            };
        } finally {
            setMemberActionLoading('');
        }
    }


    // Remove a member
    async function handleRemoveGroupMember(groupId, memberUserId) {
        setMemberActionLoading(memberUserId);

        try {
            const { error } = await supabase.rpc('remove_group_member', {
                p_group_id: groupId,
                p_member_user_id: memberUserId
            });

            if (error) throw error;

            setGroupsRefreshKey(previous => previous + 1);

            return { success: true };
        } catch (error) {
            console.error('Remove member error:', error);

            return {
                error: error.message || 'Could not remove this member.'
            };
        } finally {
            setMemberActionLoading('');
        }
    }

    // Navigation
    const openGroup = group => {
        setSelectedGroup(group);
        setActivePage('groups');
        window.location.hash = 'groups';
    };

    const goTo = page => {
        setSelectedGroup(null);
        setActivePage(page);
        window.location.hash = page;

        if (page === 'groups') {
            setInvitationsRefreshKey(previous => previous + 1);
        }
    };

    

    // Google sign-in
    async function handleGoogleSignIn() {
        setAuthError('');
        setSigningIn(true);

        const { error } = await signInWithGoogle();

        if (error) {
            setAuthError(error.message);
            setSigningIn(false);
        }
    }

    // Sign out
    async function handleSignOut() {
        const { error } = await signOut();

        if (error) {
            console.error('Sign-out error:', error);
        }
    }

    if (loading) {
        return (
            <div className="fc-login-screen">
                <p>Checking your account...</p>
            </div>
        );
    }

    if (!user) {
        return (
            <LoginPage
                onGoogleSignIn={handleGoogleSignIn}
                loading={signingIn}
                error={authError}
            />
        );
    }

    // Choose the current page
    let page;

    if (activePage === 'home') {
        page = (
            <HomePage
                displayName={
                    profile?.display_name ||
                    user.user_metadata?.full_name ||
                    user.user_metadata?.name ||
                    user.email?.split('@')[0] ||
                    'there'
                }
                stats={stats}
                video={overview.video}
                videoState={groupsError ? 'error' : overview.state}
                groups={overview.cards}
                tasks={tasks}
                onOpenGroup={openGroup}
                onNavigate={goTo}
                onWatch={() => {
                    setHomeVideoGroupId(overview.video.groupId);
                    setSelectedGroup(null);
                    setActivePage('video');
                    window.location.hash = 'video';
                }}
            />
        );
    } else if (activePage === 'groups') {
        page = groupsLoading ? (
            <p>Loading your groups...</p>
        ) : groupsError ? (
            <p className="fc-login-error">{groupsError}</p>
        ) : (
            <GroupsPage
                onDeleteGroup={handleDeleteGroup}
                onUpdateGroupDetails={handleUpdateGroupDetails}
                onTransferOwnership={handleTransferOwnership}
                currentUserId={user.id}
                onLeaveGroup={handleLeaveGroup}
                onRemoveMember={handleRemoveGroupMember}
                memberActionLoading={memberActionLoading}
                groups={overview.cards}
                selectedGroup={selectedGroup}
                onOpenGroup={openGroup}
                onBack={() => setSelectedGroup(null)}
                onCreateGroup={handleCreateGroup}
                creatingGroup={creatingGroup}
                onInviteMember={handleInviteMember}
                canInviteMembers={
                    selectedGroup?.memberList?.some(
                        member =>
                            member.userId === user.id &&
                            ['owner', 'admin'].includes(member.role)
                    ) || false
                }
                invitations={invitations}
                invitationsLoading={invitationsLoading}
                invitationsError={invitationsError}
                invitationActionLoading={invitationActionLoading}
                onInvitationResponse={handleInvitationResponse}
            />
        );
    } else if (activePage === 'video') {
        page = (
            <DailyVideoPage
                key={today}
                groups={groups}
                groupsLoading={groupsLoading}
                initialGroupId={homeVideoGroupId}
            />
        );
    } else if (activePage === 'tasks') {
        page = <TasksPage tasks={tasks} onOpenVideo={() => goTo('video')} />;
    } else if (activePage === 'leaderboard') {
        page = (
            <LeaderboardPage
                groups={groups}
                groupsLoading={groupsLoading}
            />
        );
    } else if (activePage === 'rewards') {
        page = <RewardsPage points={daily === null ? null : daily?.points} />;
    } else {
        page = (
            <ProfilePage
                stats={stats}
                groupCount={groupsLoading || groupsError ? null : groups.length}
            />
        );
    }

    return (
        <div className="fc-app">
            <Sidebar
                activePage={activePage}
                onNavigate={goTo}
                displayName={
                    profile?.display_name ||
                    user.user_metadata?.full_name ||
                    user.user_metadata?.name ||
                    user.email?.split('@')[0] ||
                    'User'
                }
                avatarUrl={user.user_metadata?.avatar_url}
            />

            <main className="fc-main">
                <header className="fc-topbar">
                    <div>
                        <span className="fc-overline">YOUR SPACE</span>

                        <h1>
                            {selectedGroup
                                ? selectedGroup.name
                                : {
                                    home: 'Good to see you',
                                    groups: 'My Groups',
                                    video: 'Daily Video',
                                    tasks: 'Daily Tasks',
                                    leaderboard: 'Leaderboard',
                                    rewards: 'Rewards',
                                    profile: 'My Profile'
                                }[activePage]
                            }
                        </h1>
                    </div>

                    <div className="fc-top-user">
                        <NotificationCenter
                            userId={user.id}
                            onNavigate={goTo}
                        />
                        <span className="fc-avatar avatar-lilac">
                            {user.user_metadata?.avatar_url ? (
                                <img
                                    src={user.user_metadata.avatar_url}
                                    alt="Profile"
                                />
                            ) : (
                                (
                                    user.user_metadata?.full_name ||
                                    user.user_metadata?.name ||
                                    user.email ||
                                    'U'
                                ).charAt(0).toUpperCase()
                            )}
                        </span>

                        <span>
                            <b>
                                {   profile?.display_name ||
                                    user.user_metadata?.full_name ||
                                    user.user_metadata?.name ||
                                    user.email?.split('@')[0] ||
                                    'User'}
                            </b>
                        </span>

                        <button
                            onClick={handleSignOut}
                            className="fc-button"
                            style={{ marginLeft: 12 }}
                        >
                            Log out
                        </button>
                    </div>
                </header>

                <div className="fc-page">
                    {page}
                </div>
            </main>

            {showVideo && (
                <div
                    className="fc-modal-backdrop"
                    role="presentation"
                    onClick={() => setShowVideo(false)}
                >
                    <section
                        className="fc-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="video-modal-title"
                        onClick={event => event.stopPropagation()}
                    >
                        <button
                            className="fc-modal-close"
                            onClick={() => setShowVideo(false)}
                            aria-label="Close"
                        >
                            ×
                        </button>

                        <span className="fc-overline">TODAY'S PICK</span>

                        <h2 id="video-modal-title">
                            {sampleDailyVideo.title}
                        </h2>

                        <p>{sampleDailyVideo.description}</p>

                        <p className="fc-footnote">
                            {sampleDailyVideo.creator} · {sampleDailyVideo.duration}
                        </p>

                        <button
                            className="fc-button"
                            onClick={() => setShowVideo(false)}
                        >
                            Close
                        </button>
                    </section>
                </div>
            )}
        </div>
    );
}
