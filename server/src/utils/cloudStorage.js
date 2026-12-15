import crypto from "crypto";

const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_MIME_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const ALLOWED_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp"]);

export class CloudStorageConfigError extends Error {
  constructor(message, requiredEnv = []) {
    super(message);
    this.name = "CloudStorageConfigError";
    this.status = 503;
    this.code = "CLOUD_STORAGE_NOT_CONFIGURED";
    this.requiredEnv = requiredEnv;
  }
}

export function getStorageStatus() {
  const hasCloudinary = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY &&
      process.env.CLOUDINARY_API_SECRET
  );
  const hasVercelBlob = Boolean(process.env.BLOB_READ_WRITE_TOKEN);
  const hasSupabase = Boolean(
    process.env.SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY
  );

  let provider = null;
  if (hasCloudinary) provider = "cloudinary";
  else if (hasVercelBlob) provider = "vercel-blob";
  else if (hasSupabase) provider = "supabase";

  return {
    configured: Boolean(provider),
    provider,
    supportedProviders: [
      {
        name: "Cloudinary",
        env: ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"]
      },
      {
        name: "Vercel Blob",
        env: ["BLOB_READ_WRITE_TOKEN"]
      },
      {
        name: "Supabase Storage",
        env: ["SUPABASE_URL", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_STORAGE_BUCKET (optional)"]
      }
    ]
  };
}

function detectImageSignature(buffer) {
  if (!buffer || buffer.length < 12) return null;
  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { mimeType: "image/jpeg", ext: "jpg" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47
  ) {
    return { mimeType: "image/png", ext: "png" };
  }
  // WEBP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return { mimeType: "image/webp", ext: "webp" };
  }
  return null;
}

export function parseAndValidateBase64Image({ dataUrl, dataBase64, mimeType = "", fileName = "" }) {
  let resolvedMime = String(mimeType || "").toLowerCase().trim();
  let rawBase64 = String(dataBase64 || "").trim();

  if (dataUrl && typeof dataUrl === "string") {
    const match = dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
    if (!match) {
      const err = new Error("Invalid image data URL format.");
      err.status = 400;
      throw err;
    }
    resolvedMime = match[1].toLowerCase();
    rawBase64 = match[2];
  }

  if (!rawBase64) {
    const err = new Error("Image file payload is required.");
    err.status = 400;
    throw err;
  }

  if (fileName) {
    const dotIdx = fileName.lastIndexOf(".");
    const ext = dotIdx >= 0 ? fileName.slice(dotIdx).toLowerCase() : "";
    if (ext && !ALLOWED_EXTENSIONS.has(ext)) {
      const err = new Error("Unsupported file extension. Allowed formats: JPG, JPEG, PNG, WEBP.");
      err.status = 400;
      throw err;
    }
  }

  if (resolvedMime && !ALLOWED_MIME_TYPES.has(resolvedMime)) {
    const err = new Error("Unsupported image format. Only JPG, JPEG, PNG, and WEBP are allowed.");
    err.status = 400;
    throw err;
  }

  const buffer = Buffer.from(rawBase64, "base64");
  if (!buffer.length) {
    const err = new Error("Empty image file.");
    err.status = 400;
    throw err;
  }

  if (buffer.length > MAX_IMAGE_BYTES) {
    const err = new Error("Image exceeds maximum allowed size of 5 MB.");
    err.status = 400;
    throw err;
  }

  const detected = detectImageSignature(buffer);
  if (!detected) {
    const err = new Error("Invalid image binary. File must be a valid JPG, PNG, or WEBP image.");
    err.status = 400;
    throw err;
  }

  return {
    buffer,
    mimeType: detected.mimeType,
    ext: detected.ext
  };
}

