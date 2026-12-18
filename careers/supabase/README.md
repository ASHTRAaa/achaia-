# Supabase Email Notifications Setup (Resend + Database Webhook)

This Edge Function (`notify-application`) runs automatically whenever a new row is inserted into `public.job_applications`. It:

1. Generates a **7-day private signed download URL** for the applicant's CV in `cv-uploads`.
2. Emails your team (`contact@achaialabs.tech` by default) with all candidate fields, social links, and the CV download button (`reply_to` set to the applicant's email).
3. Emails a **confirmation receipt** to the applicant from `careers@achaialabs.tech` (`reply_to` set to `contact@achaialabs.tech`).

---

## 1. Deploy the Edge Function & Set Secrets

Run these commands from inside `careers/`:

```bash
cd careers

# 1. Authenticate with Supabase (opens browser)
npx supabase login

# 2. Link this folder to your Supabase project
npx supabase link --project-ref idiscgzafdluidmtzxkl

# 3. Set secrets (replace with your real Resend API key and a random webhook secret)
npx supabase secrets set \
  RESEND_API_KEY="re_your_api_key_here" \
  WEBHOOK_SECRET="$(openssl rand -hex 24)" \
  FROM_EMAIL="Achaia Labs Careers <careers@achaialabs.tech>" \
  TEAM_NOTIFY_EMAIL="contact@achaialabs.tech"

# 4. Deploy the function (--no-verify-jwt allows the Postgres Database Webhook to call it)
npx supabase functions deploy notify-application --no-verify-jwt
```

> Keep the `WEBHOOK_SECRET` value you generated—you'll paste it into the Database Webhook header in Step 2.

---

## 2. Create the Database Webhook in Supabase Dashboard

1. Open **Supabase Dashboard** → project **`idiscgzafdluidmtzxkl`** → **Database → Webhooks**.
2. Click **Create a new hook**:
   - **Name:** `notify-job-application`
   - **Table:** `public.job_applications`
   - **Events:** check **`Insert`** only
   - **Type:** `Supabase Edge Functions`
   - **Edge Function:** `notify-application` (URL: `https://idiscgzafdluidmtzxkl.supabase.co/functions/v1/notify-application`)
   - **HTTP Headers:**
     - `Content-Type`: `application/json`
     - `x-webhook-secret`: `<exact WEBHOOK_SECRET you set above>`
3. Click **Create webhook**.

---

## 3. Test End-to-End

1. Submit a test application on `https://careers.achaialabs.tech/` (using an email address you can check).
2. Confirm:
   - Your team inbox (`contact@achaialabs.tech`) receives `[Application] Social Media x Lead Acquisition — <Name>` with the clickable **Download CV** button.
   - The applicant's email receives **We received your application for Social Media x Lead Acquisition — Achaia Labs**.
   - Check **Supabase Dashboard → Edge Functions → notify-application → Logs** if an email doesn't arrive.

