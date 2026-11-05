export function avatarSrc(url: string, size: number): string {
  if (!url) return url;

  const separator = url.includes("?") ? "&" : "?";
  return `${url}${separator}tr=w-${size},h-${size},fo-face`;
}
