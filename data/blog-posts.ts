export interface BlogPost {
  slug: string;
  title: string;
  excerpt: string;
  content: string;
  author: string;
  date: string;
  imageUrl: string;
  tags: string[];
}

// No entries yet (Dec 14): the earlier placeholder posts, including a made-up
// maker interview, were removed. James will add real entries here.
export const blogPosts: BlogPost[] = [];
