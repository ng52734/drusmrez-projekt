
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
  watchedCount: 6,
  totalMembers: 8,
};


export const groups = [
  {
    id: 1,
    name: "Design-minded",
    description: "Curious people who love creativity and design.",
    members: 8,
    curator: "Maya",
    color: "lavender",
    tone: "lavender",
    initial: "D",
    progress: 75,
    memberList: [
      { id: 1, name: "Maya", avatar: "M" },
      { id: 2, name: "Leo", avatar: "L" },
      { id: 3, name: "Sam", avatar: "S" },
      { id: 4, name: "Alex Morgan", avatar: "A" },
      { id: 5, name: "Emma", avatar: "E" },
      { id: 6, name: "Noah", avatar: "N" },
      { id: 7, name: "Sofia", avatar: "S" },
      { id: 8, name: "Oliver", avatar: "O" },
    ],
  },
  {
    id: 2,
    name: "Slow Sundays",
    description: "A space for thoughtful videos and calm discussions.",
    members: 6,
    curator: "Leo",
    color: "blue",
    tone: "blue",
    initial: "S",
    progress: 60,
    memberList: [
      { id: 1, name: "Leo", avatar: "L" },
      { id: 2, name: "Maya", avatar: "M" },
      { id: 3, name: "Alex Morgan", avatar: "A" },
      { id: 4, name: "Emma", avatar: "E" },
      { id: 5, name: "Noah", avatar: "N" },
      { id: 6, name: "Sofia", avatar: "S" },
    ],
  },
  {
    id: 3,
    name: "Curious Club",
    description: "Learning something new together every day.",
    members: 10,
    curator: "Sam",
    color: "green",
    tone: "green",
    initial: "C",
    progress: 90,
    memberList: [
      { id: 1, name: "Sam", avatar: "S" },
      { id: 2, name: "Leo", avatar: "L" },
      { id: 3, name: "Alex Morgan", avatar: "A" },
      { id: 4, name: "Maya", avatar: "M" },
      { id: 5, name: "Emma", avatar: "E" },
      { id: 6, name: "Noah", avatar: "N" },
      { id: 7, name: "Sofia", avatar: "S" },
      { id: 8, name: "Oliver", avatar: "O" },
      { id: 9, name: "Ella", avatar: "E" },
      { id: 10, name: "James", avatar: "J" },
    ],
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
    description: "Complete 10 daily videos with your groups.",
    points: 100,
    icon: "✧",
    unlocked: true,
    progress: 6,
    goal: 10,
  },
  {
    id: 2,
    title: "Better Together",
    description: "Help your group reach its weekly watch goal.",
    points: 200,
    icon: "♧",
    unlocked: false,
    progress: 6,
    goal: 8,
  },
  {
    id: 3,
    title: "Steady Steps",
    description: "Complete daily tasks consistently.",
    points: 150,
    icon: "✓",
    unlocked: true,
    progress: 4,
    goal: 7,
  },
];


export const curatorRotation = [
  { id: 1, name: "Maya", day: "Monday" },
  { id: 2, name: "Leo", day: "Tuesday" },
  { id: 3, name: "Sam", day: "Wednesday" },
  { id: 4, name: "Alex", day: "Thursday" },
];
