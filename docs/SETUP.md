# Setup

## 1. Create a Supabase project

Create a project at supabase.com. In Project Settings, then API, copy the project URL and the publishable (anon) key.

## 2. Run the database migration

Open the SQL editor and run `supabase/migrations/20261220000001_init.sql`. It creates the tables, row level security, the three private storage buckets and the public `verify_invoice` function.

## 3. Configure authentication

In Authentication, then URL Configuration, set the Site URL to your app URL and add `<your-url>/auth/callback` to the redirect URLs. Email and password sign-in works straight away. For Google and Apple sign-in, enable each provider under Authentication, then Providers, and add its credentials.

## 4. Environment variables

Copy `.env.example` to `.env.local` and fill in the values.

## 5. Run

```
npm install
npm run dev
```

## Security notes

- Every table has row level security. A user can only read and write rows where `user_id` is their own id.
- Uploaded files are checked by their real content, not their file name or declared type.
- Storage buckets are private and files live in a folder named after the owner.
- Anonymous visitors can only call `verify_invoice`, which returns a small, non-sensitive summary for one secret token.
