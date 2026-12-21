
import { useEffect, useState } from 'react';
import SectionHeading from '../components/SectionHeading.jsx';
import { supabase } from '../lib/supabase.js';

const rewardDefinitions = [
    {
        id: 1,
        title: 'Curious Mind',
        description: 'Watch 10 daily videos with your groups each week.',
        points: 100,
        icon: '✧',
        goal: 10,
        unit: 'videos watched',
    },
    {
        id: 2,
        title: 'Better Together',
        description: 'Help your group reach its weekly task goal.',
        points: 200,
        icon: '♧',
        unit: 'tasks completed',
    },
    {
        id: 3,
        title: 'Steady Steps',
        description: 'Complete 28 daily tasks each week.',
        points: 150,
        icon: '✓',
        goal: 28,
        unit: 'tasks completed',
    },
];

function getCurrentWeekDates() {
    const formatter = new Intl.DateTimeFormat('en-CA', {
        timeZone: 'Europe/Zagreb',
        year: 'numeric',
        month: '2-digit',
        day: '2-digit',
    });

    const today = formatter.format(new Date());
    const [year, month, day] = today.split('-').map(Number);

    const monday = new Date(Date.UTC(year, month - 1, day));
    const dayOfWeek = monday.getUTCDay();
    const daysSinceMonday = (dayOfWeek + 6) % 7;

    monday.setUTCDate(monday.getUTCDate() - daysSinceMonday);

    const weekStart = monday.toISOString().slice(0, 10);

    const nextMonday = new Date(monday);
    nextMonday.setUTCDate(nextMonday.getUTCDate() + 7);

    return {
        weekStart,
        nextWeekStart: nextMonday.toISOString().slice(0, 10),
    };
}

