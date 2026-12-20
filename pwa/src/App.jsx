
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

    const [tasks, setTasks] = useState([]);
    const [selectedGroup, setSelectedGroup] = useState(null);
    const [showVideo, setShowVideo] = useState(false);
    const [homeVideo, setHomeVideo] = useState(null);
    const [homeVideoLoading, setHomeVideoLoading] = useState(true);
    const [homeVideoState, setHomeVideoState] = useState('loading');
    const [homeVideoGroupId, setHomeVideoGroupId] = useState('');
    const [authError, setAuthError] = useState('');
    const [signingIn, setSigningIn] = useState(false);

    const [memberActionLoading, setMemberActionLoading] = useState('');

    const [points, setPoints] = useState(0);
    const [pointsRefreshKey, setPointsRefreshKey] = useState(0);
    const [taskDateKey, setTaskDateKey] = useState(0);
    const [stats, setStats] = useState({
    focusedHours: 0,
    videosWatched: 0,
    currentStreak: 0
});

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

    // Load real weekly statistics from Supabase
    useEffect(() => {
        let cancelled = false;

        async function loadStats() {
            if (!user?.id) {
                setStats({
                    focusedHours: 0,
                    videosWatched: 0,
                    currentStreak: 0
                });
                return;
            }

            try {
                const today = new Intl.DateTimeFormat('en-CA', {
                    timeZone: 'Europe/Zagreb',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).format(new Date());

                const getDateOffset = (date, offset) => {
                    const [year, month, day] = date.split('-').map(Number);

                    const result = new Date(
                        Date.UTC(year, month - 1, day + offset)
                    );

                    return result.toISOString().slice(0, 10);
                };

                const weekStart = getDateOffset(today, -6);

                const { data, error } = await supabase
                    .from('daily_usage')
                    .select('usage_date, videos_watched, seconds_watched')
                    .eq('user_id', user.id)
                    .order('usage_date', { ascending: false });

                if (error) throw error;

                if (cancelled) return;

                const records = data || [];

                const weeklyRecords = records.filter(
                    item =>
                        item.usage_date >= weekStart &&
                        item.usage_date <= today
                );

                const totalSeconds = weeklyRecords.reduce(
                    (sum, item) => sum + (item.seconds_watched || 0),
                    0
                );

                const totalVideos = weeklyRecords.reduce(
                    (sum, item) => sum + (item.videos_watched || 0),
                    0
                );

                // Calculate consecutive active days
                const activeDates = new Set(
                    records
                        .filter(item => (item.videos_watched || 0) > 0)
                        .map(item => item.usage_date)
                );

                let streak = 0;

                let currentDate = activeDates.has(today)
                    ? today
                    : getDateOffset(today, -1);

                while (activeDates.has(currentDate)) {
                    streak++;
                    currentDate = getDateOffset(currentDate, -1);
                }

                setStats({
                    focusedHours: Math.round(totalSeconds / 360) / 10,
                    videosWatched: totalVideos,
                    currentStreak: streak
                });

            } catch (error) {
                console.error('Statistics loading error:', error);
            }
        }

        loadStats();

        return () => {
            cancelled = true;
        };
    }, [user?.id]);

    // Load today's shared tasks and this user's completion status
    useEffect(() => {
        let cancelled = false;

        async function loadDailyTasks() {
            if (!user?.id) {
                setTasks([]);
                return;
            }

            try {
                // Use the user's local calendar date
                const today = new Intl.DateTimeFormat('en-CA', {
                    timeZone: 'Europe/Zagreb',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).format(new Date());

                const { data: taskData, error: taskError } = await supabase
                    .from('daily_tasks')
                    .select('id, title, description, reward_points')
                    .eq('task_date', today)
                    .order('created_at', { ascending: true });

                if (taskError) throw taskError;

                const { data: completionData, error: completionError } =
                    await supabase
                        .from('user_daily_tasks')
                        .select('task_id')
                        .eq('user_id', user.id);

                if (completionError) throw completionError;

                if (cancelled) return;

                const completedIds = new Set(
                    (completionData || []).map(item => item.task_id)
                );

                setTasks(
                    (taskData || []).map(task => ({
                        id: task.id,
                        title: task.title,
                        description: task.description || '',
                        rewardPoints: task.reward_points,
                        completed: completedIds.has(task.id)
                    }))
                );
            } catch (error) {
                console.error('Daily tasks loading error:', error);
            }
        }

        loadDailyTasks();

        return () => {
            cancelled = true;
        };
    }, [user?.id, taskDateKey]);

    // Refresh daily tasks at midnight in Croatia
    useEffect(() => {
        const getCroatiaDate = () =>
            new Intl.DateTimeFormat('en-CA', {
                timeZone: 'Europe/Zagreb',
                year: 'numeric',
                month: '2-digit',
                day: '2-digit'
            }).format(new Date());

        let currentDate = getCroatiaDate();

        const interval = setInterval(() => {
            const newDate = getCroatiaDate();

            if (newDate !== currentDate) {
                currentDate = newDate;
                setTaskDateKey(previous => previous + 1);
            }
        }, 30000);

        return () => clearInterval(interval);
    }, []);

        // Load the user's total earned points
    useEffect(() => {
        let cancelled = false;

        async function loadPoints() {
            if (!user?.id) {
                setPoints(0);
                return;
            }

            try {
                const { data, error } = await supabase
                    .from('user_daily_tasks')
                    .select('task_id, daily_tasks(reward_points)')
                    .eq('user_id', user.id);

                if (error) throw error;

                const total = (data || []).reduce((sum, item) => {
                    const task = Array.isArray(item.daily_tasks)
                        ? item.daily_tasks[0]
                        : item.daily_tasks;

                    return sum + (task?.reward_points || 0);
                }, 0);

                if (!cancelled) {
                    setPoints(total);
                }
            } catch (error) {
                console.error('Points loading error:', error);
            }
        }

        loadPoints();

        return () => {
            cancelled = true;
        };
    }, [user?.id, pointsRefreshKey, taskDateKey]);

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
                            progress: 0,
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
    }, [user?.id, groupsRefreshKey]);

        // Load an unwatched daily video for the homepage
    useEffect(() => {
        let cancelled = false;

        async function loadHomeVideo() {
            if (groupsLoading || activePage !== 'home') return;

            if (!user?.id) {
                setHomeVideo(null);
                setHomeVideoState('no-groups');
                setHomeVideoLoading(false);
                return;
            }

            if (groups.length === 0) {
                setHomeVideo(null);
                setHomeVideoState('no-groups');
                setHomeVideoLoading(false);
                return;
            }

            setHomeVideoLoading(true);
            setHomeVideoState('loading');

            try {
                const today = new Intl.DateTimeFormat('en-CA', {
                    timeZone: 'Europe/Zagreb',
                    year: 'numeric',
                    month: '2-digit',
                    day: '2-digit'
                }).format(new Date());

                const groupIds = groups.map(group => group.id);

                const { data: assignments, error: assignmentError } =
                    await supabase
                        .from('daily_video_assignments')
                        .select(`
                            id,
                            group_id,
                            title,
                            url,
                            creator,
                            thumbnail_url,
                            duration_sec
                        `)
                        .in('group_id', groupIds)
                        .eq('status', 'active')
                        .eq('assigned_date', today);

                if (assignmentError) throw assignmentError;

                if (!assignments || assignments.length === 0) {
                    if (!cancelled) {
                        setHomeVideo(null);
                        setHomeVideoState('no-video');
                    }
                    return;
                }

                const assignmentIds = assignments.map(item => item.id);

                const { data: progressData, error: progressError } =
                    await supabase
                        .from('video_watch_progress')
                        .select('assignment_id, user_id, completed')
                        .in('assignment_id', assignmentIds);

                if (progressError) throw progressError;

                const progress = progressData || [];

                // Prefer the first group with a video the user hasn't completed.
                const orderedAssignments = assignments.sort(
                    (a, b) =>
                        groupIds.indexOf(a.group_id) -
                        groupIds.indexOf(b.group_id)
                );

                const unwatchedAssignment = orderedAssignments.find(
                    assignment =>
                        !progress.some(
                            item =>
                                item.assignment_id === assignment.id &&
                                item.user_id === user.id &&
                                item.completed === true
                        )
                );

                if (!unwatchedAssignment) {
                    if (!cancelled) {
                        setHomeVideo(null);
                        setHomeVideoState('all-complete');
                    }
                    return;
                }

                const group = groups.find(
                    item => item.id === unwatchedAssignment.group_id
                );

                const assignmentProgress = progress.filter(
                    item => item.assignment_id === unwatchedAssignment.id
                );

                const watchedCount = assignmentProgress.filter(
                    item => item.completed
                ).length;

                if (!cancelled) {
                    setHomeVideo({
                        id: unwatchedAssignment.id,
                        title: unwatchedAssignment.title,
                        description: group
                            ? `Today's video from ${group.name}.`
                            : 'Your group’s daily video.',
                        duration: unwatchedAssignment.duration_sec
                            ? `${Math.floor(unwatchedAssignment.duration_sec / 60)} min`
                            : 'Duration unavailable',
                        category: group?.name || 'Your group',
                        watchedCount,
                        totalMembers: group?.members || 0,
                        thumbnailUrl: unwatchedAssignment.thumbnail_url
                    });

                    setHomeVideoGroupId(unwatchedAssignment.group_id);
                    setHomeVideoState('ready');
                }
            } catch (error) {
                console.error('Homepage video loading error:', error);

                if (!cancelled) {
                    setHomeVideo(null);
                    setHomeVideoState('error');
                }
            } finally {
                if (!cancelled) {
                    setHomeVideoLoading(false);
                }
            }
        }

        loadHomeVideo();

        return () => {
            cancelled = true;
        };
    }, [user?.id, groups, groupsLoading, taskDateKey, activePage]);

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

    // Save daily task completion in Supabase
    async function toggleTask(id) {
        const task = tasks.find(item => item.id === id);

        if (!task || !user?.id) return;

        const newCompleted = !task.completed;

        // Update the screen immediately
        setTasks(current =>
            current.map(item =>
                item.id === id
                    ? { ...item, completed: newCompleted }
                    : item
            )
        );

        try {
            if (newCompleted) {
                const { error } = await supabase
                    .from('user_daily_tasks')
                    .insert({
                        user_id: user.id,
                        task_id: id
                    });

                if (error) throw error;
            } else {
                const { error } = await supabase
                    .from('user_daily_tasks')
                    .delete()
                    .eq('user_id', user.id)
                    .eq('task_id', id);

                if (error) throw error;
            }
            setPointsRefreshKey(previous => previous + 1);
        } catch (error) {
            console.error('Task update error:', error);

            // Restore the previous state if saving failed
            setTasks(current =>
                current.map(item =>
                    item.id === id
                        ? { ...item, completed: task.completed }
                        : item
                )
            );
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
                video={homeVideo}
                videoState={homeVideoState}
                videoLoading={homeVideoLoading}
                groups={groups}
                tasks={tasks}
                onToggleTask={toggleTask}
                onOpenGroup={openGroup}
                onNavigate={goTo}
                onWatch={() => {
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
                groups={groups}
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
                key={taskDateKey}
                groups={groups}
                groupsLoading={groupsLoading}
                initialGroupId={homeVideoGroupId}
            />
        );
    } else if (activePage === 'tasks') {
        page = <TasksPage tasks={tasks} onToggleTask={toggleTask} />;
    } else if (activePage === 'leaderboard') {
        page = (
            <LeaderboardPage
                groups={groups}
                groupsLoading={groupsLoading}
            />
        );
    } else if (activePage === 'rewards') {
        page = <RewardsPage points={points} />;
    } else {
        page = <ProfilePage />;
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
