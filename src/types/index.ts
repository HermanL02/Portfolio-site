export interface IntroData {
  title: string;
  subtitle: string;
  about?: string;
  website: string;
  address?: string;
  contact: {
    email: string;
    linkedin: string;
  };
  quote: string;
  quote_author: string;
}

export interface ProjectItem {
  name: string;
  description: string;
  bullet_points: string[];
  link: string;
  deployment: string;
  tag: string;
}

export interface ProjectData {
  title: string;
  items: ProjectItem[];
}

export interface ExperienceItem {
  company: string;
  description: string;
  bullet_points?: string[];
  tag: string;
  duration: string;
}

export interface ExperienceData {
  title: string;
  items: ExperienceItem[];
}

export interface TechStackData {
  title: string;
  categories: {
    [key: string]: string;
  };
}

export interface EducationItem {
  degree: string;
  school: string;
  duration: string;
  description: string;
  bullet_points: string[];
  skills: string;
}

export interface EducationData {
  title: string;
  items: EducationItem[];
}

export interface CertificationsData {
  title: string;
  items: string[];
}

export interface CurrentWorkData {
  title: string;
  items: string[];
}

export interface LearningData {
  title: string;
  items: string[];
}

export interface FunFactsData {
  title: string;
  items: string[];
}

export interface TimelineEvent {
  year: string;
  event: string;
  details?: (string | { [key: string]: string[] })[];
  subdetails?: string[];
}

export interface JourneyData {
  title: string;
  timeline: TimelineEvent[];
  footer: string;
}

/** A blog post's frontmatter, without the markdown body. */
export interface PostMeta {
  slug: string;
  title: string;
  description: string;
  /** ISO date string, e.g. "2026-08-08". */
  date: string;
  tags: string[];
  readingMinutes: number;
}

export interface Post extends PostMeta {
  /** Raw markdown, frontmatter stripped. */
  content: string;
}

export interface AllData {
  intro: IntroData;
  projects: ProjectData;
  experience: ExperienceData;
  techStack: TechStackData;
  education: EducationData;
  certifications: CertificationsData;
  currentWork: CurrentWorkData;
  learning: LearningData;
  funFacts: FunFactsData;
  journey: JourneyData;
  posts: PostMeta[];
}