async function uploadToCloudinary({ buffer, mimeType, facultyId }) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;
  const folder = process.env.CLOUDINARY_FOLDER || "assetorbit/faculty";
  const timestamp = Math.floor(Date.now() / 1000);
  const publicId = `${facultyId}_${timestamp}`;

  const signaturePayload = `folder=${folder}&public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(signaturePayload).digest("hex");

  const form = new FormData();
  form.append("file", new Blob([buffer], { type: mimeType }), `${publicId}`);
  form.append("api_key", apiKey);
  form.append("timestamp", String(timestamp));
  form.append("folder", folder);
  form.append("public_id", publicId);
  form.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    body: form
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.secure_url) {
    throw new Error(data?.error?.message || "Cloudinary upload failed.");
  }

  return {
    url: data.secure_url,
    publicId: data.public_id,
    provider: "cloudinary"
  };
}

async function uploadToVercelBlob({ buffer, mimeType, ext, facultyId }) {
  const token = process.env.BLOB_READ_WRITE_TOKEN;
  const pathname = `faculty-photos/${facultyId}-${Date.now()}.${ext}`;
  const response = await fetch(`https://blob.vercel-storage.com/${pathname}`, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      "x-api-version": "7",
      "x-content-type": mimeType,
      "x-add-random-suffix": "1"
    },
    body: buffer
  });

  const data = await response.json().catch(() => ({}));
  if (!response.ok || !data.url) {
    throw new Error(data?.error?.message || "Vercel Blob upload failed.");
  }

  return {
    url: data.url,
    publicId: data.pathname || pathname,
    provider: "vercel-blob"
  };
}

async function uploadToSupabase({ buffer, mimeType, ext, facultyId }) {
  const supabaseUrl = process.env.SUPABASE_URL.replace(/\/$/, "");
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const bucket = process.env.SUPABASE_STORAGE_BUCKET || "faculty-photos";
  const objectPath = `${facultyId}/${Date.now()}.${ext}`;

  const response = await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${objectPath}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${serviceKey}`,
      apikey: serviceKey,
      "Content-Type": mimeType,
      "x-upsert": "true"
    },
    body: buffer
  });

  if (!response.ok) {
    const data = await response.json().catch(() => ({}));
    throw new Error(data?.message || data?.error || "Supabase Storage upload failed.");
  }

  return {
    url: `${supabaseUrl}/storage/v1/object/public/${bucket}/${objectPath}`,
    publicId: objectPath,
    provider: "supabase"
  };
}

export async function uploadFacultyPhoto({ buffer, mimeType, ext, facultyId }) {
  const status = getStorageStatus();
  if (!status.configured) {
    throw new CloudStorageConfigError(
      "Persistent cloud image storage is not configured on the server. Configure Cloudinary (CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET), Vercel Blob (BLOB_READ_WRITE_TOKEN), or Supabase Storage (SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY).",
      status.supportedProviders
    );
  }

  if (status.provider === "cloudinary") {
    return uploadToCloudinary({ buffer, mimeType, facultyId });
  }
  if (status.provider === "vercel-blob") {
    return uploadToVercelBlob({ buffer, mimeType, ext, facultyId });
  }
  if (status.provider === "supabase") {
    return uploadToSupabase({ buffer, mimeType, ext, facultyId });
  }

  throw new CloudStorageConfigError("No persistent cloud storage provider available.", status.supportedProviders);
}

export async function deleteRemotePhoto(publicId) {
  if (!publicId) return;
  const status = getStorageStatus();
  try {
    if (status.provider === "cloudinary") {
      const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
      const apiKey = process.env.CLOUDINARY_API_KEY;
      const apiSecret = process.env.CLOUDINARY_API_SECRET;
      const timestamp = Math.floor(Date.now() / 1000);
      const signature = crypto
        .createHash("sha1")
        .update(`public_id=${publicId}&timestamp=${timestamp}${apiSecret}`)
        .digest("hex");

      const form = new FormData();
      form.append("public_id", publicId);
      form.append("api_key", apiKey);
      form.append("timestamp", String(timestamp));
      form.append("signature", signature);
      await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
        method: "POST",
        body: form
      });
    } else if (status.provider === "supabase") {
      const supabaseUrl = process.env.SUPABASE_URL.replace(/\/$/, "");
      const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
      const bucket = process.env.SUPABASE_STORAGE_BUCKET || "faculty-photos";
      await fetch(`${supabaseUrl}/storage/v1/object/${bucket}/${publicId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${serviceKey}`,
          apikey: serviceKey
        }
      });
    }
  } catch (err) {
    console.warn("[CloudStorage] Notice during remote photo cleanup:", err.message);
  }
}
