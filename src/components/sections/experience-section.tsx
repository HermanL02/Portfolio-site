import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Bullets, EntryHeader, TagLine } from '@/components/ui/entry';
import { ExperienceData } from '@/types';

interface ExperienceSectionProps {
  data: ExperienceData;
}

export function ExperienceSection({ data }: ExperienceSectionProps) {
  return (
    <div className="max-w-3xl divide-y divide-border">
      {data.items.map((experience, index) => (
        <article key={index} className="py-6 first:pt-0">
          <EntryHeader
            title={<MarkdownRenderer content={experience.company} inline />}
            aside={experience.duration}
            description={experience.description}
          />
          <Bullets items={experience.bullet_points ?? []} />
          <TagLine tags={experience.tag.split(',')} />
        </article>
      ))}
    </div>
  );
}
