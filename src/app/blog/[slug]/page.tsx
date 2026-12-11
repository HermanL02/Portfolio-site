import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';
import { getAllPosts, getPost } from '@/lib/posts';
import { formatPostDate } from '@/lib/format-date';
import { PostBody } from '@/components/ui/post-body';
import { ReadingProgress } from '@/components/ui/reading-progress';

interface PageProps {
  params: Promise<{ slug: string }>;
}

export function generateStaticParams() {
  return getAllPosts().map(post => ({ slug: post.slug }));
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: 'Post not found' };

  return {
    title: post.title,
    description: post.description,
    openGraph: {
      title: post.title,
      description: post.description,
      type: 'article',
      publishedTime: post.date,
      tags: post.tags,
      url: `/blog/${post.slug}`,
    },
    twitter: {
      card: 'summary_large_image',
      title: post.title,
      description: post.description,
    },
    alternates: { canonical: `/blog/${post.slug}` },
  };
}

export default async function BlogPost({ params }: PageProps) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  return (
    <div className="min-h-screen">
      <ReadingProgress />
      <article className="mx-auto max-w-3xl px-6 py-12 sm:px-8 sm:py-16">
        <Link
          href="/blog"
          className="inline-flex items-center gap-2 text-sm text-muted-foreground transition-colors hover:text-foreground"
        >
          <ArrowLeft className="h-4 w-4" />
          Writing
        </Link>

        <header className="mt-10 border-b border-border pb-8">
          <h1 className="text-3xl font-semibold leading-tight tracking-tight text-foreground sm:text-4xl">
            {post.title}
          </h1>

          <p className="mt-4 max-w-[65ch] text-lg leading-relaxed text-muted-foreground">
            {post.description}
          </p>

          <p className="mt-6 text-sm text-muted-foreground">
            <Link href="/" className="font-medium text-foreground underline-offset-4 hover:underline">
              Herman Liang
            </Link>
            <span aria-hidden="true"> · </span>
            <time dateTime={post.date}>{formatPostDate(post.date)}</time>
            <span aria-hidden="true"> · </span>
            {post.readingMinutes} min read
          </p>
        </header>

        <div className="mt-8">
          <PostBody content={post.content} />
        </div>
      </article>
    </div>
  );
}
