import { NextResponse } from 'next/server';

export async function POST(request) {
  try {
    const { token } = await request.json();

    if (!token) {
      return NextResponse.json(
        { success: false, error: 'Token Cloudflare Turnstile tidak ditemukan.' },
        { status: 400 }
      );
    }

    const secretKey = process.env.TURNSTILE_SECRET_KEY || '0x4AAAAAAGOhqggJEiS_dzu5-rFrtkRpxMQ';
    if (!secretKey) {
      console.error('TURNSTILE_SECRET_KEY is not defined in environment variables.');
      return NextResponse.json(
        { success: false, error: 'Konfigurasi secret key Turnstile di server belum diatur.' },
        { status: 500 }
      );
    }

    const formData = new URLSearchParams();
    formData.append('secret', secretKey);
    formData.append('response', token);

    // Dapatkan IP klien bila ada
    const clientIp = request.headers.get('x-forwarded-for') || request.headers.get('cf-connecting-ip');
    if (clientIp) {
      formData.append('remoteip', clientIp.split(',')[0].trim());
    }

    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: formData.toString(),
    });

    const verifyData = await verifyRes.json();

    if (!verifyData.success) {
      return NextResponse.json(
        {
          success: false,
          error: 'Verifikasi keamanan gagal. Silakan coba lagi.',
          errorCodes: verifyData['error-codes'] || [],
        },
        { status: 400 }
      );
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error('Error verifying Turnstile token:', error);
    return NextResponse.json(
      { success: false, error: 'Terjadi kesalahan saat memverifikasi keamanan Turnstile.' },
      { status: 500 }
    );
  }
}
