import ReactMarkdown from 'react-markdown';
import remarkGfm from 'remark-gfm';

/**
 * Long-form markdown for blog posts.
 *
 * Deliberately separate from MarkdownRenderer, which exists to render the
 * one-line strings inside portfolio lists and has no handling for code blocks,
 * tables, blockquotes or headings below h3.
 */
export function PostBody({ content }: { content: string }) {
  return (
    <div className="text-base leading-[1.75] text-foreground">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // More space above a heading than below it, so sections group upward.
          h2: ({ children }) => (
            <h2 className="mt-14 mb-4 text-2xl font-semibold tracking-tight text-foreground">
              {children}
            </h2>
          ),
          h3: ({ children }) => (
            <h3 className="mt-10 mb-3 text-lg font-semibold text-foreground">{children}</h3>
          ),
          p: ({ children }) => <p className="my-5 max-w-[70ch]">{children}</p>,
          strong: ({ children }) => (
            <strong className="font-semibold text-foreground">{children}</strong>
          ),
          em: ({ children }) => <em className="italic">{children}</em>,
          a: ({ href, children }) => (
            <a
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary underline underline-offset-2 hover:no-underline"
            >
              {children}
            </a>
          ),
          ul: ({ children }) => (
            <ul className="my-5 max-w-[70ch] list-disc space-y-2 pl-6 marker:text-border-strong">
              {children}
            </ul>
          ),
          ol: ({ children }) => (
            <ol className="my-5 max-w-[70ch] list-decimal space-y-2 pl-6 marker:text-muted-foreground">
              {children}
            </ol>
          ),
          li: ({ children }) => <li>{children}</li>,
          blockquote: ({ children }) => (
            <blockquote className="my-6 border-l-2 border-border-strong pl-4 text-muted-foreground italic">
              {children}
            </blockquote>
          ),
          hr: () => <hr className="my-10 border-border" />,
          code: ({ className, children }) => {
            // react-markdown tags fenced blocks with `language-*`; anything
            // without it is inline.
            const isBlock = /language-/.test(className ?? '');
            if (isBlock) {
              return <code className="font-mono text-[0.8125rem] leading-relaxed">{children}</code>;
            }
            return (
              <code className="rounded-sm bg-accent px-1 py-0.5 font-mono text-[0.875em] text-foreground">
                {children}
              </code>
            );
          },
          pre: ({ children }) => (
            <pre className="thin-scroll my-6 overflow-x-auto rounded-md border border-border bg-muted p-4 text-foreground">
              {children}
            </pre>
          ),
          table: ({ children }) => (
            <div className="thin-scroll my-6 overflow-x-auto rounded-md border border-border">
              <table className="w-full border-collapse text-sm">{children}</table>
            </div>
          ),
          thead: ({ children }) => (
            <thead className="bg-muted text-foreground">{children}</thead>
          ),
          th: ({ children }) => (
            <th className="border-b border-border px-3 py-2 text-left font-semibold whitespace-nowrap">
              {children}
            </th>
          ),
          td: ({ children }) => (
            <td className="border-b border-border px-3 py-2 align-top">{children}</td>
          ),
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}
