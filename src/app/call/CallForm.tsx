'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { HoneypotField, useBotCheck, useFormTracking, useHydrated } from '@/components/LeadFormParts';
import styles from './call.module.css';

const BUSINESSES = [
  'Manufacturing',
  'Trading / distribution',
  'Steel / metal',
  'Furniture',
  'Food / spices / dairy',
  'Construction / contracting',
  'Loans / finance (DSA)',
  'Other',
];

const PROBLEMS = [
  'Enquiries get lost',
  'Follow-ups missed',
  'Quotes go late',
  'Payments stuck',
  'Team not tracked',
  'Something else',
];

const SORRY =
  "Sorry, we couldn't save this just now. Please try again in a minute, or email us at info@mizraconsulting.com.";

type Country = 'IN' | 'AE' | 'OTHER';

const COUNTRIES: { value: Country; label: string; placeholder: string }[] = [
  { value: 'IN', label: 'India +91', placeholder: '10-digit mobile' },
  { value: 'AE', label: 'UAE +971', placeholder: '5X XXX XXXX' },
  { value: 'OTHER', label: 'Other', placeholder: 'With country code' },
];

// Returns the number in a clean form for the chosen country, or '' if it isn't valid.
function cleanMobile(value: string, country: Country) {
  const digits = value.replace(/[^\d+]/g, '');
  if (country === 'IN') {
    const m = digits.replace(/^(\+?91|0)/, '');
    return /^[6-9]\d{9}$/.test(m) ? m : '';
  }
  if (country === 'AE') {
    const m = digits.replace(/^(\+971|00971|971|0)/, '');
    return /^5\d{8}$/.test(m) ? m : '';
  }
  const m = digits.replace(/^(\+|00)/, '');
  return /^\d{7,15}$/.test(m) ? m : '';
}

function guessCountry(): Country {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (zone === 'Asia/Dubai') return 'AE';
    if (zone === 'Asia/Kolkata' || zone === 'Asia/Calcutta') return 'IN';
    return 'OTHER';
  } catch {
    return 'IN';
  }
}

export default function CallForm() {
  const [name, setName] = useState('');
  const [mobile, setMobile] = useState('');
  const [country, setCountry] = useState<Country>('IN');
  const [business, setBusiness] = useState('');
  const [problems, setProblems] = useState<string[]>([]);
  const [paid, setPaid] = useState(false);
  const [error, setError] = useState('');
  const [sending, setSending] = useState(false);
  const [doneName, setDoneName] = useState('');
  const startedAt = useRef(Date.now());
  const hydrated = useHydrated();
  const botCheck = useBotCheck();
  const tracking = useFormTracking('call');

  useEffect(() => {
    setCountry(guessCountry());
  }, []);

  function toggle(problem: string) {
    tracking.onStart();
    setProblems((current) =>
      current.includes(problem) ? current.filter((p) => p !== problem) : [...current, problem],
    );
  }

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const m = cleanMobile(mobile, country);
    if (name.trim().length < 2) return setError('Please add your name.');
    if (!m) {
      return setError(
        country === 'IN'
          ? 'Please enter a valid 10-digit mobile number.'
          : country === 'AE'
            ? 'Please enter a valid UAE mobile number, like 50 123 4567.'
            : 'Please enter your number with the country code.',
      );
    }
    if (!business) return setError('Please choose your business.');
    if (problems.length === 0) return setError('Please tap at least one problem.');
    if (!paid) return setError('Please tick the box to confirm you understand this is a paid service.');
    setError('');
    setSending(true);

    const honeypot = (e.currentTarget.elements.namedItem('company_website') as HTMLInputElement | null)?.value ?? '';
    const utm = [...new URLSearchParams(window.location.search).entries()]
      .filter(([key]) => key.startsWith('utm_'))
      .map(([key, value]) => `${key}=${value}`);

    try {
      const res = await fetch('/api/call', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          mobile: m,
          country,
          business,
          problems,
          paid,
          company_website: honeypot,
          startedAt: startedAt.current,
          botCheckToken: botCheck.token,
          source: ['/call', ...utm].join(' '),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as { ok?: boolean; error?: string };
      if (res.ok && data.ok === true) {
        tracking.onSent();
        setDoneName(name.trim().split(' ')[0]);
        return;
      }
      botCheck.reset();
      if (data.error === 'rate_limited') {
        setError("You've sent this a few times already. Please wait a few minutes and try again.");
      } else if (data.error === 'bot_check') {
        setError("We couldn't complete our automatic spam check. Please try again.");
      } else {
        setError(SORRY);
      }
    } catch {
      setError(SORRY);
    } finally {
      setSending(false);
    }
  }

  if (doneName) {
    return (
      <div className={styles.form}>
        <div className={styles.done} role="status">
          <div className={styles.ok}>
            <svg width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="#1a0b3b" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M5 12l5 5L20 7" />
            </svg>
          </div>
          <h2>Thanks, {doneName}.</h2>
          <p>We have your details. Our team will call you within one working day.</p>
        </div>
      </div>
    );
  }

  return (
    <form className={styles.form} onSubmit={onSubmit} noValidate ref={tracking.ref}>
      <HoneypotField />

      <label className={`${styles.label} ${styles.full}`}>
        Your name
        <input
          id="call-name"
          value={name}
          autoComplete="name"
          onChange={(e) => {
            tracking.onStart();
            setName(e.target.value);
          }}
        />
      </label>

      <label className={`${styles.label} ${styles.full}`}>
        Mobile number
        <span className={styles.phoneRow}>
          <select
            id="call-country"
            aria-label="Country code"
            value={country}
            onChange={(e) => {
              tracking.onStart();
              setCountry(e.target.value as Country);
            }}
          >
            {COUNTRIES.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
          <input
            id="call-mobile"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder={COUNTRIES.find((c) => c.value === country)?.placeholder}
            value={mobile}
            onChange={(e) => {
              tracking.onStart();
              setMobile(e.target.value);
            }}
          />
        </span>
      </label>

      <label className={`${styles.label} ${styles.full}`}>
        Your business
        <select
          id="call-business"
          value={business}
          onChange={(e) => {
            tracking.onStart();
            setBusiness(e.target.value);
          }}
        >
          <option value="">Choose one</option>
          {BUSINESSES.map((b) => (
            <option key={b}>{b}</option>
          ))}
        </select>
      </label>

      <fieldset className={styles.full}>
        <legend className={styles.legend}>
          What&apos;s the problem? <small>Tap all that fit</small>
        </legend>
        <div className={styles.chips}>
          {PROBLEMS.map((p, i) => (
            <label key={p}>
              <input type="checkbox" id={`call-problem-${i}`} checked={problems.includes(p)} onChange={() => toggle(p)} />
              <span>{p}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className={`${styles.tick} ${styles.full}`}>
        <input
          id="call-paid"
          type="checkbox"
          checked={paid}
          onChange={(e) => {
            tracking.onStart();
            setPaid(e.target.checked);
          }}
        />
        <span>I understand this is a paid service for my business. The first call is free.</span>
      </label>

      {botCheck.widget && <div className={styles.full}>{botCheck.widget}</div>}

      {error && (
        <p className={`${styles.err} ${styles.full}`} role="alert">
          {error}
        </p>
      )}

      <button className={`${styles.btn} ${styles.full}`} type="submit" disabled={!hydrated || sending}>
        {sending ? 'Sending...' : 'Request my call'}
      </button>
    </form>
  );
}
