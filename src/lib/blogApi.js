import { blogPosts as staticBlogPosts } from "../data/blog/index.js";
import { BLOG_POSTS_TABLE, supabase } from "./supabaseClient.js";

function mapDbPost(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    primaryKeyword: row.primary_keyword || "",
    searchIntent: row.search_intent || "",
    metaTitle: row.meta_title || row.title,
    metaDescription: row.meta_description || row.excerpt || "",
    coverImage: row.cover_image_url || "",
    publishDate: row.publish_date || "",
    modifiedDate: row.modified_date || row.publish_date || "",
    readTime: row.read_time || "5 min read",
    category: row.category || "Web Development",
    serviceLink: row.service_link || "",
    serviceName: row.service_name || "",
    caseStudyLink: row.case_study_link || "",
    caseStudyName: row.case_study_name || "",
    relatedSlugs: Array.isArray(row.related_slugs) ? row.related_slugs : [],
    excerpt: row.excerpt || "",
    cta: row.cta || null,
    authorName: row.author_name || "Achaia Labs Engineering Team",
    authorRole: row.author_role || "Product Engineering & Systems Architecture",
    contentHtml: row.content_html || "",
    sections: Array.isArray(row.sections) ? row.sections : [],
    tableOfContents: Array.isArray(row.table_of_contents) ? row.table_of_contents : [],
    faqs: Array.isArray(row.faqs) ? row.faqs : [],
    externalResources: Array.isArray(row.external_resources) ? row.external_resources : [],
    source: "supabase",
  };
}

/**
 * Merges published Supabase blog posts with static fallback articles.
 * When a slug exists in both, Supabase takes precedence so Admin edits go live immediately.
 */
export async function fetchAllBlogPosts() {
  if (!supabase) {
    return staticBlogPosts;
  }

  try {
    const { data, error } = await supabase
      .from(BLOG_POSTS_TABLE)
      .select("*")
      .eq("status", "published")
      .order("publish_date", { ascending: false });

    if (error || !Array.isArray(data)) {
      return staticBlogPosts;
    }

    const dbPosts = data.map(mapDbPost);
    const dbSlugs = new Set(dbPosts.map((p) => p.slug.toLowerCase()));
    const remainingStatic = staticBlogPosts.filter(
      (p) => !dbSlugs.has(p.slug.toLowerCase())
    );

    return [...dbPosts, ...remainingStatic].sort((a, b) =>
      String(b.publishDate || "").localeCompare(String(a.publishDate || ""))
    );
  } catch {
    return staticBlogPosts;
  }
}

export async function fetchBlogPostBySlug(slug) {
  if (!slug) return null;
  const normalized = slug.toLowerCase().trim();

  if (supabase) {
    try {
      const { data, error } = await supabase
        .from(BLOG_POSTS_TABLE)
        .select("*")
        .eq("slug", normalized)
        .eq("status", "published")
        .maybeSingle();

      if (!error && data) {
        return mapDbPost(data);
      }
    } catch {
      // Fallback to static catalog below
    }
  }

  return staticBlogPosts.find((p) => p.slug.toLowerCase() === normalized) || null;
}

export function pickRelatedPosts(allPosts, currentPost, limit = 2) {
  if (!currentPost) return allPosts.slice(0, limit);

  if (currentPost.relatedSlugs?.length) {
    const explicit = currentPost.relatedSlugs
      .map((s) => allPosts.find((p) => p.slug.toLowerCase() === s.toLowerCase()))
      .filter(Boolean);
    if (explicit.length >= limit) return explicit.slice(0, limit);
  }

  const sameCat = allPosts.filter(
    (p) => p.slug !== currentPost.slug && p.category === currentPost.category
  );
  if (sameCat.length > 0) return sameCat.slice(0, limit);

  return allPosts.filter((p) => p.slug !== currentPost.slug).slice(0, limit);
}

