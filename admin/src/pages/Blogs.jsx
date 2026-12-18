import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, ExternalLink, Plus, Search, Trash2 } from "lucide-react";
import ConfirmDialog from "../components/ConfirmDialog";
import StatusBadge from "../components/StatusBadge";
import { deleteBlogPost, listBlogPosts, patchBlogPost } from "../lib/adminApi";
import { MAIN_SITE_URL } from "../lib/supabaseClient";

const STATUS_TABS = [
  { id: "all", label: "All Posts" },
  { id: "published", label: "Published" },
  { id: "draft", label: "Drafts" },
  { id: "archived", label: "Archived" },
];

export default function Blogs() {
  const [posts, setPosts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState("all");
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [busyId, setBusyId] = useState(null);

  useEffect(() => {
    let active = true;
    listBlogPosts()
      .then((data) => {
        if (active) setPosts(data);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load blog posts.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const categories = useMemo(() => {
    const set = new Set();
    posts.forEach((p) => {
      if (p.category) set.add(p.category);
    });
    return Array.from(set).sort();
  }, [posts]);

  const counts = useMemo(() => {
    const c = { all: posts.length, published: 0, draft: 0, archived: 0 };
    posts.forEach((p) => {
      if (c[p.status] !== undefined) c[p.status]++;
    });
    return c;
  }, [posts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return posts.filter((p) => {
      if (tab !== "all" && p.status !== tab) return false;
      if (category !== "all" && p.category !== category) return false;
      if (
        q &&
        !p.title.toLowerCase().includes(q) &&
        !p.slug.toLowerCase().includes(q) &&
        !(p.primary_keyword || "").toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [posts, tab, category, search]);

  const handleTogglePublish = async (post) => {
    setBusyId(post.id);
    setError("");
    try {
      const nextStatus = post.status === "published" ? "draft" : "published";
      const updated = await patchBlogPost(post.id, {
        status: nextStatus,
        modified_date: new Date().toISOString().slice(0, 10),
      });
      setPosts((prev) => prev.map((p) => (p.id === post.id ? updated : p)));
    } catch (err) {
      setError(err?.message || "Failed to update post status.");
    } finally {
      setBusyId(null);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setBusyId(deleteTarget.id);
    setError("");
    try {
      await deleteBlogPost(deleteTarget.id);
      setPosts((prev) => prev.filter((p) => p.id !== deleteTarget.id));
    } catch (err) {
      setError(err?.message || "Failed to delete post.");
    } finally {
      setBusyId(null);
      setDeleteTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">Blog Posts</h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Write, edit, upload cover &amp; inline images, and publish articles straight to achaialabs.tech.
          </p>
        </div>
        <Link
          to="/blogs/new"
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-sm font-medium shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>New Article</span>
        </Link>
      </div>

      {/* KPI Strip */}
      <div className="rounded-2xl border border-[#E6E6E9] grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEFF2]">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Total Posts
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.all}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Published
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">
            {counts.published}
          </p>
          <p className="text-xs text-emerald-700 mt-1">Live on /blog</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">Drafts</p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">{counts.draft}</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Categories
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1 tabular-nums">
            {categories.length}
          </p>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-3.5 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Status Tabs */}
      <div className="flex items-center gap-1 border-b border-[#EFEFF2] overflow-x-auto">
        {STATUS_TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={`px-3.5 py-2.5 text-sm font-medium border-b-2 whitespace-nowrap transition-colors ${
              tab === t.id
                ? "border-[#141416] text-[#141416]"
                : "border-transparent text-[#71717A] hover:text-[#141416]"
            }`}
          >
            {t.label} <span className="text-xs text-[#8E8E93] ml-0.5">({counts[t.id]})</span>
          </button>
        ))}
      </div>

      {/* Search & Category Chips */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-[#8E8E93] absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search title, slug, or keyword..."
            className="w-full pl-9 pr-4 py-2 rounded-xl border border-[#E6E6E9] bg-[#FAFAFB] focus:bg-white text-sm text-[#141416] focus:outline-none focus:border-[#141416]"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              category === "all"
                ? "bg-[#141416] text-white border-[#141416]"
                : "bg-white text-[#52525B] border-[#E6E6E9]"
            }`}
          >
            All
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                category === cat
                  ? "bg-[#141416] text-white border-[#141416]"
                  : "bg-white text-[#52525B] border-[#E6E6E9]"
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-[#E6E6E9] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse min-w-[780px]">
            <thead>
              <tr className="bg-[#FAFAFB] border-b border-[#EFEFF2] text-[11px] font-semibold uppercase tracking-wider text-[#71717A]">
                <th className="py-3 px-4">Article</th>
                <th className="py-3 px-4">Category</th>
                <th className="py-3 px-4">Published</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EFEFF2] text-sm">
              {loading ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    Loading blog posts...
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center text-[#71717A]">
                    No articles found. Click <strong>New Article</strong> to write your first post.
                  </td>
                </tr>
              ) : (
                filtered.map((post) => (
                  <tr key={post.id} className="hover:bg-[#FAFAFB] transition-colors">
                    <td className="py-3.5 px-4 max-w-sm">
                      <div className="flex items-center gap-3">
                        {post.cover_image_url ? (
                          <img
                            src={post.cover_image_url}
                            alt=""
                            className="w-12 h-9 rounded-lg object-cover border border-[#E6E6E9] shrink-0"
                          />
                        ) : (
                          <div className="w-12 h-9 rounded-lg bg-[#F4F4F5] border border-[#E6E6E9] shrink-0 flex items-center justify-center text-[10px] font-mono text-[#A1A1AA]">
                            NO IMG
                          </div>
                        )}
                        <div className="min-w-0">
                          <p className="font-semibold text-[#141416] truncate">{post.title}</p>
                          <p className="text-xs text-[#71717A] font-mono truncate">
                            /blog/{post.slug}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4">
                      <span className="inline-flex px-2.5 py-1 rounded-lg bg-[#F4F4F5] text-xs font-medium text-[#52525B] whitespace-nowrap">
                        {post.category}
                      </span>
                    </td>
                    <td className="py-3.5 px-4 text-xs text-[#71717A] whitespace-nowrap">
                      {post.publish_date} · {post.read_time}
                    </td>
                    <td className="py-3.5 px-4">
                      <button
                        type="button"
                        disabled={busyId === post.id}
                        onClick={() => handleTogglePublish(post)}
                        title="Click to toggle Published / Draft"
                        className="cursor-pointer disabled:opacity-50"
                      >
                        <StatusBadge status={post.status} />
                      </button>
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex items-center justify-end gap-2">
                        {post.status === "published" && (
                          <a
                            href={`${MAIN_SITE_URL}/blog/${post.slug}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            title="View live post"
                            aria-label={`View live ${post.title}`}
                            className="p-2 rounded-lg border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-[#52525B]"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                        <button
                          type="button"
                          onClick={() => setDeleteTarget(post)}
                          disabled={busyId === post.id}
                          title="Delete post"
                          aria-label={`Delete ${post.title}`}
                          className="p-2 rounded-lg border border-[#E6E6E9] bg-white hover:bg-rose-50 hover:border-rose-200 text-[#52525B] hover:text-rose-600"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                        <Link
                          to={`/blogs/${post.id}`}
                          className="inline-flex items-center gap-1 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-white text-xs font-medium whitespace-nowrap"
                        >
                          <span>Edit Post</span>
                          <ChevronRight className="w-3.5 h-3.5" />
                        </Link>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Delete blog post?"
        message={`This permanently removes "${deleteTarget?.title}" from Supabase.`}
        confirmLabel="Delete Post"
        onConfirm={confirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}

