import { randomUUID } from "node:crypto";
import { mkdir, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { users } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { AVATAR_DIRECTORY, AVATAR_URL_PREFIX, removeStoredAvatar } from "@/lib/avatar-storage";

export const runtime = "nodejs";

const MAX_FILE_SIZE = 2 * 1024 * 1024;

function getImageType(bytes: Buffer): { mime: string; extension: string } | null {
  if (bytes.length >= 8 && bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))) {
    return { mime: "image/png", extension: "png" };
  }
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { mime: "image/jpeg", extension: "jpg" };
  }
  if (
    bytes.length >= 12 &&
    bytes.toString("ascii", 0, 4) === "RIFF" &&
    bytes.toString("ascii", 8, 12) === "WEBP"
  ) {
    return { mime: "image/webp", extension: "webp" };
  }
  return null;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  const contentLength = Number(request.headers.get("content-length"));
  if (Number.isFinite(contentLength) && contentLength > MAX_FILE_SIZE + 64 * 1024) {
    return NextResponse.json({ error: "Avatar images must be no larger than 2 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }

  const file = formData.get("avatar");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose an image to upload." }, { status: 400 });
  }
  if (file.size === 0 || file.size > MAX_FILE_SIZE) {
    return NextResponse.json({ error: "Avatar images must be between 1 byte and 2 MB." }, { status: 400 });
  }

  let bytes: Buffer;
  try {
    bytes = Buffer.from(await file.arrayBuffer());
  } catch {
    return NextResponse.json({ error: "The uploaded image could not be read." }, { status: 400 });
  }

  const imageType = getImageType(bytes);
  if (!imageType || (file.type && file.type !== imageType.mime)) {
    return NextResponse.json({ error: "Upload a PNG, JPEG, or WebP image." }, { status: 400 });
  }

  const filename = `${user.id}-${randomUUID()}.${imageType.extension}`;
  const newUrl = `${AVATAR_URL_PREFIX}${filename}`;
  const newFilePath = path.join(AVATAR_DIRECTORY, filename);

  try {
    await mkdir(AVATAR_DIRECTORY, { recursive: true });
    await writeFile(newFilePath, bytes, { flag: "wx" });
  } catch (error) {
    console.error("Could not save uploaded avatar.", error);
    return NextResponse.json({ error: "The avatar could not be saved." }, { status: 500 });
  }

  try {
    await db.update(users).set({ avatarPicture: newUrl }).where(eq(users.id, user.id));
  } catch (error) {
    try {
      await unlink(newFilePath);
    } catch (cleanupError) {
      console.error("Could not clean up an unreferenced avatar upload.", cleanupError);
    }
    console.error("Could not update the user's avatar.", error);
    return NextResponse.json({ error: "The avatar could not be saved." }, { status: 500 });
  }

  try {
    await removeStoredAvatar(user.avatarPicture);
  } catch (error) {
    console.error("Could not remove the user's previous avatar.", error);
  }

  return NextResponse.json({ avatarPicture: newUrl });
}

export async function DELETE() {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Authentication required." }, { status: 401 });

  try {
    await db.update(users).set({ avatarPicture: null }).where(eq(users.id, user.id));
  } catch (error) {
    console.error("Could not clear the user's avatar.", error);
    return NextResponse.json({ error: "The avatar could not be removed." }, { status: 500 });
  }

  try {
    await removeStoredAvatar(user.avatarPicture);
  } catch (error) {
    console.error("Could not remove the user's avatar file.", error);
  }

  return NextResponse.json({ avatarPicture: null });
}
