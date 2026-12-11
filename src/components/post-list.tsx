import Link from 'next/link';
import { PostMeta } from '@/types';
import { formatPostDate } from '@/lib/format-date';

/** The list of posts, shared by the home page's Writing tab and /blog. */
export function PostList({ posts }: { posts: PostMeta[] }) {
  if (posts.length === 0) {
    return <p className="text-sm text-muted-foreground">Nothing published yet.</p>;
  }

  return (
    <ul className="divide-y divide-border">
      {posts.map(post => (
        <li key={post.slug} className="py-6 first:pt-0">
          <Link href={`/blog/${post.slug}`} className="group block">
            <h3 className="text-base font-semibold text-foreground underline-offset-4 group-hover:underline">
              {post.title}
            </h3>
            <p className="mt-1 text-xs text-muted-foreground">
              <time dateTime={post.date}>{formatPostDate(post.date)}</time>
              <span aria-hidden="true"> · </span>
              {post.readingMinutes} min read
            </p>
            <p className="mt-2 max-w-[70ch] text-sm leading-relaxed text-muted-foreground">
              {post.description}
            </p>
          </Link>
        </li>
      ))}
    </ul>
  );
}
