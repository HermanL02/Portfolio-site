'use client';

import { useState } from 'react';
import { ProjectData } from '@/types';
import { ExternalLink, Github } from 'lucide-react';
import { Bullets, EntryHeader, TagLine } from '@/components/ui/entry';

interface ProjectSectionProps {
  data: ProjectData;
}

/** Filters shown before the list collapses behind a toggle. */
const VISIBLE_TAG_COUNT = 10;

/** The repo-sync script writes the literal string "undefined" for a missing URL. */
const url = (value?: string) => (value && value !== 'undefined' ? value : '');

const pill = 'rounded-full border px-3 py-1 text-xs transition-colors';
const pillOn = 'border-foreground bg-foreground text-background';
const pillOff =
  'border-border text-muted-foreground hover:border-border-strong hover:text-foreground';

export function ProjectSection({ data }: ProjectSectionProps) {
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [showAllTags, setShowAllTags] = useState(false);

  // Ordered by how many projects carry each tag, so the useful filters come
  // first instead of an alphabetical wall of equally-weighted options.
  const tagCounts = data.items
    .flatMap(item => item.tag.split(', '))
    .map(tag => tag.trim())
    .filter(Boolean)
    .reduce<Record<string, number>>((acc, tag) => {
      acc[tag] = (acc[tag] ?? 0) + 1;
      return acc;
    }, {});

  const allTags = Object.keys(tagCounts).sort(
    (a, b) => tagCounts[b] - tagCounts[a] || a.localeCompare(b)
  );

  // Never hide a filter the visitor has already switched on.
  const visibleTags = showAllTags
    ? allTags
    : Array.from(
        new Set([...allTags.slice(0, VISIBLE_TAG_COUNT), ...selectedTags])
      );
  const hiddenTagCount = allTags.length - visibleTags.length;

  const filteredProjects = selectedTags.length === 0
    ? data.items
    : data.items.filter(project =>
        selectedTags.some(tag =>
          project.tag.toLowerCase().includes(tag.toLowerCase())
        )
      );

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag)
        ? prev.filter(t => t !== tag)
        : [...prev, tag]
    );
  };

  const clearFilters = () => setSelectedTags([]);

  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <button
          onClick={clearFilters}
          aria-pressed={selectedTags.length === 0}
          className={`${pill} ${selectedTags.length === 0 ? pillOn : pillOff}`}
        >
          All
        </button>
        {visibleTags.map(tag => (
          <button
            key={tag}
            onClick={() => toggleTag(tag)}
            aria-pressed={selectedTags.includes(tag)}
            className={`${pill} ${selectedTags.includes(tag) ? pillOn : pillOff}`}
          >
            {tag}
          </button>
        ))}
        {(hiddenTagCount > 0 || showAllTags) && (
          <button
            onClick={() => setShowAllTags(v => !v)}
            className="px-2 py-1 text-xs text-primary hover:underline underline-offset-2"
          >
            {showAllTags ? 'Show fewer' : `${hiddenTagCount} more`}
          </button>
        )}
      </div>

      {filteredProjects.length === 0 ? (
        <p className="mt-10 text-sm text-muted-foreground">
          No projects match those filters.{' '}
          <button
            onClick={clearFilters}
            className="text-primary underline underline-offset-2 hover:no-underline"
          >
            Clear filters
          </button>
        </p>
      ) : (
        <div className="mt-8 grid grid-cols-1 gap-x-12 md:grid-cols-2">
          {filteredProjects.map((project, index) => {
            const link = url(project.link);
            const deployment = url(project.deployment);
            return (
            <article key={index} className="border-t border-border py-6">
              <EntryHeader
                title={project.name}
                description={project.description}
                aside={
                  (link || deployment) && (
                    <span className="flex gap-3">
                      {link && (
                        <a
                          href={link}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition-colors hover:text-foreground"
                          aria-label={`${project.name} source code`}
                        >
                          <Github className="h-4 w-4" />
                        </a>
                      )}
                      {deployment && deployment !== link && (
                        <a
                          href={deployment}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="transition-colors hover:text-foreground"
                          aria-label={`${project.name} live site`}
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      )}
                    </span>
                  )
                }
              />
              <Bullets items={project.bullet_points} />
              <TagLine tags={project.tag.split(',')} />
            </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
