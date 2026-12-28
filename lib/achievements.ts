export type AchievementImage = { src: string; width: number; height: number; alt: string };

export type Achievement = {
  slug: string;
  title: string;
  result: string;
  event: string;
  date?: string;
  project?: string;
  image?: AchievementImage;
  /** Second photograph filed under the same award. */
  extra?: AchievementImage;
};

export const achievements: Achievement[] = [
  {
    slug: "embers-project-expo-2026",
    title: "Project Expo",
    result: "First Prize",
    event: "Embers'26",
    date: "25 November 2026",
    project: "PulseTrack",
  },
  {
    slug: "icest-2026",
    title: "International Conference on Digital Renaissance",
    result: "First Best Paper Award",
    event: "ICEST-26",
    date: "6-7 May 2026",
    project: "PulseSafe",
  },
  {
    slug: "nirmaan-2026",
    title: "Project Expo",
    result: "Second Prize",
    event: "Nirmaan-26",
    date: "21 December 2026",
    project: "PulseTrack",
  },
  {
    slug: "sih-2026-college",
    title: "Smart India Hackathon 2026, college-level round",
    result: "First Prize",
    event: "Smart India Hackathon 2026, college-level round",
    date: "22 August 2026",
    project: "PulseSafe",
  },
  {
    slug: "freqfusion-2025",
    title: "FreqFusion 2025",
    result: "1st place",
    event: "FreqFusion 2025",
    project: "PulseSafe",
  },
  {
    slug: "embers-paper-2026",
    title: "Embers Paper Presentation 2026",
    result: "2nd place",
    event: "Embers Paper Presentation 2026",
    project: "PulseTrack",
  },
  {
    slug: "hacksummit-2024",
    title: "Hacksummit 2024",
    result: "1st consolation",
    event: "Hacksummit 2024",
    project: "Skincare assistant",
  },
];
