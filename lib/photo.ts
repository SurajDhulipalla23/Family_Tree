import type { SupabaseClient } from "@supabase/supabase-js";
import { cropRect, type Crop } from "./photoCrop";

const MAX_SIZE = 512;

/**
 * Cuts the framed square out of the picture and shrinks it in the browser, so uploads
 * stay small (~50 KB). It is drawn from the same <img> the person framed, so phone
 * photos keep the orientation they were shown in.
 */
export function cropToJpeg(image: HTMLImageElement, crop: Crop): Promise<Blob> {
  const { sx, sy, side } = cropRect(crop, image.naturalWidth, image.naturalHeight);
  const size = Math.max(1, Math.min(MAX_SIZE, Math.round(side)));
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) return Promise.reject(new Error("Could not process the photo"));
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(image, sx, sy, side, side, 0, 0, size, size);
  return new Promise((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error("Could not process the photo"))), "image/jpeg", 0.85),
  );
}

/** Uploads a photo already framed by cropToJpeg and returns its public address. */
export async function uploadPhoto(supabase: SupabaseClient, userId: string, photo: Blob) {
  const path = `${userId}/${crypto.randomUUID()}.jpg`;
  const { error } = await supabase.storage
    .from("avatars")
    .upload(path, photo, { contentType: "image/jpeg", cacheControl: "31536000" });
  if (error) throw new Error(error.message);
  return supabase.storage.from("avatars").getPublicUrl(path).data.publicUrl;
}
