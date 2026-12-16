import { useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import HomePage from './pages/HomePage.jsx';
import GroupsPage from './pages/GroupsPage.jsx';
import DailyVideoPage from './pages/DailyVideoPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import RewardsPage from './pages/RewardsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import { groups as initialGroups, tasks as initialTasks } from './data/sampleData.js';
import './styles/focus-club.css';

// Main app shell. Screen components live in /pages; shared UI lives in /components.
// This prototype uses sample data only. Supabase integration will be added later.
export default function App() {
  const [activePage, setActivePage] = useState('home');
  const [tasks, setTasks] = useState(initialTasks);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [showVideo, setShowVideo] = useState(false);
  const toggleTask = (id) => setTasks(current => current.map(task => task.id === id ? { ...task, done: !task.done } : task));
  const openGroup = group => { setSelectedGroup(group); setActivePage('groups'); };
  const goTo = page => { setSelectedGroup(null); setActivePage(page); };

  let page;
  if (activePage === 'home') page = <HomePage groups={initialGroups} tasks={tasks} onToggleTask={toggleTask} onOpenGroup={openGroup} onNavigate={goTo} onWatch={() => setShowVideo(true)} />;
  else if (activePage === 'groups') page = <GroupsPage groups={initialGroups} selectedGroup={selectedGroup} onOpenGroup={openGroup} onBack={() => setSelectedGroup(null)} />;
  else if (activePage === 'video') page = <DailyVideoPage onWatch={() => setShowVideo(true)} />;
  else if (activePage === 'tasks') page = <TasksPage tasks={tasks} onToggleTask={toggleTask} />;
  else if (activePage === 'leaderboard') page = <LeaderboardPage />;
  else if (activePage === 'rewards') page = <RewardsPage />;
  else page = <ProfilePage />;

return (
    <div className="fc-app">
        <Sidebar
            activePage={activePage}
            onNavigate={goTo}
        />

        <main className="fc-main">
            <header className="fc-topbar">
                <div>
                    <span className="fc-overline">
                        YOUR SPACE
                    </span>

                    <h1>
                        {selectedGroup
                            ? selectedGroup.name
                            : ({
                                home: 'Good to see you',
                                groups: 'My Groups',
                                video: 'Daily Video',
                                tasks: 'Daily Tasks',
                                leaderboard: 'Leaderboard',
                                rewards: 'Rewards',
                                profile: 'My Profile'
                            }[activePage])
                        }
                    </h1>
                </div>

                <div className="fc-top-user">
                    <span className="fc-avatar avatar-lilac">
                        A
                    </span>

                    <span>
                        <b>Alex Morgan</b>
                        <small>Member</small>
                    </span>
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
                    onClick={e => e.stopPropagation()}
                >
                    <button
                        className="fc-modal-close"
                        onClick={() => setShowVideo(false)}
                        aria-label="Close"
                    >
                        ×
                    </button>

                    <span className="fc-overline">
                        TODAY'S PICK
                    </span>

                    <h2 id="video-modal-title">
                        The art of doing one thing well
                    </h2>

                    <p>
                        Video playback will be connected when the
                        video content source is decided.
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
);}
