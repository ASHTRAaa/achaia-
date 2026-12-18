import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight,
  ChevronDown,
  Clock,
  Globe,
  Send,
  Sparkles,
  Wallet,
} from "lucide-react";
import {
  COMPANY_VALUES,
  PERKS_AND_BENEFITS,
} from "../data/roles";
import { useRoles } from "../context/RolesContext";

const PERK_ICONS = {
  clock: Clock,
  globe: Globe,
  wallet: Wallet,
  sparkles: Sparkles,
};

const FILTER_PILLS = [
  { id: "all", label: "All Roles" },
  { id: "remote", label: "Remote" },
  { id: "operations", label: "Operations" },
  { id: "marketing", label: "Marketing" },
];

export default function CareersHome() {
  const { roles } = useRoles();
  const [activePill, setActivePill] = useState("all");
  const [selectedType, setSelectedType] = useState("all");

  const employmentTypes = useMemo(() => {
    return Array.from(new Set(roles.map((r) => r.type).filter(Boolean)));
  }, [roles]);

  const filteredRoles = useMemo(() => {
    return roles.filter((role) => {
      const roleDepartments = role.departments || [role.department];
      if (activePill === "remote" && !role.isRemote) return false;
      if (activePill === "operations" && !roleDepartments.includes("Operations")) return false;
      if (activePill === "marketing" && !roleDepartments.includes("Marketing")) return false;
      if (selectedType !== "all" && role.type !== selectedType) return false;
      return true;
    });
  }, [roles, activePill, selectedType]);

  return (
    <main>
      {/* Hero + Open Roles Band with subtle diagonal architectural light beams */}
      <section className="hero-light-beams pt-14 sm:pt-20 pb-16 sm:pb-24">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          {/* Career Badge + Headline */}
          <div className="mb-10 sm:mb-12">
            <span className="inline-flex items-center px-3.5 py-1 rounded-full text-xs font-medium text-[#555555] bg-white/90 border border-[#E2E2E5] shadow-[0_1px_2px_rgba(0,0,0,0.03)] mb-5">
              Career
            </span>
            <h1 className="text-4xl sm:text-5xl md:text-[56px] font-normal tracking-[-0.03em] leading-[1.08] text-[#111111]">
              Work With Us
            </h1>
            <p className="mt-4 text-sm sm:text-base text-[#666666] max-w-xl leading-relaxed">
              Join Achaia Labs&apos; Growth &amp; Operations team—driving social storytelling, outbound lead acquisition, and qualified client pipeline.
            </p>
          </div>

          {/* Filter Pills + Filter By Dropdown */}
          <div
            id="open-roles"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6 scroll-mt-24"
          >
            <div
              role="group"
              aria-label="Filter roles by mode or department"
              className="flex flex-wrap items-center gap-2"
            >
              {FILTER_PILLS.map((pill) => {
                const isActive = activePill === pill.id;
                return (
                  <button
                    key={pill.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => setActivePill(pill.id)}
                    className={`px-4 py-2 rounded-full text-xs sm:text-[13px] font-medium transition-colors cursor-pointer ${
                      isActive
                        ? "bg-[#111111] text-white border border-[#111111]"
                        : "bg-white text-[#111111] border border-[#DFDFE2] hover:border-[#111111]"
                    }`}
                  >
                    {pill.label}
                  </button>
                );
              })}
            </div>

            <div className="relative self-start sm:self-auto">
              <label htmlFor="employment-type-filter" className="visually-hidden">
                Filter by employment type
              </label>
              <select
                id="employment-type-filter"
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="appearance-none bg-white border border-[#DFDFE2] hover:border-[#111111] text-[#111111] text-xs sm:text-[13px] font-medium rounded-full pl-4 pr-10 py-2 cursor-pointer transition-colors focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111]"
              >
                <option value="all">Filter by: All Types</option>
                {employmentTypes.map((type) => (
                  <option key={type} value={type}>
                    {type}
                  </option>
                ))}
              </select>
              <ChevronDown
                className="w-3.5 h-3.5 text-[#555555] pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
            </div>
          </div>

          {/* Open Roles List */}
          {filteredRoles.length === 0 ? (
            <div className="rounded-2xl border border-[#E5E5E7] bg-white p-10 text-center space-y-3">
              <p className="text-base font-medium text-[#111111]">
                No roles match the selected filters right now.
              </p>
              <p className="text-sm text-[#666666]">
                Try resetting the filters to view all Operations and Marketing openings.
              </p>
              <button
                type="button"
                onClick={() => {
                  setActivePill("all");
                  setSelectedType("all");
                }}
                className="mt-2 px-5 py-2 rounded-full bg-[#111111] text-white text-xs font-medium hover:bg-[#2A2A2A] transition-colors cursor-pointer"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="space-y-3">
              {filteredRoles.map((role) => (
                <article
                  key={role.slug}
                  className="group rounded-2xl border border-[#E5E5E7] bg-white hover:border-[#B8B8BE] hover:shadow-[0_6px_24px_-12px_rgba(0,0,0,0.12)] transition-all duration-200 px-5 sm:px-7 py-4 sm:py-5"
                >
                  <div className="grid grid-cols-1 md:grid-cols-12 items-start md:items-center gap-4">
                    {/* Role Title + Department */}
                    <div className="md:col-span-5 min-w-0">
                      <Link
                        to={`/roles/${role.slug}`}
                        className="inline-flex items-center gap-2 text-base sm:text-[17px] font-medium text-[#111111] group-hover:text-black focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#111111] rounded"
                      >
                        <span className="truncate">{role.title}</span>
                        <ArrowUpRight
                          className="w-4 h-4 text-[#888888] opacity-0 -translate-x-1 group-hover:opacity-100 group-hover:translate-x-0 transition-all shrink-0"
                          aria-hidden="true"
                        />
                      </Link>
                      <p className="text-xs text-[#737373] mt-0.5">
                        {role.department} · {role.focusArea}
                      </p>
                    </div>

                    {/* Type & Location columns matching reference */}
                    <div className="md:col-span-2 text-xs sm:text-[13px] text-[#666666]">
                      {role.type}
                    </div>

                    <div className="md:col-span-3 text-xs sm:text-[13px] text-[#666666]">
                      {role.location}
                    </div>

                    {/* Explicit Apply Link with Icon -> navigates to role description */}
                    <div className="md:col-span-2 flex items-center md:justify-end gap-2 pt-1 md:pt-0">
                      <Link
                        to={`/roles/${role.slug}`}
                        aria-label={`View role for ${role.title}`}
                        className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-medium active:scale-[0.98] transition-all shrink-0 ${
                          role.acceptingApplications === false
                            ? "bg-[#F4F4F5] text-[#666666] border border-[#E2E2E5] hover:border-[#111111]"
                            : "bg-[#111111] text-white hover:bg-[#2A2A2A]"
                        }`}
                      >
                        <span>{role.acceptingApplications === false ? "Paused" : "Apply"}</span>
                        {role.acceptingApplications !== false && (
                          <Send className="w-3 h-3" aria-hidden="true" />
                        )}
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </div>
      </section>

      {/* Our Perks and Benefits (2x2 clean grid matching reference) */}
      <section className="py-16 sm:py-24 border-t border-[#F0F0F2] bg-white">
        <div className="max-w-4xl mx-auto px-5 sm:px-8">
          <h2 className="text-2xl sm:text-3xl font-normal tracking-[-0.02em] text-center text-[#111111] mb-12 sm:mb-14">
            Our Perks and Benefits
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-12 gap-y-10 sm:gap-y-12">
            {PERKS_AND_BENEFITS.map((perk) => {
              const Icon = PERK_ICONS[perk.icon] || Sparkles;
              return (
                <div key={perk.id} className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-full bg-[#F4F4F5] border border-[#E8E8EC] flex items-center justify-center shrink-0 mt-0.5">
                    <Icon className="w-4 h-4 text-[#111111]" aria-hidden="true" />
                  </div>
                  <div className="space-y-1.5">
                    <h3 className="text-base sm:text-[17px] font-medium text-[#111111]">
                      {perk.title}
                    </h3>
                    <p className="text-xs sm:text-[13px] text-[#666666] leading-relaxed">
                      {perk.description}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Deeply Held Values & Mission Section (Asymmetric layout matching right side of reference) */}
      <section className="py-16 sm:py-24 bg-[#FAFAFB] border-t border-[#F0F0F2]">
        <div className="max-w-5xl mx-auto px-5 sm:px-8">
          <div className="max-w-3xl mb-12 sm:mb-16">
            <h2 className="text-2xl sm:text-4xl font-normal tracking-[-0.025em] leading-[1.2] text-[#111111]">
              Our deeply held values
            </h2>
            <p className="text-2xl sm:text-4xl font-normal tracking-[-0.025em] leading-[1.2] text-[#555555] mt-1">
              Our mission: to build operational systems &amp; growth engines that scale.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
            {/* Editorial Photo Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl overflow-hidden border border-[#E5E5E7] bg-[#EAECEF] aspect-[4/3] lg:aspect-[5/6]">
                <img
                  src="/images/studio-team.png"
                  alt="Achaia Labs team collaborating in studio"
                  className="w-full h-full object-cover grayscale contrast-110"
                />
              </div>
            </div>

            {/* Numbered Values 01 - 04 + Apply Now CTA */}
            <div className="lg:col-span-7 flex flex-col justify-between h-full">
              <ol className="divide-y divide-[#E5E5E7] border-t border-b border-[#E5E5E7]">
                {COMPANY_VALUES.map((val) => (
                  <li
                    key={val.number}
                    className="py-5 sm:py-6 flex items-baseline gap-6 sm:gap-8"
                  >
                    <span className="text-xs font-mono text-[#888888] shrink-0">
                      {val.number}
                    </span>
                    <div>
                      <h3 className="text-lg sm:text-xl font-normal text-[#111111]">
                        {val.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-[#666666] mt-1">
                        {val.description}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>

              <div className="pt-8 flex justify-end">
                <button
                  type="button"
                  onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                  className="inline-flex items-center gap-2 px-6 py-3 rounded-full bg-[#111111] text-white text-xs sm:text-sm font-medium hover:bg-[#2A2A2A] active:scale-[0.98] transition-all cursor-pointer"
                >
                  <span>Apply Now!</span>
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>
    </main>
  );
}

