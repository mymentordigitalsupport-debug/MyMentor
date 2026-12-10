import { createSupabaseAdminClient } from "@/lib/supabase/admin";

const OWNED_MEDIA_BUCKETS = ["threads_media", "articles_media"] as const;

type AdminClient = NonNullable<ReturnType<typeof createSupabaseAdminClient>>;

async function listOwnedPaths(admin: AdminClient, bucket: string, prefix: string): Promise<string[]> {
  const paths: string[] = [];
  for (let offset = 0; ; offset += 100) {
    const { data, error } = await admin.storage.from(bucket).list(prefix, { limit: 100, offset });
    if (error) throw new Error(`Could not list ${bucket} files.`);
    for (const entry of data ?? []) {
      const path = `${prefix}/${entry.name}`;
      if (entry.id) paths.push(path);
      else paths.push(...await listOwnedPaths(admin, bucket, path));
    }
    if (!data || data.length < 100) break;
  }
  return paths;
}

async function removeOwnedFiles(admin: AdminClient, userId: string) {
  for (const bucket of OWNED_MEDIA_BUCKETS) {
    const paths = await listOwnedPaths(admin, bucket, userId);
    for (let index = 0; index < paths.length; index += 100) {
      const { error } = await admin.storage.from(bucket).remove(paths.slice(index, index + 100));
      if (error) throw new Error(`Could not remove ${bucket} files.`);
    }
    if ((await listOwnedPaths(admin, bucket, userId)).length) {
      throw new Error(`Some ${bucket} files remain.`);
    }
  }
}

export async function deleteAccountCompletely(userId: string, email: string | null) {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error("Account deletion is not configured.");

  // The RPC runs relational changes in one transaction. It is safe to retry if
  // file cleanup or Auth deletion fails after that transaction commits.
  const prepared = await admin.rpc("prepare_account_deletion", {
    p_user_id: userId,
    p_email: email,
  });
  if (prepared.error) throw new Error("Could not prepare account deletion.");

  await removeOwnedFiles(admin, userId);

  const { error: authError } = await admin.auth.admin.deleteUser(userId);
  if (authError) throw new Error("Could not remove the account login.");
}
