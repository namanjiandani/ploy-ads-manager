// Reads Supabase env vars once and fails loudly if they are missing,
// so a misconfigured deploy errors at the call site instead of sending
// requests to "undefined".
export function supabaseUrl(): string {
  return required("NEXT_PUBLIC_SUPABASE_URL", process.env.NEXT_PUBLIC_SUPABASE_URL);
}

export function supabasePublishableKey(): string {
  return required(
    "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY",
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
  );
}

function required(name: string, value: string | undefined): string {
  if (!value) throw new Error(`Missing env var ${name}. See .env.example.`);
  return value;
}
