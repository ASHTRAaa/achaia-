import { createClient } from "npm:@supabase/supabase-js@2";

const CV_BUCKET = "cv-uploads";
const SIGNED_URL_EXPIRY_SECONDS = 60 * 60 * 24 * 7; // 7 days

interface ApplicationRecord {
  id: string;
  created_at?: string;
  role_slug: string;
  role_title: string;
  department?: string | null;
  name: string;
  email: string;
  contact: string;
  portfolio?: string | null;
  linkedin?: string | null;
  instagram?: string | null;
  other_socials?: string[] | null;
  why_hire: string;
  cv_file_path: string;
  cv_file_name: string;
  cv_file_size?: number | null;
}

interface WebhookPayload {
  type?: string;
  table?: string;
  schema?: string;
  record?: ApplicationRecord;
}

function escapeHtml(value: string | null | undefined): string {
  if (!value) return "";
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function safeHttpUrl(raw: string | null | undefined): string | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(
      trimmed.startsWith("http://") || trimmed.startsWith("https://")
        ? trimmed
        : `https://${trimmed}`
    );
    if (parsed.protocol === "http:" || parsed.protocol === "https:") {
      return parsed.toString();
    }
  } catch {
    return null;
  }
  return null;
}

function formatFileSize(bytes?: number | null): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function timingSafeEqual(a: string, b: string): boolean {
  const encoder = new TextEncoder();
  const bufA = encoder.encode(a);
  const bufB = encoder.encode(b);
  if (bufA.length !== bufB.length) return false;
  let diff = 0;
  for (let i = 0; i < bufA.length; i++) {
    diff |= bufA[i] ^ bufB[i];
  }
  return diff === 0;
}

async function sendResendEmail(
  apiKey: string,
  payload: {
    from: string;
    to: string[];
    reply_to?: string;
    subject: string;
    html: string;
    text: string;
  }
) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(payload),
  });

  const body = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(
      `Resend API error (${res.status}): ${JSON.stringify(body)}`
    );
  }
  return body;
}

