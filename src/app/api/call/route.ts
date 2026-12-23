import { NextRequest, NextResponse } from 'next/server';
import { isRateLimited, passesBotCheck, saveLead } from '@/lib/leads';

// Call-back requests from /call (video funnel). Saved through the same Google Sheet
// script as website enquiries, so they land in the Enquiries tab and email the owner.
// The visitor gives a mobile number, not an email, so the lead is filed under the
// owner's address and every detail goes into "What they need".

const OWNER_EMAIL = 'info@mizraconsulting.com';
const MIN_FILL_TIME_MS = 2500;

const BUSINESSES = new Set([
  'Manufacturing',
  'Trading / distribution',
  'Steel / metal',
  'Furniture',
  'Food / spices / dairy',
  'Construction / contracting',
  'Loans / finance (DSA)',
  'Other',
]);

const PROBLEMS = new Set([
  'Enquiries get lost',
  'Follow-ups missed',
  'Quotes go late',
  'Payments stuck',
  'Team not tracked',
  'Something else',
]);

function text(value: unknown, max: number): string {
  return typeof value === 'string' ? value.trim().slice(0, max) : '';
}

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get('x-real-ip') ??
    request.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';

  if (ip !== 'unknown' && isRateLimited(ip)) {
    return NextResponse.json({ ok: false, error: 'rate_limited' }, { status: 429 });
  }

  let data: Record<string, unknown>;
  try {
    data = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ ok: false, error: 'invalid', fields: {} }, { status: 400 });
  }

  // Bots: fill the hidden field or submit instantly. Look like success, save nothing.
  const startedAt = Number(data.startedAt);
  if (text(data.company_website, 200) !== '' || !Number.isFinite(startedAt) || Date.now() - startedAt < MIN_FILL_TIME_MS) {
    return NextResponse.json({ ok: true });
  }

  const name = text(data.name, 80);
  const country = data.country === 'AE' || data.country === 'OTHER' ? data.country : 'IN';
  const mobile = text(data.mobile, 20).replace(/\D/g, '');
  const validMobile =
    country === 'IN' ? /^[6-9]\d{9}$/.test(mobile) : country === 'AE' ? /^5\d{8}$/.test(mobile) : /^\d{7,15}$/.test(mobile);
  const fullMobile = country === 'IN' ? `+91 ${mobile}` : country === 'AE' ? `+971 ${mobile}` : `+${mobile}`;
  const business = text(data.business, 60);
  const problems = Array.isArray(data.problems)
    ? data.problems.filter((p): p is string => typeof p === 'string' && PROBLEMS.has(p))
    : [];

  const fields: Record<string, string> = {};
  if (name.length < 2 || /(https?:\/\/|www\.)/i.test(name) || /[\r\n<>]/.test(name)) fields.name = 'Please enter your name.';
  if (!validMobile) fields.mobile = 'Please enter a valid mobile number.';
  if (!BUSINESSES.has(business)) fields.business = 'Please choose your business.';
  if (problems.length === 0) fields.problems = 'Please tap at least one problem.';
  if (data.paid !== true) fields.paid = 'Please confirm you understand this is a paid service.';
  if (Object.keys(fields).length > 0) {
    return NextResponse.json({ ok: false, error: 'invalid', fields }, { status: 400 });
  }

  if (!(await passesBotCheck(data.botCheckToken, ip))) {
    return NextResponse.json({ ok: false, error: 'bot_check' }, { status: 400 });
  }

  const message = [
    'CALL-BACK REQUEST (video funnel /call)',
    `Mobile: ${fullMobile}`,
    `Country: ${country === 'AE' ? 'UAE' : country === 'IN' ? 'India' : 'Other'}`,
    `Business: ${business}`,
    `Problems: ${problems.join(', ')}`,
    'Ticked: understands this is a paid service (first call free).',
    'Call within one working day.',
  ].join('\n');

  const result = await saveLead({
    kind: 'enquiry',
    name,
    email: OWNER_EMAIL,
    message,
    topics: [],
    source: text(data.source, 300) || '/call',
  });

  if (!result.saved) {
    console.error(`Call request NOT saved: ${result.problem}`);
    return NextResponse.json({ ok: false, error: 'unavailable' }, { status: 503 });
  }
  return NextResponse.json({ ok: true });
}
