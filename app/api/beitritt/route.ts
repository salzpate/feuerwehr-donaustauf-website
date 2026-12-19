import { NextResponse } from 'next/server';

import { BeitrittApiResponse } from '@/types/beitritt';

const MAX_REQUEST_BYTES = 1_500_000;

export async function POST(request: Request): Promise<NextResponse<BeitrittApiResponse | { error: string }>> {
  const contentLengthHeader = request.headers.get('content-length');
  if (contentLengthHeader) {
    const contentLength = Number(contentLengthHeader);
    if (Number.isFinite(contentLength) && contentLength > MAX_REQUEST_BYTES) {
      return NextResponse.json(
        {
          success: false,
          message: 'Die übermittelten Daten sind zu groß. Bitte verkleinern Sie ggf. die Unterschriften.',
        },
        { status: 413 },
      );
    }
  }

  let rawBody: ArrayBuffer;
  try {
    rawBody = await request.arrayBuffer();
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: 'Die Anfrage konnte nicht gelesen werden.',
      },
      { status: 400 },
    );
  }

  if (rawBody.byteLength > MAX_REQUEST_BYTES) {
    return NextResponse.json(
      {
        success: false,
        message: 'Die übermittelten Daten sind zu groß.',
      },
      { status: 413 },
    );
  }

  let parsedBody: unknown;
  try {
    parsedBody = JSON.parse(new TextDecoder().decode(rawBody));
  } catch {
    return NextResponse.json(
      {
        success: false,
        message: 'Ungültiges Anfrageformat.',
      },
      { status: 400 },
    );
  }

  const endpoint = process.env.BEITRITT_PHP_ENDPOINT;
  if (!endpoint) {
    return NextResponse.json({ error: 'Der Dienst ist aktuell nicht verfügbar. Bitte versuchen Sie es später erneut.' }, { status: 503 });
  }

  let phpResponse: Response;
  try {
    phpResponse = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(parsedBody),
    });
  } catch {
    return NextResponse.json({ error: 'Der Mailserver ist aktuell nicht erreichbar. Bitte versuchen Sie es später erneut.' }, { status: 502 });
  }

  const responseBody: BeitrittApiResponse = await phpResponse.json();
  return NextResponse.json(responseBody, { status: phpResponse.status });
}
