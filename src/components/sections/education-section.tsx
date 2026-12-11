import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Bullets, EntryHeader, LineList, TagLine } from '@/components/ui/entry';
import { CertificationsData, EducationData } from '@/types';

interface EducationSectionProps {
  data: EducationData;
  certifications: CertificationsData;
}

export function EducationSection({ data, certifications }: EducationSectionProps) {
  return (
    <div className="max-w-3xl">
      <div className="divide-y divide-border">
        {data.items.map((item, index) => (
          <article key={index} className="py-6 first:pt-0">
            <EntryHeader
              title={<MarkdownRenderer content={`${item.degree}, ${item.school}`} inline />}
              aside={item.duration}
              description={<MarkdownRenderer content={item.description} inline />}
            />
            <Bullets items={item.bullet_points ?? []} />
            <TagLine tags={(item.skills ?? '').split(',')} />
          </article>
        ))}
      </div>

      {certifications.items.length > 0 && (
        <section className="mt-10">
          <h2 className="mb-4 text-base font-semibold text-foreground">{certifications.title}</h2>
          <LineList items={certifications.items} />
        </section>
      )}
    </div>
  );
}
