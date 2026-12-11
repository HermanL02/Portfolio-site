import type { ReactNode } from 'react';
import { MarkdownRenderer } from '@/components/ui/markdown-renderer';

/**
 * Shared building blocks for the résumé-style lists (projects, experience,
 * education, journey): a heading row, a bullet list and a line of tags.
 */

export function EntryHeader({
  title,
  aside,
  description,
}: {
  title: ReactNode;
  /** Right-aligned on wide screens: a date range or a set of links. */
  aside?: ReactNode;
  description?: ReactNode;
}) {
  return (
    <div>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h3 className="text-base font-semibold text-foreground">{title}</h3>
        {aside && <div className="shrink-0 text-sm text-muted-foreground">{aside}</div>}
      </div>
      {description && <p className="mt-1 text-sm text-muted-foreground">{description}</p>}
    </div>
  );
}

export function Bullets({ items }: { items: string[] }) {
  if (items.length === 0) return null;
  return (
    <ul className="mt-3 list-disc space-y-1.5 pl-5 text-sm leading-relaxed text-foreground marker:text-border-strong">
      {items.map((item, i) => (
        <li key={i}>
          <MarkdownRenderer content={item} inline />
        </li>
      ))}
    </ul>
  );
}

/** Tags as one quiet line of text rather than a row of chips. */
export function TagLine({ tags }: { tags: string[] }) {
  const clean = tags.map(t => t.trim()).filter(Boolean);
  if (clean.length === 0) return null;
  return <p className="mt-3 text-xs text-muted-foreground">{clean.join(' · ')}</p>;
}

/** A plain divided list of one-line items. */
export function LineList({ items }: { items: string[] }) {
  return (
    <ul className="max-w-3xl divide-y divide-border">
      {items.map((item, i) => (
        <li key={i} className="py-3.5 text-sm leading-relaxed text-foreground first:pt-0">
          <MarkdownRenderer content={item} inline />
        </li>
      ))}
    </ul>
  );
}
