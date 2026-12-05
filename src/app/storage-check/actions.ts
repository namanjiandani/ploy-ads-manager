"use server";

import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/admin";
import { SAMPLE_PNG_BASE64 } from "./sample-image";
import { BUCKET, SAMPLE_PATH } from "./constants";

// Uploads a fixed, inlined PNG (no user input) to a fixed path, overwriting
// the previous one. Server Actions are reachable by direct POST, so keeping
// the payload fixed means this page cannot be used to store arbitrary files.
export async function uploadSample() {
  const supabase = createAdminClient();
  const bytes = Buffer.from(SAMPLE_PNG_BASE64, "base64");

  const { error } = await supabase.storage
    .from(BUCKET)
    .upload(SAMPLE_PATH, bytes, { contentType: "image/png", upsert: true });

  if (error) throw new Error(`Upload failed: ${error.message}`);
  revalidatePath("/storage-check");
}
