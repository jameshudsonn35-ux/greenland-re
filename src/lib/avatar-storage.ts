import { readdir, unlink } from "node:fs/promises";
import path from "node:path";

export const AVATAR_URL_PREFIX = "/images/avatars/";
export const AVATAR_DIRECTORY = path.join(process.cwd(), "public", "images", "avatars");

function getStoredAvatarPath(url: string | null): string | null {
  if (!url?.startsWith(AVATAR_URL_PREFIX)) return null;
  const filename = url.slice(AVATAR_URL_PREFIX.length);
  if (!filename || path.basename(filename) !== filename) return null;
  return path.join(AVATAR_DIRECTORY, filename);
}

export async function removeStoredAvatar(url: string | null): Promise<void> {
  const filePath = getStoredAvatarPath(url);
  if (!filePath) return;
  try {
    await unlink(filePath);
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }
}

export async function removeStoredAvatarsForUser(userId: string): Promise<void> {
  let entries;
  try {
    entries = await readdir(AVATAR_DIRECTORY, { withFileTypes: true });
  } catch (error) {
    if (error instanceof Error && "code" in error && error.code === "ENOENT") return;
    throw error;
  }

  const prefix = `${userId}-`;
  for (const entry of entries) {
    if (entry.isFile() && entry.name.startsWith(prefix)) {
      await unlink(path.join(AVATAR_DIRECTORY, entry.name));
    }
  }
}
