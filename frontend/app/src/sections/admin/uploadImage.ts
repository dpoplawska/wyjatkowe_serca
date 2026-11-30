import { adminFetch } from "./adminApi.ts";

export const UNSUPPORTED_FORMAT = "Ten format nie jest obsługiwany, zapisz zdjęcie jako JPG.";

// Phone photos are 5–10 MB: scale to 1600 px on the longer side, JPEG 85%.
async function resizeImage(file: File, maxSide = 1600): Promise<Blob> {
  let bitmap: ImageBitmap;
  try {
    // createImageBitmap applies the EXIF orientation, so phone photos are not rotated.
    bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
  } catch {
    // e.g. HEIC from a Mac, which Chrome cannot decode
    throw new Error(UNSUPPORTED_FORMAT);
  }
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  // PNGs with transparency would turn black in a JPEG.
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise((resolve, reject) =>
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error("Nie udało się przetworzyć zdjęcia."))),
      "image/jpeg",
      0.85,
    ),
  );
}

type UploadTicket = { uploadUrl: string; path: string; headers: Record<string, string>; previewUrl: string };

// Resizes the photo and PUTs it straight to Cloud Storage with a signed URL
// from the backend. Returns the bucket path to save with the beneficiary.
export async function uploadImage(password: string, slug: string, file: File): Promise<{ path: string; previewUrl: string }> {
  if (file.type && !file.type.startsWith("image/")) throw new Error(UNSUPPORTED_FORMAT);
  const blob = await resizeImage(file);
  const { uploadUrl, path, headers, previewUrl } = await adminFetch<UploadTicket>(
    password,
    `/admin/beneficiaries/${slug}/image-upload`,
    { method: "POST", body: JSON.stringify({ contentType: "image/jpeg", size: blob.size }) },
  );
  let put: Response;
  try {
    put = await fetch(uploadUrl, { method: "PUT", headers, body: blob });
  } catch {
    throw new Error("Wysyłka zdjęcia nie powiodła się. Spróbuj ponownie.");
  }
  if (!put.ok) throw new Error("Wysyłka zdjęcia nie powiodła się. Spróbuj ponownie.");
  return { path, previewUrl };
}
