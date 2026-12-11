import { TechStackData } from '@/types';

interface TechStackSectionProps {
  data: TechStackData;
}

export function TechStackSection({ data }: TechStackSectionProps) {
  return (
    <dl className="max-w-3xl divide-y divide-border">
      {Object.entries(data.categories).map(([category, technologies]) => (
        <div
          key={category}
          className="grid gap-x-8 gap-y-1 py-4 first:pt-0 sm:grid-cols-[11rem_1fr]"
        >
          <dt className="text-sm font-semibold text-foreground">{category}</dt>
          <dd className="text-sm leading-relaxed text-muted-foreground">{technologies}</dd>
        </div>
      ))}
    </dl>
  );
}
