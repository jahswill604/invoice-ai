# Setup

## 1. Supabase

Create a project. Run `supabase/migrations/20261221053426_clerk_schema.sql` in the SQL editor (already applied to the `invoice-ai` project). Copy the project URL and publishable key.

## 2. Clerk

Create a Clerk application and copy the publishable key and secret key. Email, password reset, Google and Apple are switched on in the Clerk dashboard.

## 3. Connect Clerk to Supabase (required, or every save is refused)

1. Clerk dashboard: open the Supabase integration and activate it. Copy the Clerk domain it shows.
2. Supabase dashboard: Authentication, then Sign In / Providers, then Third-Party Auth, then Add provider, then Clerk. Paste the domain.

## 4. Environment variables

Copy `.env.example` to `.env.local` and fill in the values. On Vercel, add the same names under Project Settings, then Environment Variables. Set `NEXT_PUBLIC_SITE_URL` to the live address, because it is printed inside every QR code. `ANTHROPIC_API_KEY` turns on AI reading of invoices.

## 5. Run

```
npm install
npm run dev
```

## Security notes

- Every table has row level security. A user can only read and write rows where `user_id` is their own id.
- Sign-in is handled by Clerk; the database checks the Clerk token on every request.
- Uploaded files are checked by their real content, not their file name or declared type.
- Storage buckets are private and files live in a folder named after the owner.
- Anonymous visitors can only call `verify_invoice`, which returns a small, non-sensitive summary for one secret token.
