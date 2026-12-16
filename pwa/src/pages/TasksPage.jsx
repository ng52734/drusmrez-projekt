import SectionHeading from '../components/SectionHeading.jsx';
import TaskList from '../components/TaskList.jsx';

export default function TasksPage({
    tasks,
    onToggleTask
}) {
    const done = tasks.filter(t => t.done).length;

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