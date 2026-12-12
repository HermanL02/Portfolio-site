import { IntroData } from '@/types';
import { Mail, Linkedin, MapPin } from 'lucide-react';
import { LocationTracker } from '@/components/LocationTracker';
import { CalendlyButton } from '@/components/CalendlyButton';

interface SidebarProps {
  data: IntroData;
}

const linkClass =
  'flex items-center gap-2.5 text-sm text-muted-foreground transition-colors hover:text-foreground';

export function Sidebar({ data }: SidebarProps) {
  return (
    // min-h-full, not h-full: the panel must grow with its content. A fixed
    // height let tall content spill past the panel when the sidebar scrolled.
    <div className="flex min-h-full flex-col p-8 lg:px-10 lg:py-8">
      <div className="flex flex-1 flex-col justify-center gap-6">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-foreground">
            {data.title}
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">{data.subtitle}</p>
          {data.address && (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(data.address)}`}
              target="_blank"
              rel="noopener noreferrer"
              className={`${linkClass} mt-4 items-start`}
            >
              <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
              <span>{data.address}</span>
            </a>
          )}
        </div>

        {data.about && (
          <p className="text-sm leading-relaxed text-foreground">{data.about}</p>
        )}

        <blockquote className="border-l-2 border-border-strong pl-4 text-sm italic leading-relaxed text-muted-foreground">
          &ldquo;{data.quote}&rdquo;
        </blockquote>

        <LocationTracker />

        <div className="space-y-3">
          <a href={`mailto:${data.contact.email}`} className={linkClass}>
            <Mail className="h-4 w-4 shrink-0" />
            <span className="truncate">{data.contact.email}</span>
          </a>
          <a
            href={data.contact.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            className={linkClass}
          >
            <Linkedin className="h-4 w-4 shrink-0" />
            <span>LinkedIn</span>
          </a>
        </div>

        <CalendlyButton />
      </div>

      <p className="mt-6 text-xs text-muted-foreground">
        &copy; {new Date().getFullYear()} {data.title}
      </p>
    </div>
  );
}
