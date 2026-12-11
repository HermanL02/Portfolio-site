import { MarkdownRenderer } from '@/components/ui/markdown-renderer';
import { Bullets } from '@/components/ui/entry';
import { JourneyData } from '@/types';

interface JourneySectionProps {
  data: JourneyData;
}

export function JourneySection({ data }: JourneySectionProps) {
  return (
    <div className="max-w-3xl">
      <ol className="divide-y divide-border">
        {data.timeline.map((event, index) => (
          <li
            key={index}
            className="grid gap-x-8 gap-y-1 py-5 first:pt-0 sm:grid-cols-[5rem_1fr]"
          >
            <span className="text-sm tabular-nums text-muted-foreground sm:pt-0.5">
              {event.year}
            </span>
            <div>
              <h3 className="text-base font-semibold text-foreground">
                <MarkdownRenderer content={event.event} inline />
              </h3>
              {event.details && (
                <Bullets
                  items={event.details.map(detail =>
                    typeof detail === 'string' ? detail : JSON.stringify(detail)
                  )}
                />
              )}
            </div>
          </li>
        ))}
      </ol>

      {data.footer && (
        <p className="mt-8 text-sm text-muted-foreground">
          <MarkdownRenderer content={data.footer} inline />
        </p>
      )}
    </div>
  );
}
