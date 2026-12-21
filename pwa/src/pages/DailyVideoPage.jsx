
import { useEffect, useState } from 'react';
import { useAuth } from '../auth/AuthProvider.jsx';
import DailyVideoPlayer from '../components/DailyVideoPlayer.jsx';
import SectionHeading from '../components/SectionHeading.jsx';
import { supabase } from '../lib/supabase.js';
import { useDailyLimit } from '../lib/useDailyLimit.js';
import { mergeProgress } from '../lib/videoProgress.js';

function getTodayDate() {
    return new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Zagreb',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit'
    }).format(new Date());
}

function getYouTubeVideoId(value) {
    try {
        const url = new URL(value);

        if (url.hostname === 'youtu.be') {
            return url.pathname.slice(1).split('/')[0] || null;
        }

        if (
            url.hostname === 'youtube.com' ||
            url.hostname === 'www.youtube.com' ||
            url.hostname === 'm.youtube.com'
        ) {
            if (url.pathname === '/watch') {
                return url.searchParams.get('v');
            }

            const parts = url.pathname.split('/');

            if (['embed', 'shorts'].includes(parts[1])) {
                return parts[2] || null;
            }
        }

        return null;
    } catch {
        return null;
    }
}

function formatWatchTime(seconds) {
    const safeSeconds = Math.max(0, seconds || 0);
    const minutes = Math.floor(safeSeconds / 60);
    const remainingSeconds = safeSeconds % 60;

    if (minutes === 0) {
        return `${remainingSeconds}s`;
    }

    return `${minutes}m ${remainingSeconds}s`;
}

