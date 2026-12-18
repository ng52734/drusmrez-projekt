
export default function TaskList({
    tasks,
    onToggle,
    compact = false
}) {
    return (
        <div className={`fc-task-list ${compact ? 'compact' : ''}`}>
            {tasks.map(task => (
                <div
                    className="fc-task-row"
                    key={task.id}
                >
                    <button
                        className={`fc-task-check ${task.completed ? 'done' : ''}`}
                        onClick={() => onToggle(task.id)}
                        aria-label={`${task.completed ? 'Mark incomplete' : 'Complete'} ${task.title}`}
                    >
                        {task.completed ? '✓' : ''}
                    </button>

                    <span className={task.completed ? 'task-done' : ''}>
                        {task.title}
                    </span>

                    <small className="fc-task-points">
                        +{task.rewardPoints || 0} pts
                    </small>

                    <small>
                        {task.completed ? 'Completed' : 'To do'}
                    </small>
                </div>
            ))}
        </div>
    );
}
