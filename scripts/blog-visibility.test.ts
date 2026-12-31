/**
 * Blog visibility helper (lib/blog.ts): hides /blog links and sitemap entry
 * whenever there are zero published posts.
 * Run: npm run test:blog-visibility
 */
import assert from 'node:assert/strict';
import { blogPosts, type BlogPost } from '../data/blog-posts';
import { hasPublishedBlogPosts } from '../lib/blog';

// Current repo state: data/blog-posts.ts has 0 posts.
assert.equal(blogPosts.length, 0, 'expected 0 blog posts currently in data/blog-posts.ts');
assert.equal(hasPublishedBlogPosts(), false, 'default hides blog while zero posts exist');

// Empty array -> hidden.
assert.equal(hasPublishedBlogPosts([]), false);

// Blank/stub entry -> hidden.
const stub: BlogPost = {
  slug: 'draft',
  title: 'Draft',
  excerpt: '',
  content: '   ',
  author: 'Wildenflower',
  date: '2026-12-30',
  imageUrl: '',
  tags: [],
};
assert.equal(hasPublishedBlogPosts([stub]), false, 'post with empty content stays hidden');

// Real published post -> shown.
const published: BlogPost = {
  ...stub,
  slug: 'how-we-dye',
  title: 'How we dye a batch',
  content: 'Real workbench notes.',
};
assert.equal(hasPublishedBlogPosts([published]), true, 'published post enables blog links');

console.log('blog-visibility: all assertions passed');