export default function DailyVideoPage({
    groups = [],
    groupsLoading = false,
    initialGroupId = '',
}) {
    const { user } = useAuth();

    const [requestedGroupId, setSelectedGroupId] = useState(initialGroupId);
    const selectedGroup = groups.find(group => group.id === requestedGroupId) ?? groups[0];
    const selectedGroupId = selectedGroup?.id;
    const [groupDropdownOpen, setGroupDropdownOpen] = useState(false);
    const [assignment, setAssignment] = useState(null);
    const [loadingAssignment, setLoadingAssignment] = useState(false);
    const [assignmentError, setAssignmentError] = useState('');

    const [groupMembers, setGroupMembers] = useState([]);
    const [watchProgress, setWatchProgress] = useState([]);
    const myProgress = watchProgress.find(row =>
        row.assignment_id === assignment?.id && row.user_id === user?.id
    );
    const { limit, confirmStart } = useDailyLimit(user?.id, assignment?.id, myProgress);
    const canParticipate = myProgress?.completed === true;
    const [loadingProgress, setLoadingProgress] = useState(false);
    const [progressError, setProgressError] = useState('');

    const [title, setTitle] = useState('');
    const [videoUrl, setVideoUrl] = useState('');
    const [creator, setCreator] = useState('');
    const [duration, setDuration] = useState('');

    const [submitting, setSubmitting] = useState(false);
    const [submitError, setSubmitError] = useState('');
    const [submitSuccess, setSubmitSuccess] = useState('');

    const [refreshKey, setRefreshKey] = useState(0);
    const [liveRefreshKey, setLiveRefreshKey] = useState(0);

    const [comments, setComments] = useState([]);
    const [loadingComments, setLoadingComments] = useState(false);
    const [commentsError, setCommentsError] = useState('');
    const [commentText, setCommentText] = useState('');
    const [submittingComment, setSubmittingComment] = useState(false);
    const [commentSuccess, setCommentSuccess] = useState('');
    const [commentsRefreshKey, setCommentsRefreshKey] = useState(0);

    const [votes, setVotes] = useState([]);
    const [loadingVotes, setLoadingVotes] = useState(false);
    const [votesError, setVotesError] = useState('');
    const [submittingVote, setSubmittingVote] = useState(false);
    const [voteSuccess, setVoteSuccess] = useState('');

    useEffect(() => {
        let cancelled = false;

        async function loadComments() {
            if (!assignment?.id || !selectedGroupId || !user) {
                setComments([]);
                return;
            }

            setLoadingComments(true);
            setCommentsError('');

            try {
                const { data, error } = await supabase
                    .from('comments')
                    .select(`
                        id,
                        assignment_id,
                        user_id,
                        content,
                        created_at
                    `)
                    .eq('assignment_id', assignment.id)
                    .order('created_at', { ascending: true });

                if (error) throw error;

                if (!cancelled) {
                    setComments(data || []);
                }
            } catch (error) {
                console.error('Comments loading error:', error);

                if (!cancelled) {
                    setCommentsError(
                        error.message || 'Could not load comments.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoadingComments(false);
                }
            }
        }

        loadComments();

        return () => {
            cancelled = true;
        };
    }, [assignment?.id, selectedGroupId, user, commentsRefreshKey]);


    useEffect(() => {
        if (!assignment?.id || !user) {
            return;
        }

        const channel = supabase
            .channel(`comments-${assignment.id}`)
            .on(
                'postgres_changes',
                {
                    event: 'INSERT',
                    schema: 'public',
                    table: 'comments',
                    filter: `assignment_id=eq.${assignment.id}`,
                },
                payload => {
                    const newComment = payload.new;

                    setComments(previous => {
                        const alreadyExists = previous.some(
                            comment => comment.id === newComment.id
                        );

                        if (alreadyExists) {
                            return previous;
                        }

                        return [...previous, newComment];
                    });
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [assignment?.id, user]);


    useEffect(() => {
        let cancelled = false;

        async function loadAssignment() {
            if (!selectedGroupId || !user?.id) {
                setAssignment(null);
                setGroupMembers([]);
                setWatchProgress([]);
                return;
            }

            setLoadingAssignment(true);
            setAssignmentError('');
            setAssignment(null);
            setWatchProgress([]);
            setGroupMembers([]);

            try {
                const { data, error } = await supabase
                    .from('daily_video_assignments')
                    .select(`
                        id,
                        group_id,
                        curator_id,
                        assigned_date,
                        status,
                        youtube_video_id,
                        title,
                        url,
                        creator,
                        thumbnail_url,
                        duration_sec
                    `)
                    .eq('group_id', selectedGroupId)
                    .eq('assigned_date', getTodayDate())
                    .neq('status', 'cancelled')
                    .maybeSingle();

                if (error) throw error;

                if (!cancelled) {
                    setAssignment(data);
                }
            } catch (error) {
                console.error('Daily video loading error:', error);

                if (!cancelled) {
                    setAssignmentError(
                        error.message || 'Could not load today’s video.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoadingAssignment(false);
                }
            }
        }

        loadAssignment();

        return () => {
            cancelled = true;
        };
    }, [selectedGroupId, user?.id, refreshKey]);

    useEffect(() => {
        let cancelled = false;

        async function loadWatchProgress() {
            if (!selectedGroupId || !assignment?.id || !user) {
                setGroupMembers([]);
                setWatchProgress([]);
                setProgressError('');
                return;
            }

            setLoadingProgress(true);
            setProgressError('');

            try {
                const [membersResult, progressResult] = await Promise.all([
                    supabase.rpc('get_group_members', {
                        p_group_id: selectedGroupId,
                    }),

                    supabase
                        .from('video_watch_progress')
                        .select(`
                            id,
                            assignment_id,
                            group_id,
                            user_id,
                            watched_seconds,
                            completed,
                            completed_at,
                            updated_at
                        `)
                        .eq('assignment_id', assignment.id)
                        .eq('group_id', selectedGroupId),
                ]);

                if (membersResult.error) {
                    throw membersResult.error;
                }

                if (progressResult.error) {
                    throw progressResult.error;
                }

                if (!cancelled) {
                    setGroupMembers(membersResult.data || []);
                    setWatchProgress(previous => mergeProgress(
                        progressResult.data || [],
                        previous.find(row => row.assignment_id === assignment.id && row.user_id === user.id)
                    ));
                }
            } catch (error) {
                console.error('Watch progress loading error:', error);

                if (!cancelled) {
                    setProgressError(
                        error.message || 'Could not load group watch progress.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoadingProgress(false);
                }
            }
        }

        loadWatchProgress();

        return () => {
            cancelled = true;
        };
    }, [selectedGroupId, assignment?.id, user, refreshKey, liveRefreshKey]);


    useEffect(() => {
        let cancelled = false;

        async function loadVotes() {
            if (!assignment?.id || !selectedGroupId || !user) {
                setVotes([]);
                return;
            }

            setLoadingVotes(true);
            setVotesError('');

            try {
                const { data, error } = await supabase
                    .from('video_votes')
                    .select('id, assignment_id, user_id, vote, created_at')
                    .eq('assignment_id', assignment.id);

                if (error) throw error;

                if (!cancelled) {
                    setVotes(data || []);
                }
            } catch (error) {
                console.error('Vote loading error:', error);

                if (!cancelled) {
                    setVotesError(
                        error.message || 'Could not load votes.'
                    );
                }
            } finally {
                if (!cancelled) {
                    setLoadingVotes(false);
                }
            }
        }

        loadVotes();

        return () => {
            cancelled = true;
        };
    }, [assignment?.id, selectedGroupId, user, liveRefreshKey]);

    useEffect(() => {
        if (!assignment?.id) return;

        const interval = setInterval(() => {
            setLiveRefreshKey(previous => previous + 1);
        }, 15000);

        return () => clearInterval(interval);
    }, [assignment?.id]);


    async function handleVote(vote) {
        if (!assignment?.id || !canParticipate || submittingVote) return;

        setSubmittingVote(true);
        setVotesError('');
        setVoteSuccess('');

        try {
            const { error } = await supabase.rpc('submit_video_vote', {
                p_assignment_id: assignment.id,
                p_vote: vote,
            });

            if (error) throw error;

            // Update the displayed vote immediately.
            setVotes(previous => {
                const existingVote = previous.find(
                    item => item.user_id === user.id
                );

                if (existingVote) {
                    return previous.map(item =>
                        item.user_id === user.id
                            ? { ...item, vote }
                            : item
                    );
                }

                return [
                    ...previous,
                    {
                        id: `temporary-${user.id}`,
                        assignment_id: assignment.id,
                        user_id: user.id,
                        vote,
                        created_at: new Date().toISOString(),
                    },
                ];
            });

            setVoteSuccess('Your vote has been saved!');
        } catch (error) {
            console.error('Vote submission error:', error);

            setVotesError(
                error.message || 'Could not save your vote.'
            );
        } finally {
            setSubmittingVote(false);
        }
    }


    async function handleSubmitComment(event) {
        event.preventDefault();

        const cleanComment = commentText.trim();

        setCommentsError('');
        setCommentSuccess('');

        if (!cleanComment) {
            setCommentsError('Please write a comment first.');
            return;
        }

        if (!assignment?.id) {
            setCommentsError('There is no daily video assigned.');
            return;
        }

        if (!canParticipate) {
            setCommentsError(
                'You need to complete the daily video before commenting.'
            );
            return;
        }

        setSubmittingComment(true);

        try {
            const { error } = await supabase.rpc(
                'submit_video_comment',
                {
                    p_assignment_id: assignment.id,
                    p_content: cleanComment,
                }
            );

            if (error) throw error;

            setCommentText('');
            setCommentSuccess('Your comment was posted!');

            setCommentsRefreshKey(previous => previous + 1);
        } catch (error) {
            console.error('Comment submission error:', error);

            setCommentsError(
                error.message || 'Could not submit your comment.'
            );
        } finally {
            setSubmittingComment(false);
        }
    }

    async function handleSubmitVideo(event) {
        event.preventDefault();

        setSubmitError('');
        setSubmitSuccess('');

        const cleanTitle = title.trim();
        const cleanUrl = videoUrl.trim();
        const videoId = getYouTubeVideoId(cleanUrl);

        if (!cleanTitle) {
            setSubmitError('Please enter a video title.');
            return;
        }

        if (!videoId) {
            setSubmitError(
                'Please enter a valid YouTube video URL.'
            );
            return;
        }

        const durationValue = duration.trim()
            ? Number(duration)
            : null;

        if (
            durationValue !== null &&
            (!Number.isInteger(durationValue) || durationValue <= 0)
        ) {
            setSubmitError('Duration must be a positive number of seconds.');
            return;
        }

        setSubmitting(true);

        try {
            const { error } = await supabase.rpc(
                'create_daily_video_assignment',
                {
                    p_group_id: selectedGroupId,
                    p_youtube_video_id: videoId,
                    p_title: cleanTitle,
                    p_url: cleanUrl,
                    p_creator: creator.trim() || null,
                    p_thumbnail_url:
                        `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`,
                    p_duration_sec: durationValue,
                }
            );

            if (error) throw error;

            setSubmitSuccess('Today’s video was submitted successfully!');
            setTitle('');
            setVideoUrl('');
            setCreator('');
            setDuration('');

            setRefreshKey(previous => previous + 1);
        } catch (error) {
            console.error('Video submission error:', error);

            setSubmitError(
                error.message || 'Could not submit the daily video.'
            );
        } finally {
            setSubmitting(false);
        }
    }

    if (groupsLoading) {
        return <p>Loading your groups...</p>;
    }

    if (groups.length === 0) {
        return (
            <>
                <SectionHeading
                    title="Daily Video"
                    subtitle="One thoughtful video, chosen by your group."
                />

                <section className="fc-panel">
                    <h3>Join or create a group first</h3>
                    <p>
                        Your daily video is selected separately by each group.
                        Once you belong to a group, its daily video will appear
                        here.
                    </p>
                </section>
            </>
        );
    }

    const isCurator =
        selectedGroup?.curatorUserId === user?.id;

    const completedCount = watchProgress.filter(
        progress => progress.completed
    ).length;

    return (
        <>
            <SectionHeading
                title="Daily Video"
                subtitle="One thoughtful video, chosen by your group."
            />

            <section className="fc-panel fc-daily-video-selector">
                <label id="daily-video-group-label">
                    Choose a group
                </label>

                <div className="fc-custom-dropdown">
                    <button
                        type="button"
                        className="fc-custom-dropdown-trigger"
                        aria-haspopup="listbox"
                        aria-expanded={groupDropdownOpen}
                        aria-labelledby="daily-video-group-label"
                        onClick={() =>
                            setGroupDropdownOpen(previous => !previous)
                        }
                    >
                        <span>
                            {selectedGroup?.name || 'Choose a group'}
                        </span>
                        <span className="fc-dropdown-arrow">
                            {groupDropdownOpen ? '▲' : '▼'}
                        </span>
                    </button>

                    {groupDropdownOpen && (
                        <div
                            className="fc-custom-dropdown-menu"
                            role="listbox"
                            aria-label="Choose a group"
                        >
                            {groups.map(group => (
                                <button
                                    type="button"
                                    role="option"
                                    aria-selected={group.id === selectedGroupId}
                                    className={`fc-custom-dropdown-option ${
                                        group.id === selectedGroupId
                                            ? 'fc-custom-dropdown-option-active'
                                            : ''
                                    }`}
                                    key={group.id}
                                    onClick={() => {
                                        setGroupDropdownOpen(false);
                                        if (group.id === selectedGroupId) return;
                                        setSelectedGroupId(group.id);
                                        setVoteSuccess('');
                                        setCommentSuccess('');

                                        setAssignment(null);
                                        setGroupMembers([]);
                                        setWatchProgress([]);
                                        setVotes([]);
                                        setComments([]);

                                        setSubmitError('');
                                        setSubmitSuccess('');
                                        setAssignmentError('');
                                        setProgressError('');
                                        setVotesError('');
                                        setCommentsError('');
                                    }}
                                >
                                    {group.name}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            </section>

            {loadingAssignment ? (
                <section className="fc-panel">
                    <p>Loading today's video...</p>
                </section>
            ) : assignmentError ? (
                <section className="fc-panel">
                    <p className="fc-login-error">{assignmentError}</p>
                </section>
            ) : assignment ? (
                <section className="fc-panel fc-daily-video">
                    <span className="fc-overline">
                        TODAY'S GROUP PICK
                    </span>

                    <h2>{assignment.title}</h2>

                    {assignment.creator && (
                        <p>By {assignment.creator}</p>
                    )}

                    {assignment.duration_sec && (
                        <p className="fc-footnote">
                            {Math.floor(assignment.duration_sec / 60)} min
                            {' '}
                            {assignment.duration_sec % 60} sec
                        </p>
                    )}

                    {!limit ? (
                        <p role="status">{limit === null
                            ? 'Could not check your daily limit. Retrying shortly.'
                            : 'Checking your daily limit…'}</p>
                    ) : limit.blocked ? (
                        <p role="status" className="fc-footnote">
                            Daily limit reached. Focus Club, Shorts and Reels share a limit
                            that resets at midnight (Europe/Zagreb).
                        </p>
                    ) : (
                        <>
                            <DailyVideoPlayer
                                key={`${assignment.id}-${user?.id}`}
                                assignment={assignment}
                                userId={user?.id}
                                maxSeconds={limit.maxSeconds}
                                confirmStart={confirmStart}
                                progress={myProgress}
                                onProgress={row => setWatchProgress(previous => mergeProgress(previous, row))}
                            />
                            {!canParticipate && assignment.status !== 'completed' && (
                                <p className="fc-footnote">
                                    Watch to the end on this page to vote and comment.
                                    Watching on YouTube won't update your progress.
                                </p>
                            )}

                            <a
                                href={assignment.url}
                                target="_blank"
                                rel="noreferrer"
                            >
                                Open on YouTube
                            </a>
                        </>
                    )}
                </section>
            ) : (
                <section className="fc-panel">
                    <h3>No video assigned today</h3>

                    {isCurator ? (
                        <p>
                            You're today's curator! Choose a YouTube video
                            for your group below.
                        </p>
                    ) : (
                        <p>
                            Today's curator is {selectedGroup?.curator || 'not assigned'}.
                            The daily video will appear here once it has
                            been selected.
                        </p>
                    )}
                </section>
            )}


            {assignment && (
                <section className="fc-panel fc-voting">
                    <h3>What did you think?</h3>

                    <p className="fc-voting-subtitle">
                        Would you recommend today's video to your group?
                    </p>

                    {loadingVotes ? (
                        <p>Loading votes...</p>
                    ) : (
                        <>
                            <div className="fc-voting-results">
                                <div className="fc-voting-result">
                                    <strong>
                                        {votes.filter(item => item.vote === 'yes').length}
                                    </strong>
                                    <span>Recommend</span>
                                </div>

                                <div className="fc-voting-result">
                                    <strong>
                                        {votes.filter(item => item.vote === 'no').length}
                                    </strong>
                                    <span>Don't recommend</span>
                                </div>
                            </div>

                            {votesError && (
                                <p className="fc-login-error">{votesError}</p>
                            )}

                            <div className="fc-voting-buttons">
                                <button
                                    type="button"
                                    className={`fc-button ${
                                        votes.some(
                                            item =>
                                                item.user_id === user?.id &&
                                                item.vote === 'yes'
                                        )
                                            ? 'fc-vote-selected'
                                            : ''
                                    }`}
                                    onClick={() => handleVote('yes')}
                                    disabled={!canParticipate || submittingVote}
                                >
                                    Recommend
                                </button>

                                <button
                                    type="button"
                                    className={`fc-button fc-vote-no ${
                                        votes.some(
                                            item =>
                                                item.user_id === user?.id &&
                                                item.vote === 'no'
                                        )
                                            ? 'fc-vote-selected'
                                            : ''
                                    }`}
                                    onClick={() => handleVote('no')}
                                    disabled={!canParticipate || submittingVote}
                                >
                                    Don't recommend
                                </button>
                            </div>

                            {voteSuccess && (
                                <p className="fc-success-message">
                                    {voteSuccess}
                                </p>
                            )}

                            <p className="fc-voting-note">
                                You can change your vote at any time.
                            </p>
                        </>
                    )}
                </section>
            )}


            {assignment && (
                <section className="fc-panel fc-watch-progress">
                    <div className="fc-watch-progress-heading">
                        <div>
                            <h3>Group watch progress</h3>
                            <p>
                                See how everyone is getting along with today's
                                video.
                            </p>
                        </div>

                        <span className="fc-watch-progress-count">
                            {completedCount}/{groupMembers.length} completed
                        </span>
                    </div>

                    {loadingProgress ? (
                        <p>Loading group progress...</p>
                    ) : progressError ? (
                        <p className="fc-login-error">{progressError}</p>
                    ) : groupMembers.length === 0 ? (
                        <p>No group members found.</p>
                    ) : (
                        <div className="fc-watch-progress-list">
                            {groupMembers.map(member => {
                                const progress = watchProgress.find(
                                    item => item.user_id === member.user_id
                                );

                                const completed = progress?.completed === true;
                                const watchedSeconds =
                                    progress?.watched_seconds || 0;

                                const percentage = completed ? 100 : assignment.duration_sec
                                    ? Math.min(99, Math.round(100 * watchedSeconds / assignment.duration_sec))
                                    : 0;

                                const memberName =
                                    member.display_name ||
                                    member.username ||
                                    'Group member';

                                return (
                                    <div
                                        className="fc-watch-progress-member"
                                        key={member.user_id}
                                    >
                                        <div className="fc-watch-progress-member-top">
                                            <div className="fc-watch-progress-identity">
                                                {member.avatar_url ? (
                                                    <img
                                                        src={member.avatar_url}
                                                        alt=""
                                                        className="fc-watch-progress-avatar"
                                                    />
                                                ) : (
                                                    <div className="fc-watch-progress-avatar fc-watch-progress-avatar-placeholder">
                                                        {memberName
                                                            .charAt(0)
                                                            .toUpperCase()}
                                                    </div>
                                                )}

                                                <div>
                                                    <strong>{memberName}</strong>
                                                    {member.user_id === user?.id && (
                                                        <span className="fc-watch-progress-you">
                                                            You
                                                        </span>
                                                    )}
                                                </div>
                                            </div>

                                            <span
                                                className={
                                                    completed
                                                        ? 'fc-watch-status fc-watch-status-completed'
                                                        : 'fc-watch-status'
                                                }
                                            >
                                                {completed
                                                    ? 'Completed'
                                                    : progress
                                                        ? 'In progress'
                                                        : 'Not started'}
                                            </span>
                                        </div>

                                        <div className="fc-watch-progress-track">
                                            <div
                                                className="fc-watch-progress-fill"
                                                style={{
                                                    width: `${percentage}%`,
                                                }}
                                            />
                                        </div>

                                        <div className="fc-watch-progress-details">
                                            <span>
                                                {formatWatchTime(watchedSeconds)}
                                                {' '}watched
                                            </span>

                                            {(assignment.duration_sec || completed) && (
                                                <span>{percentage}%</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}

                    <p className="fc-watch-progress-note">
                        Progress is saved every five seconds, on pause and at the end of the video.
                    </p>
                </section>
            )}

            {assignment && (
                <section className="fc-panel fc-comments">
                    <h3>Group discussion</h3>

                    <p className="fc-comments-subtitle">
                        Share your thoughts about today's video.
                    </p>

                    {loadingComments ? (
                        <p>Loading comments...</p>
                    ) : commentsError && comments.length === 0 ? (
                        <p className="fc-login-error">{commentsError}</p>
                    ) : comments.length === 0 ? (
                        <p className="fc-comments-empty">
                            No comments yet. Be the first to share your thoughts!
                        </p>
                    ) : (
                        <div className="fc-comments-list">
                            {comments.map(comment => {
                                const author = groupMembers.find(
                                    member => member.user_id === comment.user_id
                                );

                                const authorName =
                                    author?.display_name ||
                                    author?.username ||
                                    'Group member';

                                return (
                                    <article
                                        className="fc-comment"
                                        key={comment.id}
                                    >
                                        <div className="fc-comment-avatar">
                                            {author?.avatar_url ? (
                                                <img
                                                    src={author.avatar_url}
                                                    alt=""
                                                />
                                            ) : (
                                                <span>
                                                    {authorName
                                                        .charAt(0)
                                                        .toUpperCase()}
                                                </span>
                                            )}
                                        </div>

                                        <div className="fc-comment-content">
                                            <div className="fc-comment-header">
                                                <strong>{authorName}</strong>

                                                <span>
                                                    {new Date(
                                                        comment.created_at
                                                    ).toLocaleString()}
                                                </span>
                                            </div>

                                            <p>{comment.content}</p>
                                        </div>
                                    </article>
                                );
                            })}
                        </div>
                    )}

                    {commentsError && comments.length > 0 && (
                        <p className="fc-login-error">{commentsError}</p>
                    )}

                    {canParticipate ? (
                        <form
                            className="fc-comment-form"
                            onSubmit={handleSubmitComment}
                        >
                            <label htmlFor="daily-video-comment">
                                Write a comment
                            </label>

                            <textarea
                                id="daily-video-comment"
                                value={commentText}
                                onChange={event => {
                                    setCommentText(event.target.value);
                                    setCommentsError('');
                                    setCommentSuccess('');
                                }}
                                placeholder="What did you think of the video?"
                                maxLength={2000}
                                rows={3}
                            />

                            {commentsError && (
                                <p className="fc-login-error">
                                    {commentsError}
                                </p>
                            )}

                            {commentSuccess && (
                                <p className="fc-success-message">
                                    {commentSuccess}
                                </p>
                            )}

                            <button
                                type="submit"
                                className="fc-button"
                                disabled={submittingComment}
                            >
                                {submittingComment
                                    ? 'Posting...'
                                    : 'Post comment'}
                            </button>
                        </form>
                    ) : (
                        <p className="fc-comments-locked">
                            Complete today's video to join the discussion.
                        </p>
                    )}
                </section>
            )}

            {!assignment && isCurator && (
                <section className="fc-panel fc-video-submit-form">
                    <h3>Choose today's video</h3>

                    <p>
                        Share a YouTube video for everyone in your group
                        to watch.
                    </p>

                    <form onSubmit={handleSubmitVideo}>
                        <div className="fc-form-field">
                            <label htmlFor="daily-video-title">
                                Video title
                            </label>

                            <input
                                id="daily-video-title"
                                value={title}
                                onChange={event =>
                                    setTitle(event.target.value)
                                }
                                placeholder="Enter the video title"
                                maxLength={200}
                                required
                            />
                        </div>

                        <div className="fc-form-field">
                            <label htmlFor="daily-video-url">
                                YouTube URL
                            </label>

                            <input
                                id="daily-video-url"
                                type="url"
                                value={videoUrl}
                                onChange={event =>
                                    setVideoUrl(event.target.value)
                                }
                                placeholder="https://www.youtube.com/watch?v=..."
                                required
                            />
                        </div>

                        <div className="fc-form-field">
                            <label htmlFor="daily-video-creator">
                                Creator (optional)
                            </label>

                            <input
                                id="daily-video-creator"
                                value={creator}
                                onChange={event =>
                                    setCreator(event.target.value)
                                }
                                placeholder="Channel or creator name"
                                maxLength={150}
                            />
                        </div>

                        <div className="fc-form-field">
                            <label htmlFor="daily-video-duration">
                                Duration in seconds (optional)
                            </label>

                            <input
                                id="daily-video-duration"
                                type="number"
                                min="1"
                                step="1"
                                value={duration}
                                onChange={event =>
                                    setDuration(event.target.value)
                                }
                                placeholder="e.g. 600"
                            />
                        </div>

                        {submitError && (
                            <p className="fc-login-error">
                                {submitError}
                            </p>
                        )}

                        {submitSuccess && (
                            <p className="fc-success-message">
                                {submitSuccess}
                            </p>
                        )}

                        <button
                            type="submit"
                            className="fc-button"
                            disabled={submitting}
                        >
                            {submitting
                                ? 'Submitting...'
                                : "Submit today's video"}
                        </button>
                    </form>
                </section>
            )}

            <div className="fc-info-panel">
                <b>Watch together, at your own pace</b>
                <p>
                    Your group can follow everyone's progress as members
                    watch the daily pick.
                </p>
            </div>
        </>
    );
}