export default function RewardsPage({
    userId,
    groups = [],
    groupsLoading = false,
}) {
    const [selectedGroupId, setSelectedGroupId] = useState('');

    const [metrics, setMetrics] = useState({
        points: null,
        videosWatched: null,
        tasksCompleted: null,
        groupCompletions: null,
        groupRequiredTasks: null,
        groupMemberCount: null,
        groupRewardAwarded: false,
    });

    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');

    useEffect(() => {
        if (!groups.length) {
            setSelectedGroupId('');
            return;
        }

        if (!groups.some(group => group.id === selectedGroupId)) {
            setSelectedGroupId('');
        }
    }, [groups, selectedGroupId]);

    useEffect(() => {
        if (!userId) return;

        let cancelled = false;

        async function loadRewardMetrics() {
            try {
                setError('');

                const { weekStart, nextWeekStart } =
                    getCurrentWeekDates();

                const [
                    usageResult,
                    completedTasksResult,
                    weeklyTasksResult,
                    bonusResult,
                ] = await Promise.all([
                    supabase
                        .from('daily_usage')
                        .select('videos_watched')
                        .eq('user_id', userId)
                        .gte('usage_date', weekStart)
                        .lt('usage_date', nextWeekStart),

                    supabase
                        .from('user_daily_tasks')
                        .select('task_id')
                        .eq('user_id', userId),

                    supabase
                        .from('user_daily_tasks')
                        .select(
                            'task_id, daily_tasks!inner(task_date)'
                        )
                        .eq('user_id', userId)
                        .gte('daily_tasks.task_date', weekStart)
                        .lt('daily_tasks.task_date', nextWeekStart),

                    supabase
                        .from('group_weekly_reward_awards')
                        .select('points')
                        .eq('user_id', userId),
                ]);

                if (usageResult.error) throw usageResult.error;
                if (completedTasksResult.error) {
                    throw completedTasksResult.error;
                }
                if (weeklyTasksResult.error) {
                    throw weeklyTasksResult.error;
                }
                if (bonusResult.error) throw bonusResult.error;

                const videosWatched = (
                    usageResult.data || []
                ).reduce(
                    (total, row) =>
                        total + (row.videos_watched || 0),
                    0
                );

                const completedTaskRows =
                    completedTasksResult.data || [];

                const taskIds = completedTaskRows.map(
                    row => row.task_id
                );

                let taskPoints = 0;

                if (taskIds.length > 0) {
                    const { data: taskData, error: taskError } =
                        await supabase
                            .from('daily_tasks')
                            .select('reward_points')
                            .in('id', taskIds);

                    if (taskError) throw taskError;

                    taskPoints = (taskData || []).reduce(
                        (total, task) =>
                            total + (task.reward_points || 0),
                        0
                    );
                }

                const bonusPoints = (
                    bonusResult.data || []
                ).reduce(
                    (total, award) =>
                        total + (award.points || 0),
                    0
                );

                const points = taskPoints + bonusPoints;

                const tasksCompleted = (
                    weeklyTasksResult.data || []
                ).length;

                let groupCompletions = null;
                let groupRequiredTasks = null;
                let groupMemberCount = null;
                let groupRewardAwarded = false;

                if (selectedGroupId) {
                    const { data, error: groupError } =
                        await supabase.rpc(
                            'get_group_weekly_task_progress',
                            {
                                p_group_id: selectedGroupId,
                            }
                        );

                    if (groupError) throw groupError;

                    const progress = Array.isArray(data)
                        ? data[0]
                        : data;

                    if (progress) {
                        groupCompletions = Number(
                            progress.completed_tasks
                        ) || 0;

                        groupRequiredTasks = Number(
                            progress.required_tasks
                        ) || 0;

                        groupMemberCount = Number(
                            progress.member_count
                        ) || 0;

                        groupRewardAwarded =
                            progress.reward_awarded === true;
                    }
                }

                if (!cancelled) {
                    setMetrics({
                        points,
                        videosWatched,
                        tasksCompleted,
                        groupCompletions,
                        groupRequiredTasks,
                        groupMemberCount,
                        groupRewardAwarded,
                    });
                }
            } catch (loadError) {
                console.error(
                    'Reward metrics error:',
                    loadError
                );

                if (!cancelled) {
                    setError(
                        loadError.message ||
                        'Could not load challenge progress.'
                    );
                }
            } finally {
                if (!cancelled) setLoading(false);
            }
        }

        setLoading(true);
        loadRewardMetrics();

        const interval = setInterval(
            loadRewardMetrics,
            15000
        );

        return () => {
            cancelled = true;
            clearInterval(interval);
        };
    }, [userId, selectedGroupId]);

    const rewardProgress = {
        1: metrics.videosWatched,
        2: metrics.groupCompletions,
        3: metrics.tasksCompleted,
    };

    return (
        <>
            <SectionHeading
                title="Rewards"
                subtitle="Take on weekly challenges and earn points through consistent progress."
            />

            <div
                className="fc-panel"
                style={{ marginBottom: 24 }}
            >
                <span className="fc-overline">
                    YOUR POINTS BALANCE
                </span>

                <h2
                    style={{
                        margin: '8px 0',
                        color: 'var(--fc-text)',
                        fontWeight: 600,
                    }}
                >
                    {loading && metrics.points === null
                        ? 'Loading points...'
                        : error && metrics.points === null
                            ? 'Points unavailable'
                            : `${(metrics.points ?? 0).toLocaleString()} points`}
                </h2>

                <p className="fc-footnote">
                    Includes daily task points and permanent
                    group challenge rewards.
                </p>
            </div>

            <div
                className="fc-panel"
                style={{ marginBottom: 24 }}
            >
                <label
                    htmlFor="reward-group-select"
                    className="fc-overline"
                >
                    BETTER TOGETHER — SELECT A GROUP
                </label>

                <select
                    id="reward-group-select"
                    value={selectedGroupId}
                    onChange={event =>
                        setSelectedGroupId(event.target.value)
                    }
                    disabled={
                        groupsLoading || groups.length === 0
                    }
                    style={{
                        display: 'block',
                        width: '100%',
                        maxWidth: 360,
                        marginTop: 10,
                        padding: '12px',
                        border: '1px solid var(--fc-border, #e5e1ec)',
                        borderRadius: 12,
                        background: 'var(--fc-surface, #fff)',
                        color: 'var(--fc-text)',
                        font: 'inherit',
                    }}
                >
                    <option value="">
                        {groupsLoading
                            ? 'Loading groups...'
                            : groups.length
                                ? 'Choose a group'
                                : 'No groups available'}
                    </option>

                    {groups.map(group => (
                        <option
                            key={group.id}
                            value={group.id}
                        >
                            {group.name}
                        </option>
                    ))}
                </select>

                {selectedGroupId &&
                    metrics.groupMemberCount !== null && (
                        <p className="fc-footnote">
                            {metrics.groupMemberCount} group members
                            · {metrics.groupRequiredTasks} tasks
                            required this week.
                        </p>
                    )}
            </div>

            {error && (
                <p
                    className="fc-login-error"
                    role="alert"
                >
                    {error}
                </p>
            )}

            <div className="fc-rewards-grid">
                {rewardDefinitions.map(reward => {
                    const progress = rewardProgress[reward.id];

                    const goal = reward.id === 2
                        ? metrics.groupRequiredTasks
                        : reward.goal;

                    const hasProgress =
                        progress !== null &&
                        progress !== undefined &&
                        goal !== null &&
                        goal !== undefined;

                    const unlocked = reward.id === 2
                        ? metrics.groupRewardAwarded
                        : hasProgress && progress >= goal;

                    const percentage =
                        hasProgress && goal > 0
                            ? Math.min(
                                100,
                                Math.round(
                                    (progress / goal) * 100
                                )
                            )
                            : 0;

                    return (
                        <article
                            className={`fc-panel fc-reward ${
                                unlocked ? 'unlocked' : 'locked'
                            }`}
                            key={reward.id}
                        >
                            <span className="fc-reward-icon">
                                {reward.icon}
                            </span>

                            <span className="fc-overline">
                                {unlocked
                                    ? 'COMPLETED'
                                    : 'WEEKLY CHALLENGE'}
                            </span>

                            <h3>{reward.title}</h3>
                            <p>{reward.description}</p>

                            <div className="fc-reward-points">
                                <b>{reward.points} points</b>
                                <span>
                                    {unlocked
                                        ? 'Reward earned'
                                        : 'Not completed yet'}
                                </span>
                            </div>

                            {reward.id === 2 &&
                            !selectedGroupId ? (
                                <p className="fc-footnote">
                                    Choose a group above to see
                                    its weekly progress.
                                </p>
                            ) : (
                                <>
                                    <b className="fc-reward-progress-label">
                                        {loading && !hasProgress
                                            ? 'Loading progress...'
                                            : `${progress ?? 0} / ${goal ?? 0} ${reward.unit}`}
                                    </b>

                                    <div className="fc-progress">
                                        <span
                                            style={{
                                                width: `${percentage}%`,
                                            }}
                                        />
                                    </div>
                                </>
                            )}
                        </article>
                    );
                })}
            </div>
        </>
    );
}
