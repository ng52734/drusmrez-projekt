
import SectionHeading from '../components/SectionHeading.jsx';
import TaskList from '../components/TaskList.jsx';

export default function TasksPage({
    tasks,
    onToggleTask
}) {
    const done = tasks.filter(task => task.completed).length;
    const allDone = tasks.length > 0 && done === tasks.length;

    return (
        <div className="fc-narrow">
            <SectionHeading
                title="Daily Tasks"
                subtitle="Small actions that make your group experience better."
            />

            <div className="fc-panel">
                <b>
                    {done} of {tasks.length} completed
                </b>

                <div className="fc-progress">
                    <span
                        style={{
                            width: `${tasks.length ? done / tasks.length * 100 : 0}%`
                        }}
                    />
                </div>

                {allDone && (
                    <p className="fc-tasks-complete">
                        Great work! You've completed all your daily tasks.
                    </p>
                )}

                <TaskList
                    tasks={tasks}
                    onToggle={onToggleTask}
                />
            </div>

            <p className="fc-footnote">
                Your tasks refresh daily. There's no rush — take them one at a time.
            </p>
        </div>
    );
}
