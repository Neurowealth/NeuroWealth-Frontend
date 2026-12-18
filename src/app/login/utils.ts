export const isValidRedirect = (url: string): boolean => {
  return url.startsWith("/") && !url.startsWith("//") && !url.startsWith("/\\");
};

export const resolvePostLoginRedirect = (
  rawFrom: string | null | undefined,
  fallback = "/dashboard",
): string => {
  if (!rawFrom || !isValidRedirect(rawFrom)) {
    return fallback;
  }
  return rawFrom;
};
