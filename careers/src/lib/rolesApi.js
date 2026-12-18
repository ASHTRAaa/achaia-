import { OPEN_ROLES } from "../data/roles";
import { supabase } from "./supabaseClient";

export const JOB_ROLES_TABLE = "job_roles";

function mapDbRole(row) {
  return {
    id: row.id,
    slug: row.slug,
    title: row.title,
    department: row.department || "Engineering",
    departments:
      Array.isArray(row.departments) && row.departments.length > 0
        ? row.departments
        : [row.department || "Engineering"],
    focusArea: row.focus_area || row.department || "",
    type: row.type || "Full-Time",
    location: row.location || "Remote",
    isRemote: Boolean(row.is_remote),
    compensation: row.compensation || "",
    summary: row.summary || "",
    about: row.about || "",
    responsibilities: Array.isArray(row.responsibilities) ? row.responsibilities : [],
    requirements: Array.isArray(row.requirements) ? row.requirements : [],
    niceToHave: Array.isArray(row.nice_to_have) ? row.nice_to_have : [],
    status: row.status || "open",
    acceptingApplications:
      row.status === "open" && row.accepting_applications !== false,
  };
}

export async function fetchPublicRoles() {
  if (!supabase) {
    return {
      roles: OPEN_ROLES.map((r) => ({ ...r, status: "open", acceptingApplications: true })),
      source: "static",
    };
  }

  try {
    const { data, error } = await supabase
      .from(JOB_ROLES_TABLE)
      .select("*")
      .in("status", ["open", "paused"])
      .order("sort_order", { ascending: true })
      .order("created_at", { ascending: false });

    if (error || !Array.isArray(data)) {
      return {
        roles: OPEN_ROLES.map((r) => ({ ...r, status: "open", acceptingApplications: true })),
        source: "static",
      };
    }

    // If table exists and was intentionally emptied by admin (all closed), honor it
    return {
      roles: data.map(mapDbRole),
      source: "supabase",
    };
  } catch {
    return {
      roles: OPEN_ROLES.map((r) => ({ ...r, status: "open", acceptingApplications: true })),
      source: "static",
    };
  }
}

