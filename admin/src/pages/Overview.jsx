import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ChevronRight, Plus } from "lucide-react";
import { listApplications, listBlogPosts, listJobRoles } from "../lib/adminApi";
import StatusBadge from "../components/StatusBadge";

export default function Overview() {
  const [jobs, setJobs] = useState([]);
  const [apps, setApps] = useState([]);
  const [blogs, setBlogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([listJobRoles(), listApplications(), listBlogPosts()])
      .then(([j, a, b]) => {
        if (!active) return;
        setJobs(j);
        setApps(a);
        setBlogs(b);
      })
      .catch((err) => {
        if (active) setError(err?.message || "Failed to load dashboard overview.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const openRolesCount = jobs.filter((j) => j.status === "open").length;
  const acceptingCount = jobs.filter((j) => j.status === "open" && j.accepting_applications).length;
  const newAppsCount = apps.filter((a) => a.status === "new").length;
  const publishedBlogsCount = blogs.filter((b) => b.status === "published").length;
  const draftBlogsCount = blogs.filter((b) => b.status === "draft").length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-[#141416]">Overview</h1>
          <p className="text-sm text-[#71717A] mt-0.5">
            Monitor hiring openings, incoming applications, and published blog articles.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <Link
            to="/jobs/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-[#E6E6E9] bg-white hover:bg-[#F4F4F5] text-sm font-medium text-[#141416] transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Role</span>
          </Link>
          <Link
            to="/blogs/new"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#141416] hover:bg-[#27272A] text-sm font-medium text-white transition-colors"
          >
            <Plus className="w-4 h-4" />
            <span>New Blog</span>
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 p-4 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* 4-Column KPI Strip (Glide reference layout) */}
      <div className="rounded-2xl border border-[#E6E6E9] bg-white grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-[#EFEFF2]">
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Open Roles
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : openRolesCount}
          </p>
          <p className="text-xs text-emerald-700 mt-1">
            {acceptingCount} accepting applications
          </p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            New Applications
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : newAppsCount}
          </p>
          <p className="text-xs text-[#71717A] mt-1">{apps.length} total submissions</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Published Blogs
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : publishedBlogsCount}
          </p>
          <p className="text-xs text-[#71717A] mt-1">{draftBlogsCount} drafts in progress</p>
        </div>
        <div className="p-5">
          <p className="text-[11px] font-medium uppercase tracking-wider text-[#71717A]">
            Total Roles Tracked
          </p>
          <p className="text-2xl font-semibold text-[#141416] mt-1.5 tabular-nums">
            {loading ? "—" : jobs.length}
          </p>
          <p className="text-xs text-[#71717A] mt-1">
            {jobs.filter((j) => j.status === "closed").length} closed / archived
          </p>
        </div>
      </div>

      {/* Two-Column Action Lists */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Recent Applications */}
        <section className="rounded-2xl border border-[#E6E6E9] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFEFF2] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141416]">Recent Applications</h2>
            <Link
              to="/applications"
              className="text-xs font-medium text-[#52525B] hover:text-[#141416] inline-flex items-center gap-1"
            >
              <span>View all</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {apps.length === 0 ? (
            <p className="p-6 text-sm text-[#71717A]">No applications yet.</p>
          ) : (
            <div className="divide-y divide-[#EFEFF2]">
              {apps.slice(0, 5).map((app) => (
                <Link
                  key={app.id}
                  to="/applications"
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFB] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141416] truncate">{app.name}</p>
                    <p className="text-xs text-[#71717A] truncate">
                      {app.role_title} · {app.email}
                    </p>
                  </div>
                  <StatusBadge status={app.status} />
                </Link>
              ))}
            </div>
          )}
        </section>

        {/* Recent Blog Posts */}
        <section className="rounded-2xl border border-[#E6E6E9] overflow-hidden">
          <div className="px-5 py-4 border-b border-[#EFEFF2] flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#141416]">Recent Blog Posts</h2>
            <Link
              to="/blogs"
              className="text-xs font-medium text-[#52525B] hover:text-[#141416] inline-flex items-center gap-1"
            >
              <span>Manage blogs</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
          {blogs.length === 0 ? (
            <p className="p-6 text-sm text-[#71717A]">
              No blog posts in Supabase yet. Run{" "}
              <code className="font-mono text-xs bg-[#F4F4F5] px-1.5 py-0.5 rounded">
                seed_blogs.sql
              </code>{" "}
              or create a new post.
            </p>
          ) : (
            <div className="divide-y divide-[#EFEFF2]">
              {blogs.slice(0, 5).map((post) => (
                <Link
                  key={post.id}
                  to={`/blogs/${post.id}`}
                  className="px-5 py-3.5 flex items-center justify-between gap-3 hover:bg-[#FAFAFB] transition-colors"
                >
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-[#141416] truncate">{post.title}</p>
                    <p className="text-xs text-[#71717A] truncate">
                      {post.category} · {post.publish_date}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <StatusBadge status={post.status} />
                    <ChevronRight className="w-4 h-4 text-[#A1A1AA]" />
                  </div>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}

