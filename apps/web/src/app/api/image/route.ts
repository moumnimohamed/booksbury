import { NextResponse } from 'next/server';
import { ChainError } from '../../../../../mobile/src/utils/imageProviderChain';
import { generateCardImage, providerInfo, type ProviderInput } from '@/lib/imageServer';
import { isSignedInImageRequest } from '@/lib/imageAuth';

export const runtime = 'nodejs';
export const maxDuration = 300;

export function GET() {
  return NextResponse.json(providerInfo());
}

export async function POST(request: Request) {
  if (request.headers.get('origin') && request.headers.get('origin') !== new URL(request.url).origin)
    return NextResponse.json({ error: 'Invalid origin.' }, { status: 403 });
  if (!(await isSignedInImageRequest(request))) return NextResponse.json({ error: 'Sign in to generate images.' }, { status: 401 });
  let body: { text?: unknown; ordered?: unknown; isSafe?: unknown };
  try { body = await request.json(); } catch { return NextResponse.json({ error: 'Invalid request.' }, { status: 400 }); }
  if (typeof body.text !== 'string' || !body.text.trim() || body.text.length > 2000 || !Array.isArray(body.ordered)
    || body.ordered.length !== 1 || body.ordered.some((item: unknown) => typeof item !== 'object' || item === null
      || typeof (item as ProviderInput).id !== 'string' || ((item as ProviderInput).key !== undefined && typeof (item as ProviderInput).key !== 'string')))
    return NextResponse.json({ error: 'Invalid image request.' }, { status: 400 });
  try {
    return NextResponse.json(await generateCardImage(body.text, body.ordered as ProviderInput[], body.isSafe === true));
  } catch (error) {
    const key = (body.ordered[0] as ProviderInput).key;
    const redact = (message: string) => key ? message.replaceAll(key, '[redacted]') : message;
    return NextResponse.json({ error: redact(error instanceof Error ? error.message : 'Image generation failed.'),
      failures: error instanceof ChainError ? error.failures.map((item) => ({ ...item,
        message: redact(item.message), aiAnswer: item.aiAnswer ? redact(item.aiAnswer) : null })) : [] }, { status: 502 });
  }
}
