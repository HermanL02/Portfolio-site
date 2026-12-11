import { PostList } from '@/components/post-list';
import { PostMeta } from '@/types';

export function BlogSection({ posts }: { posts: PostMeta[] }) {
  return (
    <div className="max-w-3xl">
      <PostList posts={posts} />
    </div>
  );
}
