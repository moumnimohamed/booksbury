import 'server-only';

/** Verify the short-lived Appwrite JWT without putting an admin key on this server. */
export async function isSignedInImageRequest(request: Request): Promise<boolean> {
  const jwt = request.headers.get('x-booksbury-jwt');
  const endpoint = process.env.NEXT_PUBLIC_APPWRITE_ENDPOINT?.trim().replace(/\/+$/, '');
  const project = process.env.NEXT_PUBLIC_APPWRITE_PROJECT_ID?.trim();
  if (!jwt || jwt.length > 4000 || !endpoint || !project) return false;
  try {
    const response = await fetch(`${endpoint}/account`, { cache: 'no-store', headers: {
      'X-Appwrite-Project': project, 'X-Appwrite-JWT': jwt,
    } });
    return response.ok;
  } catch { return false; }
}
