import { createSupabaseAdminClient } from "@/lib/supabase/admin";
import type { Resource, ResourceCategory } from "@/types";

const BUCKET = "resources";
const SIGNED_URL_TTL_SECONDS = 60 * 60;

type StorageFile = {
  id?: string | null;
  name: string;
  created_at?: string | null;
  updated_at?: string | null;
  metadata?: { mimetype?: string | null } | null;
};

function titleFromPath(path: string) {
  const filename = path.split("/").at(-1) ?? path;
  return decodeURIComponent(filename)
    .replace(/\.[^.]+$/, "")
    .replace(/[-_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function memberCategory(title: string, category: string): ResourceCategory {
  const normalized = title.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
  const bookTitles = [
    "uprooting drug abuse",
    "from addicts to leaders",
    "protecting the next generation",
  ];
  return category === "book" || bookTitles.some((bookTitle) => normalized.includes(bookTitle)) ? "book" : "general";
}

function categoryFromFile(file: StorageFile): ResourceCategory {
  return memberCategory(file.name, "reading");
}

async function listBucketFiles(prefix = ""): Promise<Array<{ file: StorageFile; path: string }>> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];

  const { data, error } = await admin.storage.from(BUCKET).list(prefix, {
    limit: 100,
    sortBy: { column: "name", order: "asc" },
  });
  if (error) return [];

  const entries = (data ?? []) as StorageFile[];
  const files = entries
    .filter((entry) => Boolean(entry.id) && entry.name !== ".emptyFolderPlaceholder")
    .map((file) => ({ file, path: `${prefix}${file.name}` }));
  const folders = entries.filter((entry) => !entry.id).map((entry) => `${prefix}${entry.name}/`);
  const nested = await Promise.all(folders.map((folder) => listBucketFiles(folder)));

  return [...files, ...nested.flat()];
}

export type StoredResourceFile = {
  id: string;
  path: string;
  title: string;
  category: ResourceCategory;
  createdAt: string;
  downloadUrl: string | null;
};

export async function getStoredResourceFiles(): Promise<StoredResourceFile[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) return [];

  const files = await listBucketFiles();
  return Promise.all(files.map(async ({ file, path }) => {
    const { data } = await admin.storage.from(BUCKET).createSignedUrl(path, SIGNED_URL_TTL_SECONDS);
    return {
      id: `storage:${path}`,
      path,
      title: titleFromPath(path) || "Resource document",
      category: categoryFromFile(file),
      createdAt: file.updated_at ?? file.created_at ?? "",
      downloadUrl: data?.signedUrl ?? null,
    };
  }));
}

async function resolveResourceUrl(admin: NonNullable<ReturnType<typeof createSupabaseAdminClient>>, value: string, download = false) {
  if (/^https?:\/\//i.test(value)) return download ? null : value;
  const { data } = await admin.storage.from(BUCKET).createSignedUrl(value, SIGNED_URL_TTL_SECONDS, download ? { download: true } : undefined);
  return data?.signedUrl ?? null;
}

export async function getMemberResources(canAccessBooks = false): Promise<Resource[]> {
  const admin = createSupabaseAdminClient();
  if (!admin) throw new Error("Resource service is unavailable.");

  const { data, error } = await admin
    .from("resources")
    .select("id,title,category,description,file_url,is_published,sort_order,created_at,updated_at")
    .eq("is_published", true)
    .in("category", ["book", "reading", "worksheet", "support"])
    .order("sort_order", { ascending: true });

  if (error) {
    console.error("[resources] published resource query failed", { code: error.code });
    throw new Error("Resources could not be loaded.");
  }
  const databaseResources: Resource[] = (await Promise.all((data ?? []).map(async (resource): Promise<Resource | null> => {
    if (!resource.file_url) return null;
    const category = memberCategory(resource.title, resource.category);
    const isBook = category === "book";
    const allowed = !isBook || canAccessBooks;
    const [url, downloadUrl] = allowed
      ? await Promise.all([
        resolveResourceUrl(admin, resource.file_url),
        isBook ? resolveResourceUrl(admin, resource.file_url, true) : Promise.resolve(null),
      ])
      : [null, null];
    return { id: resource.id, title: resource.title, category, description: resource.description, url, downloadUrl, is_published: resource.is_published, sort_order: resource.sort_order, created_at: resource.created_at, updated_at: resource.updated_at };
  }))).filter((resource): resource is Resource => resource !== null);
  return databaseResources;
}