function buildTeamEmailHtml(
  record: ApplicationRecord,
  cvDownloadUrl: string | null
): string {
  const portfolioUrl = safeHttpUrl(record.portfolio);
  const linkedinUrl = safeHttpUrl(record.linkedin);
  const otherSocials = Array.isArray(record.other_socials)
    ? record.other_socials.filter(Boolean)
    : [];
  const sizeLabel = formatFileSize(record.cv_file_size);

  const linkRow = (label: string, rawVal: string | null | undefined, href: string | null) => {
    if (!rawVal) return "";
    return `
      <tr>
        <td style="padding:8px 0;color:#666666;font-size:13px;vertical-align:top;width:140px;">${escapeHtml(label)}</td>
        <td style="padding:8px 0;color:#111111;font-size:14px;">
          ${
            href
              ? `<a href="${escapeHtml(href)}" style="color:#111111;text-decoration:underline;">${escapeHtml(rawVal)}</a>`
              : escapeHtml(rawVal)
          }
        </td>
      </tr>
    `;
  };

  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f7f7f8;padding:32px 16px;color:#111111;">
      <div style="max-width:600px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e7;border-radius:16px;overflow:hidden;">
        <div style="background:#111111;color:#ffffff;padding:24px 28px;">
          <p style="margin:0 0 6px;font-size:12px;letter-spacing:0.08em;text-transform:uppercase;color:#a1a1aa;">New Job Application</p>
          <h1 style="margin:0;font-size:22px;font-weight:600;">${escapeHtml(record.role_title)}</h1>
          ${
            record.department
              ? `<p style="margin:6px 0 0;font-size:13px;color:#d4d4d8;">${escapeHtml(record.department)}</p>`
              : ""
          }
        </div>

        <div style="padding:24px 28px;">
          <table style="width:100%;border-collapse:collapse;">
            ${linkRow("Candidate", record.name, null)}
            ${linkRow("Email", record.email, `mailto:${record.email}`)}
            ${linkRow("Contact", record.contact, `tel:${record.contact}`)}
            ${linkRow("Portfolio", record.portfolio, portfolioUrl)}
            ${linkRow("LinkedIn", record.linkedin, linkedinUrl)}
            ${linkRow(
              "Instagram",
              record.instagram,
              record.instagram
                ? safeHttpUrl(
                    record.instagram.startsWith("@")
                      ? `https://instagram.com/${record.instagram.slice(1)}`
                      : record.instagram
                  )
                : null
            )}
          </table>

          ${
            otherSocials.length > 0
              ? `
                <div style="margin-top:12px;padding-top:12px;border-top:1px solid #efefef;">
                  <p style="margin:0 0 6px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#666666;">Other Social / Work Links</p>
                  <ul style="margin:0;padding-left:18px;font-size:14px;color:#111111;">
                    ${otherSocials
                      .map((item) => {
                        const url = safeHttpUrl(item);
                        return `<li style="margin-bottom:4px;">${
                          url
                            ? `<a href="${escapeHtml(url)}" style="color:#111111;text-decoration:underline;">${escapeHtml(item)}</a>`
                            : escapeHtml(item)
                        }</li>`;
                      })
                      .join("")}
                  </ul>
                </div>
              `
              : ""
          }

          <div style="margin-top:20px;padding:16px;background:#fafafa;border:1px solid #e5e5e7;border-radius:12px;">
            <p style="margin:0 0 8px;font-size:12px;font-weight:600;text-transform:uppercase;letter-spacing:0.05em;color:#666666;">Why should we hire you?</p>
            <p style="margin:0;font-size:14px;line-height:1.6;white-space:pre-wrap;color:#111111;">${escapeHtml(record.why_hire)}</p>
          </div>

          <div style="margin-top:24px;">
            ${
              cvDownloadUrl
                ? `<a href="${escapeHtml(cvDownloadUrl)}" style="display:inline-block;background:#111111;color:#ffffff;text-decoration:none;font-size:14px;font-weight:500;padding:12px 22px;border-radius:9999px;">Download CV (${escapeHtml(record.cv_file_name)}${sizeLabel ? ` · ${escapeHtml(sizeLabel)}` : ""})</a>
                   <p style="margin:10px 0 0;font-size:12px;color:#737373;">This private link expires in 7 days. You can also view this file anytime in Supabase Storage (cv-uploads).</p>`
                : `<p style="margin:0;font-size:13px;color:#666666;">CV saved at <code>${escapeHtml(record.cv_file_path)}</code> in Supabase Storage (<code>cv-uploads</code>).</p>`
            }
          </div>
        </div>
      </div>
    </div>
  `;
}

function buildApplicantEmailHtml(record: ApplicationRecord): string {
  return `
    <div style="font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;background:#f7f7f8;padding:32px 16px;color:#111111;">
      <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e5e5e7;border-radius:16px;overflow:hidden;">
        <div style="padding:28px 28px 20px;border-bottom:1px solid #efefef;">
          <p style="margin:0 0 8px;font-size:12px;font-weight:600;letter-spacing:0.08em;text-transform:uppercase;color:#666666;">Achaia Labs · Careers</p>
          <h1 style="margin:0;font-size:22px;font-weight:600;color:#111111;">Application Received</h1>
        </div>

        <div style="padding:24px 28px;font-size:15px;line-height:1.65;color:#333333;">
          <p style="margin:0 0 14px;">Hi ${escapeHtml(record.name)},</p>
          <p style="margin:0 0 14px;">
            Thanks for applying for the <strong>${escapeHtml(record.role_title)}</strong> role at Achaia Labs. We have received your application and CV (<strong>${escapeHtml(record.cv_file_name)}</strong>).
          </p>
          <p style="margin:0 0 20px;">
            Our team reviews every application carefully. If your background aligns with what we&apos;re looking for, we&apos;ll reach out directly via email or phone to schedule an intro conversation.
          </p>
          <div style="padding-top:16px;border-top:1px solid #efefef;font-size:13px;color:#666666;">
            <p style="margin:0;">Best regards,<br /><strong style="color:#111111;">Achaia Labs</strong><br />
              <a href="https://careers.achaialabs.tech" style="color:#111111;">careers.achaialabs.tech</a> · <a href="https://www.achaialabs.tech" style="color:#111111;">achaialabs.tech</a>
            </p>
          </div>
        </div>
      </div>
    </div>
  `;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") {
    return new Response(JSON.stringify({ error: "Method not allowed" }), {
      status: 405,
      headers: { "Content-Type": "application/json" },
    });
  }

  const expectedSecret = Deno.env.get("WEBHOOK_SECRET");
  if (expectedSecret) {
    const providedSecret =
      req.headers.get("x-webhook-secret") ||
      req.headers.get("authorization")?.replace(/^Bearer\s+/i, "") ||
      "";
    if (!providedSecret || !timingSafeEqual(providedSecret, expectedSecret)) {
      return new Response(JSON.stringify({ error: "Unauthorized" }), {
        status: 401,
        headers: { "Content-Type": "application/json" },
      });
    }
  }

  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");

  if (!resendApiKey || !supabaseUrl || !serviceRoleKey) {
    console.error("Missing required server environment variables.");
    return new Response(
      JSON.stringify({ error: "Server configuration incomplete" }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }

  const payload: WebhookPayload = await req.json().catch(() => ({}));
  if (payload.type !== "INSERT" || payload.table !== "job_applications" || !payload.record) {
    return new Response(JSON.stringify({ ignored: true }), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  }

  const record = payload.record;
  const fromEmail =
    Deno.env.get("FROM_EMAIL") || "Achaia Labs Careers <careers@achaialabs.tech>";
  const teamNotifyEmail =
    Deno.env.get("TEAM_NOTIFY_EMAIL") || "contact@achaialabs.tech";
  const replyToEmail =
    Deno.env.get("REPLY_TO_EMAIL") || teamNotifyEmail;

  const supabase = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false },
  });

  let cvDownloadUrl: string | null = null;
  if (record.cv_file_path) {
    const { data, error: signedErr } = await supabase.storage
      .from(CV_BUCKET)
      .createSignedUrl(record.cv_file_path, SIGNED_URL_EXPIRY_SECONDS, {
        download: record.cv_file_name || true,
      });
    if (signedErr) {
      console.error("Failed to create signed CV URL:", signedErr.message);
    } else {
      cvDownloadUrl = data?.signedUrl || null;
    }
  }

  const teamText = [
    `New Job Application: ${record.role_title}`,
    `Candidate: ${record.name}`,
    `Email: ${record.email}`,
    `Contact: ${record.contact}`,
    `Portfolio: ${record.portfolio || "N/A"}`,
    `LinkedIn: ${record.linkedin || "N/A"}`,
    `Instagram: ${record.instagram || "N/A"}`,
    `Other Socials: ${record.other_socials?.length ? record.other_socials.join(", ") : "N/A"}`,
    "",
    "Why should we hire you?",
    record.why_hire,
    "",
    cvDownloadUrl
      ? `Download CV (7-day link): ${cvDownloadUrl}`
      : `CV path: ${record.cv_file_path}`,
  ].join("\n");

  const applicantText = [
    `Hi ${record.name},`,
    "",
    `Thanks for applying for the ${record.role_title} role at Achaia Labs. We have received your application and CV (${record.cv_file_name}).`,
    "",
    "Our team reviews every application carefully and will reach out directly if your background is a match.",
    "",
    "Best regards,",
    "Achaia Labs",
    "https://careers.achaialabs.tech",
  ].join("\n");

  const [teamResult, applicantResult] = await Promise.allSettled([
    sendResendEmail(resendApiKey, {
      from: fromEmail,
      to: [teamNotifyEmail],
      reply_to: record.email,
      subject: `[Application] ${record.role_title} — ${record.name}`,
      html: buildTeamEmailHtml(record, cvDownloadUrl),
      text: teamText,
    }),
    sendResendEmail(resendApiKey, {
      from: fromEmail,
      to: [record.email],
      reply_to: replyToEmail,
      subject: `We received your application for ${record.role_title} — Achaia Labs`,
      html: buildApplicantEmailHtml(record),
      text: applicantText,
    }),
  ]);

  const errors: string[] = [];
  if (teamResult.status === "rejected") {
    console.error("Team notification email failed:", teamResult.reason);
    errors.push(`team: ${String(teamResult.reason)}`);
  }
  if (applicantResult.status === "rejected") {
    console.error("Applicant confirmation email failed:", applicantResult.reason);
    errors.push(`applicant: ${String(applicantResult.reason)}`);
  }

  if (errors.length > 0) {
    return new Response(
      JSON.stringify({ ok: false, errors }),
      { status: 502, headers: { "Content-Type": "application/json" } }
    );
  }

  return new Response(
    JSON.stringify({
      ok: true,
      applicationId: record.id,
      teamEmailId:
        teamResult.status === "fulfilled" ? teamResult.value?.id : undefined,
      applicantEmailId:
        applicantResult.status === "fulfilled"
          ? applicantResult.value?.id
          : undefined,
    }),
    { status: 200, headers: { "Content-Type": "application/json" } }
  );
});
