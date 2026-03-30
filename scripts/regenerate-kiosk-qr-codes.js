/**
 * One-time: rebuild all stored QR images with the current CLIENT_PUBLIC_URL.
 *
 * 1. Set CLIENT_PUBLIC_URL (or FRONTEND_URL) in .env to your live frontend origin, e.g. https://app.example.com
 * 2. From infirmary-server: npm run regenerate-qr
 */

const path = require('path');

require('dotenv').config({ path: path.join(__dirname, '..', '.env') });

const { regenerateAllKioskQrCodes, getPublicClientBaseUrl } = require('../src/models/user.model');

async function main() {
  const base = getPublicClientBaseUrl();
  // eslint-disable-next-line no-console
  console.log('Using public base URL:', base);
  if (base.includes('localhost')) {
    // eslint-disable-next-line no-console
    console.warn(
      'Warning: still using localhost. Set CLIENT_PUBLIC_URL in .env before running this in production.'
    );
  }
  const result = await regenerateAllKioskQrCodes();
  // eslint-disable-next-line no-console
  console.log('Regenerated QR codes for', result.updated, 'users.');
}

main().catch((err) => {
  // eslint-disable-next-line no-console
  console.error(err);
  process.exit(1);
});
