
import SectionHeading from '../components/SectionHeading.jsx';
import TaskList from '../components/TaskList.jsx';

export default function TasksPage({ tasks, onOpenVideo }) {
    const done = tasks?.filter(task => task.completed).length;
    const allDone = tasks?.length > 0 && done === tasks.length;

    return (
        <div className="fc-narrow">
            <SectionHeading
                title="Daily Tasks"
                subtitle="Tasks are checked off automatically. Earn points once per task each day."
            />

            <div className="fc-panel">
                {tasks?.length > 0 && (
                    <>
                        <b>{done} of {tasks.length} completed</b>
                        <div className="fc-progress">
                            <span style={{ width: `${100 * done / tasks.length}%` }} />
                        </div>
                    </>
                )}

                {allDone && (
                    <p className="fc-tasks-complete">
                        Great work! You've completed all your daily tasks.
                    </p>
                )}

                <TaskList tasks={tasks} />
                {tasks?.length > 0 && !allDone && (
                    <button className="fc-text-button" onClick={onOpenVideo}>Open Daily Video →</button>
                )}
            </div>

            <p className="fc-footnote">
                Tasks reset at midnight in Zagreb. Your earned points carry over.
            </p>
        </div>
    );
}
