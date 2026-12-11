'use client';

import { useState } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { AllData } from '@/types';
import { DURATION, EASE_OUT } from '@/lib/motion';
import { ProjectSection } from './sections/project-section';
import { ExperienceSection } from './sections/experience-section';
import { TechStackSection } from './sections/tech-stack-section';
import { EducationSection } from './sections/education-section';
import { CurrentWorkSection } from './sections/current-work-section';
import { LearningSection } from './sections/learning-section';
import { FunFactsSection } from './sections/fun-facts-section';
import { JourneySection } from './sections/journey-section';
import { BlogSection } from './sections/blog-section';

interface PortfolioTabsProps {
  data: AllData;
}

export function PortfolioTabs({ data }: PortfolioTabsProps) {
  const [activeTab, setActiveTab] = useState('projects');
  const reduced = useReducedMotion();

  // The tab label is the section's only title; sections render no heading of
  // their own.
  const tabs = [
    { id: 'projects', label: 'Projects', component: <ProjectSection data={data.projects} /> },
    { id: 'blog', label: 'Writing', component: <BlogSection posts={data.posts} /> },
    { id: 'experience', label: 'Experience', component: <ExperienceSection data={data.experience} /> },
    { id: 'tech-stack', label: 'Skills', component: <TechStackSection data={data.techStack} /> },
    { id: 'current-work', label: 'Now', component: <CurrentWorkSection data={data.currentWork} /> },
    { id: 'learning', label: 'Learning', component: <LearningSection data={data.learning} /> },
    { id: 'education', label: 'Education', component: <EducationSection data={data.education} certifications={data.certifications} /> },
    { id: 'journey', label: 'Journey', component: <JourneySection data={data.journey} /> },
    { id: 'fun-facts', label: 'Fun facts', component: <FunFactsSection data={data.funFacts} /> },
  ];

  return (
    <Tabs value={activeTab} onValueChange={setActiveTab} className="w-full">
      <TabsList>
        {tabs.map((tab) => (
          <TabsTrigger key={tab.id} value={tab.id}>
            {tab.label}
            {tab.id === activeTab && (
              <motion.span
                layoutId="tab-underline"
                className="absolute inset-x-0 bottom-0 h-0.5 bg-foreground"
                transition={{ duration: reduced ? 0 : DURATION.state, ease: EASE_OUT }}
              />
            )}
          </TabsTrigger>
        ))}
      </TabsList>

      {tabs.map((tab) => (
        <TabsContent key={tab.id} value={tab.id} className="pt-8">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: reduced ? 0 : DURATION.state, ease: 'linear' }}
          >
            {tab.component}
          </motion.div>
        </TabsContent>
      ))}
    </Tabs>
  );
}
