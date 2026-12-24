import { NextResponse } from 'next/server';
import { verifyProviderKey } from '@/lib/imageServer';
import { isSignedInImageRequest } from '@/lib/imageAuth';

export const runtime = 'nodejs';

export async function POST(request: Request) {
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  if (!(await isSignedInImageRequest(request))) return NextResponse.json({ error: 'Sign in to connect an AI.' }, { status: 401 });
  let body: { id?: unknown; key?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  if (typeof body.id !== 'string' || typeof body.key !== 'string') return NextResponse.json({ error: 'Invalid key.' }, { status: 400 });
  try { return NextResponse.json({ status: await verifyProviderKey(body.id, body.key.trim()) }); }
  catch { return NextResponse.json({ status: 'unreachable' }); }
}
