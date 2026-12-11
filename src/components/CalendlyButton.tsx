import { Calendar } from 'lucide-react';

export function CalendlyButton() {
  return (
    <a
      href="https://calendly.com/hermanyiqunliang/30min"
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground transition-opacity hover:opacity-90"
    >
      <Calendar className="h-4 w-4" />
      <span>Schedule a coffee chat</span>
    </a>
  );
}
