
export const profile = {
  name: "Alex Morgan",
  username: "alexmorgan",
  avatar: "A",
  focusedHours: 4.5,
  videosWatched: 12,
  currentStreak: 7,
  points: 340,
};

export const dailyVideo = {
  title: "The Art of Slowing Down",
  creator: "The School of Life",
  duration: "18 min",
  category: "Personal growth",
  description:
    "A thoughtful video about slowing down, being more intentional, and making time for what matters.",
  thumbnail: "",
  url: "",
};

export const groups = [
  {
    id: 1,
    name: "Design-minded",
    description: "Curious people who love creativity and design.",
    members: 8,
    curator: "Maya",
    color: "lavender",
    progress: 75,
  },
  {
    id: 2,
    name: "Slow Sundays",
    description: "A space for thoughtful videos and calm discussions.",
    members: 6,
    curator: "Leo",
    color: "blue",
    progress: 60,
  },
  {
    id: 3,
    name: "Curious Club",
    description: "Learning something new together every day.",
    members: 10,
    curator: "Sam",
    color: "green",
    progress: 90,
  },
];

export const tasks = [
  {
    id: 1,
    title: "Watch today's group video",
    description: "Watch the selected daily video.",
    completed: true,
  },
  {
    id: 2,
    title: "Leave a thoughtful comment",
    description: "Share what you learned from the video.",
    completed: false,
  },
  {
    id: 3,
    title: "Recommend one video",
    description: "Find something interesting to share with your group.",
    completed: false,
  },
];

export const leaderboard = [
  { id: 1, name: "Maya", points: 420, avatar: "M" },
  { id: 2, name: "Leo", points: 385, avatar: "L" },
  { id: 3, name: "Alex", points: 340, avatar: "A" },
  { id: 4, name: "Sam", points: 310, avatar: "S" },
];

export const rewards = [
  {
    id: 1,
    title: "Curious Mind",
    description: "Complete your first five daily videos.",
    points: 100,
    icon: "book-open",
    unlocked: true,
  },
  {
    id: 2,
    title: "Better Together",
    description: "Complete a group challenge together.",
    points: 200,
    icon: "users",
    unlocked: false,
  },
  {
    id: 3,
    title: "Steady Steps",
    description: "Maintain a seven-day streak.",
    points: 150,
    icon: "calendar-check",
    unlocked: true,
  },
];

export const curatorRotation = [
  { id: 1, name: "Maya", day: "Monday" },
  { id: 2, name: "Leo", day: "Tuesday" },
  { id: 3, name: "Sam", day: "Wednesday" },
  { id: 4, name: "Alex", day: "Thursday" },
];
