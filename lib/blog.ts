import { blogPosts, type BlogPost } from '@/data/blog-posts';

/**
 * True when at least one published blog post with non-empty slug, title and
 * content exists. Used to hide /blog from nav, footer and sitemap while empty.
 */
export function hasPublishedBlogPosts(
  posts: readonly BlogPost[] = blogPosts
): boolean {
  return posts.some(
    (post) =>
      post.slug.trim().length > 0 &&
      post.title.trim().length > 0 &&
      post.content.trim().length > 0
  );
}
