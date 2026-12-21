
export default function TaskList({ tasks, compact = false }) {
    if (tasks === undefined) return <p role="status">Loading daily tasks...</p>;
    if (tasks === null) return <p role="alert">Couldn't load daily tasks. Retrying shortly.</p>;
    if (!tasks.length) return <p>No tasks available today.</p>;
    return (
        <div className={`fc-task-list ${compact ? 'compact' : ''}`}>
            {tasks.map(task => (
                <div
                    className="fc-task-row"
                    key={task.id}
                >
                    <span
                        className={`fc-task-check ${task.completed ? 'done' : ''}`}
                        aria-hidden="true"
                    >
                        {task.completed ? '✓' : ''}
                    </span>

                    <span className="fc-task-copy">
                        <span className={task.completed ? 'task-done' : ''}>{task.title}</span>
                        {!compact && <span className="fc-task-description">{task.description}</span>}
                    </span>

                    <small className="fc-task-points">
                        +{task.rewardPoints || 0} pts
                    </small>

                    <small className="fc-task-status">
                        {task.completed ? 'Completed' : 'To do'}
                    </small>
                </div>
            ))}
        </div>
    );
}
