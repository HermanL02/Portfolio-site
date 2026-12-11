import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowLeft } from 'lucide-react';
import { getAllPosts } from '@/lib/posts';
import { PostList } from '@/components/post-list';

export const metadata: Metadata = {
  title: 'Writing',
  description: 'Engineering write-ups by Herman Liang — distributed systems, debugging and the occasional root cause.',
  openGraph: {
    title: 'Writing — Herman Liang',
    description: 'Engineering write-ups — distributed systems, debugging and the occasional root cause.',
    type: 'website',
  },
};

export default function BlogIndex() {
  const posts = getAllPosts();

  return (
    <div className="mx-auto min-h-screen max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
      <Link
        href="/"
        className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
      >
        <ArrowLeft className="h-4 w-4" />
        Herman Liang
      </Link>

      <h1 className="mt-10 text-3xl font-semibold tracking-tight text-foreground">Writing</h1>

      <div className="mt-10">
        <PostList posts={posts} />
      </div>
    </div>
  );
}
