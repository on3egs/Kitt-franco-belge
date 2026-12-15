// Fixed first-party relay, limited to the two public community pages.
const COMMUNITY_ORIGIN = "https://kitt.kitt-franco-belge.be";
const approvedPath = {
  videos: "/api/videos/approved",
  "pontiac-owners": "/api/pontiac-owners/approved",
} as const;

export async function loadCommunityApproved<T>(
  section: keyof typeof approvedPath,
  signal?: AbortSignal,
): Promise<{ base: string; approved: T[] }> {
  const requestDeadline = AbortSignal.timeout(10000);
  const response = await fetch(COMMUNITY_ORIGIN + approvedPath[section], {
    method: "GET",
    signal: signal ? AbortSignal.any([signal, requestDeadline]) : requestDeadline,
    cache: "no-store",
    redirect: "error",
    credentials: "omit",
  });
  if (!response.ok) throw new Error("Service communauté indisponible (" + response.status + ").");
  const data = await response.json() as { approved?: unknown } | null;
  if (!Array.isArray(data?.approved)) throw new Error("Réponse du service communauté invalide.");
  return { base: COMMUNITY_ORIGIN, approved: data.approved as T[] };
}
