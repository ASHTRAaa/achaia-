import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  MapPin,
  Send,
  Wallet,
} from "lucide-react";
import { useRoles } from "../context/RolesContext";

export default function RoleDetail({ onApply }) {
  const { roles } = useRoles();
  const { slug } = useParams();
  const currentIndex = roles.findIndex((r) => r.slug === slug);
  const role = currentIndex >= 0 ? roles[currentIndex] : null;

  if (!role) {
    return (
      <main className="max-w-3xl mx-auto px-5 sm:px-8 py-24 text-center space-y-5">
        <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-medium text-[#555555] border border-[#E5E5E7]">
          Role Not Found
        </span>
        <h1 className="text-3xl sm:text-4xl font-normal tracking-tight text-[#111111]">
          This opening is no longer available.
        </h1>
        <p className="text-sm sm:text-base text-[#666666]">
          Explore all active Operations and Marketing roles at Achaia Labs.
        </p>
        <Link
          to="/"
          className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-[#2A2A2A] transition-colors"
        >
          <ArrowLeft className="w-4 h-4" aria-hidden="true" />
          <span>View All Open Roles</span>
        </Link>
      </main>
    );
  }

  const prevRole = roles[(currentIndex - 1 + roles.length) % roles.length];
  const nextRole = roles[(currentIndex + 1) % roles.length];
  const canApply = role.acceptingApplications !== false && role.status !== "paused";

  return (
    <main>
      {/* Header Band */}
      <section className="hero-light-beams pt-10 sm:pt-14 pb-12 border-b border-[#EFEFEF]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-xs sm:text-sm font-medium text-[#555555] hover:text-[#111111] transition-colors mb-8"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to All Open Roles</span>
          </Link>

          {/* Role Switcher Tabs when multiple roles are open */}
          {roles.length > 1 && (
            <nav
              aria-label="Browse open roles"
              className="flex flex-wrap items-center gap-2 mb-8"
            >
              {roles.map((item) => {
                const active = item.slug === role.slug;
                return (
                  <Link
                    key={item.slug}
                    to={`/roles/${item.slug}`}
                    aria-current={active ? "page" : undefined}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      active
                        ? "bg-[#111111] text-white"
                        : "bg-white text-[#555555] border border-[#E2E2E5] hover:border-[#111111] hover:text-[#111111]"
                    }`}
                  >
                    {item.focusArea}
                  </Link>
                );
              })}
            </nav>
          )}

          <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div className="space-y-4">
              <div className="flex flex-wrap items-center gap-2">
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-medium bg-white border border-[#E2E2E5] text-[#111111]">
                  {role.department}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white border border-[#E2E2E5] text-[#555555]">
                  <Briefcase className="w-3.5 h-3.5" aria-hidden="true" />
                  {role.type}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium bg-white border border-[#E2E2E5] text-[#555555]">
                  <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                  {role.location}
                </span>
              </div>

              <h1 className="text-3xl sm:text-5xl font-normal tracking-[-0.03em] text-[#111111]">
                {role.title}
              </h1>
              <p className="text-sm sm:text-base text-[#555555] max-w-2xl leading-relaxed">
                {role.summary}
              </p>
            </div>

            {canApply ? (
              <button
                type="button"
                onClick={() => onApply(role.slug)}
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-[#2A2A2A] active:scale-[0.98] transition-all shrink-0 cursor-pointer"
              >
                <span>Apply for this Role</span>
                <Send className="w-4 h-4" aria-hidden="true" />
              </button>
            ) : (
              <span className="inline-flex items-center justify-center px-5 py-3 rounded-full bg-amber-50 border border-amber-200 text-amber-800 text-xs sm:text-sm font-medium shrink-0">
                Applications Currently Paused
              </span>
            )}
          </div>
        </div>
      </section>

      {/* Main Content + Sticky Apply Card */}
      <section className="py-12 sm:py-16 bg-white">
        <div className="max-w-5xl mx-auto px-5 sm:px-8 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
          <div className="lg:col-span-8 space-y-10">
            <div className="space-y-3">
              <h2 className="text-xl font-medium text-[#111111]">About the Role</h2>
              <p className="text-sm sm:text-base text-[#444444] leading-relaxed">
                {role.about}
              </p>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-medium text-[#111111]">
                What You&apos;ll Own
              </h2>
              <ul className="space-y-3">
                {role.responsibilities.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-[#444444]">
                    <span className="w-5 h-5 rounded-full bg-[#F4F4F5] border border-[#E5E5E7] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-[#111111]" aria-hidden="true" />
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-medium text-[#111111]">
                What We&apos;re Looking For
              </h2>
              <ul className="space-y-3">
                {role.requirements.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-[#444444]">
                    <span className="w-5 h-5 rounded-full bg-[#F4F4F5] border border-[#E5E5E7] flex items-center justify-center shrink-0 mt-0.5">
                      <Check className="w-3 h-3 text-[#111111]" aria-hidden="true" />
                    </span>
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="space-y-4">
              <h2 className="text-xl font-medium text-[#111111]">
                Nice to Have
              </h2>
              <ul className="space-y-2.5">
                {role.niceToHave.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm sm:text-base text-[#555555]">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#888888] shrink-0 mt-2.5" />
                    <span className="leading-relaxed">{item}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          {/* Sticky Summary & Apply Card */}
          <aside className="lg:col-span-4 lg:sticky lg:top-24 space-y-4">
            <div className="rounded-2xl border border-[#E5E5E7] bg-[#FAFAFB] p-6 space-y-5">
              <h2 className="text-base font-medium text-[#111111]">
                Role Snapshot
              </h2>

              <dl className="space-y-3.5 text-sm">
                <div className="flex items-start justify-between gap-4 border-b border-[#ECECEF] pb-3">
                  <dt className="text-[#666666]">Department</dt>
                  <dd className="font-medium text-[#111111] text-right">{role.department}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-[#ECECEF] pb-3">
                  <dt className="text-[#666666]">Commitment</dt>
                  <dd className="font-medium text-[#111111] text-right">{role.type}</dd>
                </div>
                <div className="flex items-start justify-between gap-4 border-b border-[#ECECEF] pb-3">
                  <dt className="text-[#666666]">Location</dt>
                  <dd className="font-medium text-[#111111] text-right">{role.location}</dd>
                </div>
                <div className="flex items-start gap-2.5 pt-1">
                  <Wallet className="w-4 h-4 text-[#111111] shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <dt className="text-xs text-[#666666]">Compensation</dt>
                    <dd className="font-medium text-[#111111] text-xs sm:text-sm mt-0.5">
                      {role.compensation}
                    </dd>
                  </div>
                </div>
              </dl>

              {canApply ? (
                <button
                  type="button"
                  onClick={() => onApply(role.slug)}
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#111111] text-white text-sm font-medium hover:bg-[#2A2A2A] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span>Apply Now</span>
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled
                  className="w-full inline-flex items-center justify-center gap-2 px-5 py-3 rounded-full bg-[#EFEFF2] text-[#737373] text-sm font-medium cursor-not-allowed"
                >
                  <span>Applications Paused</span>
                </button>
              )}

              <p className="text-xs text-[#737373] text-center">
                Takes ~2 minutes · CV &amp; portfolio/socials accepted
              </p>
            </div>
          </aside>
        </div>

        {/* Next / Previous Role Navigation */}
        {roles.length > 1 && (
          <div className="max-w-5xl mx-auto px-5 sm:px-8 mt-14 pt-8 border-t border-[#EFEFEF] grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Link
              to={`/roles/${prevRole.slug}`}
              className="group rounded-2xl border border-[#E5E5E7] p-5 hover:border-[#111111] transition-colors flex items-center justify-between gap-4"
            >
              <div>
                <span className="text-xs text-[#737373] block mb-1">Previous Role</span>
                <span className="text-sm sm:text-base font-medium text-[#111111]">
                  {prevRole.title}
                </span>
              </div>
              <ArrowLeft className="w-4 h-4 text-[#666666] group-hover:text-[#111111] shrink-0" aria-hidden="true" />
            </Link>

            <Link
              to={`/roles/${nextRole.slug}`}
              className="group rounded-2xl border border-[#E5E5E7] p-5 hover:border-[#111111] transition-colors flex items-center justify-between gap-4 sm:text-right sm:flex-row-reverse"
            >
              <div>
                <span className="text-xs text-[#737373] block mb-1">Next Role</span>
                <span className="text-sm sm:text-base font-medium text-[#111111]">
                  {nextRole.title}
                </span>
              </div>
              <ArrowRight className="w-4 h-4 text-[#666666] group-hover:text-[#111111] shrink-0" aria-hidden="true" />
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}

