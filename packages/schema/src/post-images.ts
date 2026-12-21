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

function checkOwnedMediaAgainstBase(
  url: string,
  rawBase: string,
  folder: string,
  userId: string,
): string | null {
  if (!rawBase) return POST_IMAGE_INVALID_MESSAGE;
  let base: URL;
  try {
    base = new URL(rawBase);
  } catch {
    return POST_IMAGE_INVALID_MESSAGE;
  }
  const basePath = base.pathname.replace(/\/$/, "");
  const expectedPrefix = `${basePath}/${folder}/${userId}/`;
  return checkOwnedMediaUrl(url, base, expectedPrefix);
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

  for (const url of images) {
    const error = checkOwnedMediaAgainstBase(
      url,
      options.publicBaseUrl,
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
}

export type ProfileImageValidation =
  { ok: true } | { ok: false; message: string };

export function validateProfileImageUrl(
  url: string | null | undefined,
  options: ValidateProfileImageUrlOptions,
): ProfileImageValidation {
  if (url == null || url === "") return { ok: true };

  const error = checkOwnedMediaAgainstBase(
    url,
    options.publicBaseUrl,
    options.folder,
    options.userId,
  );
  return error ? { ok: false, message: error } : { ok: true };
}
