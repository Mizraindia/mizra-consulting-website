import type { Metadata } from 'next';
import CallForm from './CallForm';
import styles from './call.module.css';

// Lead page for the video funnel (Reels, YouTube Shorts, LinkedIn).
// Not in the menu or sitemap, and kept out of search results.
export const metadata: Metadata = {
  title: 'Get a call back',
  description: "Tell us the problem. We'll call you within one working day.",
  robots: { index: false, follow: false },
  alternates: { canonical: '/call' },
};

const HIDE_SITE_CHROME =
  'body:has(.call-standalone) header.sticky, body:has(.call-standalone) footer, body:has(.call-standalone) button[aria-label="Contact us"] { display: none !important; }';

export default function CallPage() {
  return (
    <div className={`${styles.page} call-standalone`}>
      {/* This page stands alone: hide the site header, footer and floating contact button. */}
      <style>{HIDE_SITE_CHROME}</style>
      <div className={styles.main}>
        <div className={styles.logo}>
          <span className={styles.sun}>
            <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
              <circle cx="12" cy="14" r="6" fill="#ffb648" />
              <path d="M2 20h20" stroke="#2d1268" strokeWidth="2.5" strokeLinecap="round" />
              <path d="M14 6l4 4-4 4" stroke="#2d1268" strokeWidth="2.2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </span>
          Mizra
        </div>
        <h1 className={styles.h1}>
          Tell us the problem. <span>We&apos;ll call you.</span>
        </h1>
        <p className={styles.sub}>Takes 30 seconds. Our team will call you within one working day.</p>
        <CallForm />
        <p className={styles.foot}>
          Mizra Consulting Pvt Ltd · <a href="/privacy">Privacy</a>
        </p>
      </div>
    </div>
  );
}
