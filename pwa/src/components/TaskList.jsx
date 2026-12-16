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
                        className={`fc-task-check ${task.done ? 'done' : ''}`}
                        onClick={() => onToggle(task.id)}
                        aria-label={`${task.done ? 'Mark incomplete' : 'Complete'} ${task.label}`}
                    >
                        {task.done ? '✓' : ''}
                    </button>

                    <span className={task.done ? 'task-done' : ''}>
                        {task.label}
                    </span>

                    <small>
                        {task.done ? 'Completed' : 'To do'}
                    </small>
                </div>
            ))}
        </div>
    );
}