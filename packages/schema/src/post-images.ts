import { MAX_POST_IMAGES } from "./constants";

export const MAX_POST_IMAGE_URL_LENGTH = 2048;

export const POST_IMAGE_INVALID_MESSAGE =
  "Ảnh không hợp lệ hoặc không thuộc tài khoản của bạn";
export const POST_IMAGE_DUPLICATE_MESSAGE = "Ảnh bị trùng trong bài đăng";
export const POST_IMAGE_TOO_MANY_MESSAGE = `Tối đa ${MAX_POST_IMAGES} ảnh mỗi bài đăng`;
export const POST_IMAGE_TOO_LONG_MESSAGE = "URL ảnh quá dài";

export interface ValidatePostImageUrlsOptions {
  userId: string;

  publicBaseUrl: string;

  fallbackBaseUrl?: string;
}

export type PostImageValidation =
  { ok: true; images: string[] } | { ok: false; message: string };

function checkOwnedMediaUrl(
  url: string,
  base: URL,
  expectedPrefix: string,
): string | null {
  if (url.length > MAX_POST_IMAGE_URL_LENGTH) {
    return POST_IMAGE_TOO_LONG_MESSAGE;
  }

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    return POST_IMAGE_INVALID_MESSAGE;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return POST_IMAGE_INVALID_MESSAGE;
  }

  if (parsed.origin !== base.origin) {
    return POST_IMAGE_INVALID_MESSAGE;
  }

  if (parsed.username || parsed.password || parsed.search || parsed.hash) {
    return POST_IMAGE_INVALID_MESSAGE;
  }
  if (!parsed.pathname.startsWith(expectedPrefix)) {
    return POST_IMAGE_INVALID_MESSAGE;
  }
  return null;
}

function checkOwnedMediaAgainstBases(
  url: string,
  bases: readonly string[],
  folder: string,
  userId: string,
): string | null {
  let lastError: string | null = POST_IMAGE_INVALID_MESSAGE;
  for (const rawBase of bases) {
    if (!rawBase) continue;
    const base = new URL(rawBase);
    const basePath = base.pathname.replace(/\/$/, "");
    const expectedPrefix = `${basePath}/${folder}/${userId}/`;
    const error = checkOwnedMediaUrl(url, base, expectedPrefix);
    if (error === null) return null;
    if (error === POST_IMAGE_TOO_LONG_MESSAGE) return error;
    lastError = error;
  }
  return lastError;
}

export function validatePostImageUrls(
  images: readonly string[] | undefined,
  options: ValidatePostImageUrlsOptions,
): PostImageValidation {
  if (!images || images.length === 0) return { ok: true, images: [] };
  if (images.length > MAX_POST_IMAGES) {
    return { ok: false, message: POST_IMAGE_TOO_MANY_MESSAGE };
  }
  if (new Set(images).size !== images.length) {
    return { ok: false, message: POST_IMAGE_DUPLICATE_MESSAGE };
  }

  const bases = [options.publicBaseUrl, options.fallbackBaseUrl].filter(
    (b): b is string => Boolean(b && b.trim().length > 0),
  );

  for (const url of images) {
    const error = checkOwnedMediaAgainstBases(
      url,
      bases,
      "posts",
      options.userId,
    );
    if (error) return { ok: false, message: error };
  }

  return { ok: true, images: [...images] };
}

export type ProfileMediaFolder = "avatars" | "covers" | "places";

export interface ValidateProfileImageUrlOptions {
  userId: string;

  folder: ProfileMediaFolder;

  publicBaseUrl: string;

  fallbackBaseUrl?: string;
}

export type ProfileImageValidation =
  { ok: true } | { ok: false; message: string };

export function validateProfileImageUrl(
  url: string | null | undefined,
  options: ValidateProfileImageUrlOptions,
): ProfileImageValidation {
  if (url == null || url === "") return { ok: true };

  const bases = [options.publicBaseUrl, options.fallbackBaseUrl].filter(
    (b): b is string => Boolean(b && b.trim().length > 0),
  );
  const error = checkOwnedMediaAgainstBases(
    url,
    bases,
    options.folder,
    options.userId,
  );
  return error ? { ok: false, message: error } : { ok: true };
}
