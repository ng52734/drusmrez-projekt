
import { useState } from 'react';
import Sidebar from './components/Sidebar.jsx';
import HomePage from './pages/HomePage.jsx';
import GroupsPage from './pages/GroupsPage.jsx';
import DailyVideoPage from './pages/DailyVideoPage.jsx';
import TasksPage from './pages/TasksPage.jsx';
import LeaderboardPage from './pages/LeaderboardPage.jsx';
import RewardsPage from './pages/RewardsPage.jsx';
import ProfilePage from './pages/ProfilePage.jsx';
import LoginPage from './pages/LoginPage.jsx';
//import { groups as initialGroups, tasks as initialTasks } from './data/sampleData.js';
import { useAuth } from './auth/AuthProvider.jsx';
import './styles/focus-club.css';
import {
  profile as sampleProfile,
  dailyVideo as sampleDailyVideo,
  groups as initialGroups,
  tasks as initialTasks
} from './data/sampleData.js';

export default function App() {
  const { user, loading, signInWithGoogle, signOut } = useAuth();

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
  const [tasks, setTasks] = useState(initialTasks);
  const [selectedGroup, setSelectedGroup] = useState(null);
  const [showVideo, setShowVideo] = useState(false);
  const [authError, setAuthError] = useState('');
  const [signingIn, setSigningIn] = useState(false);

const toggleTask = (id) =>
    setTasks(current =>
        current.map(task =>
            task.id === id
                ? { ...task, completed: !task.completed }
                : task
        )
    );

  const openGroup = group => {
    setSelectedGroup(group);
    setActivePage('groups');
  };

  const goTo = page => {
    setSelectedGroup(null);
    setActivePage(page);
  };

  async function handleGoogleSignIn() {
    setAuthError('');
    setSigningIn(true);

    const { error } = await signInWithGoogle();

    if (error) {
      setAuthError(error.message);
      setSigningIn(false);
    }
  }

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

  let page;

  if (activePage === 'home') {
    page = (
      <HomePage
          displayName={
              user.user_metadata?.full_name ||
              user.user_metadata?.name ||
              user.email?.split('@')[0] ||
              'there'
          }
          stats={sampleProfile}
          video={sampleDailyVideo}
          groups={initialGroups}
          tasks={tasks}
          onToggleTask={toggleTask}
          onOpenGroup={openGroup}
          onNavigate={goTo}
          onWatch={() => setShowVideo(true)}
      />
    );
  } else if (activePage === 'groups') {
    page = (
      <GroupsPage
        groups={initialGroups}
        selectedGroup={selectedGroup}
        onOpenGroup={openGroup}
        onBack={() => setSelectedGroup(null)}
      />
    );
  } else if (activePage === 'video') {
    page = <DailyVideoPage 
              video={sampleDailyVideo}
              onWatch={() => setShowVideo(true)} 
            />;
  } else if (activePage === 'tasks') {
    page = <TasksPage tasks={tasks} onToggleTask={toggleTask} />;
  } else if (activePage === 'leaderboard') {
    page = <LeaderboardPage />;
  } else if (activePage === 'rewards') {
    page = <RewardsPage />;
  } else {
    page = <ProfilePage />;
  }

  return (
    <div className="fc-app">
        <Sidebar
            activePage={activePage}
            onNavigate={(page) => {
                setActivePage(page);
                window.location.hash = page;
            }}
            displayName={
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
                {user.user_metadata?.full_name ||
                    user.user_metadata?.name ||
                    user.email?.split('@')[0] ||
                    'User'}
                </b>
                <small>Member</small>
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
            onClick={e => e.stopPropagation()}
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

            <p>
                {sampleDailyVideo.description}
            </p>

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
