# Ninaivu+ (நினைவு+)

Never forget. Always care.

Run `npm install` and `npm run dev`. Create a production build with `npm run build`.

The app opens on Home with bottom-only primary navigation. Medicine schedules, stock, contacts, voice settings and recordings stay in this browser. Family medicine summaries are local only.

## Enable family group chat

1. Open your Ninaivu+ Supabase project. In SQL Editor, open a new query, paste the contents of `supabase/setup-family-chat.sql` and run it. Do not use an unrelated project.
2. Under project Connect/API keys, copy the Project URL and publishable key (legacy anon key also supported). Never use the service-role or secret key in a frontend.
3. In your Ninaivu+ Vercel project, open Settings > Environment Variables. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY`. For local development, copy `.env.example` into `.env.local` and fill these values. Do not commit that file.
4. In Supabase Authentication > URL Configuration, set the Site URL to your deployed app's HTTPS URL and add its `/child` URL to Redirect URLs. Enable email sign-in. Redeploy on Vercel after adding variables.
5. Open Family, create an account, confirm email if required and sign in. Create a group, open Members and invites, generate a one-time invite, and share it privately. Another signed-in member can use Join group with that code. Each invite expires in 24 hours.

Messages are saved in Supabase with membership policies. The group owner can remove members. Chat subscribes to realtime inserts and refreshes while open. It is not end-to-end encrypted. Background message notifications, remote medicine data and alerts are not implemented.

## Enable live Medical Shop lookup

1. Create a search API key at https://app.tavily.com/.
2. Add `TAVILY_API_KEY` in Vercel Settings > Environment Variables (server only, never prefix with VITE_). Redeploy.
3. Sign in to Ninaivu+ and open Shop. Enter exact tablet name, printed strength and total purchase quantity. The server searches approved Indian pharmacy domains for matching product pages and reputable sources for general uses.
4. Without the search service, a small previously verified Paracetamol/ParaCIP 500 mg example can display direct links. Other medicines require search access. No product links are fabricated and there is no generic search-page redirect. A product match is not a recommendation to switch brands. Check exact brand, formulation, strength, prescription, availability and current price. Manual price comparison is available only for verified identical products and quantities. No live price or stock claim is made. Do not enter private health details in Shop.

The search endpoint authenticates users and applies a best-effort per-process request limit. A production public launch should add a durable rate limit and usage budget.

To hear alarms, open Voice and enable alarm sound for the current session. Record a custom voice or use the default system voice. At a due time, the alarm displays and plays a tone followed by the selected voice when the active browser allows playback. Background or closed-app alarms are not available.

WhatsApp links use the supported same-tab wa.me handoff with international phone numbers. Tap the voice-call icon in WhatsApp. Contacts can be edited; telephone call and SMS remain available as backups. The 112 emergency link opens the normal dialer.
