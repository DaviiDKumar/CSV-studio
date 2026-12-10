import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import admin from 'firebase-admin';

/**
 * Loads key=value pairs from .env.local or .env without extra dependencies.
 */
function loadEnvFiles() {
  const candidates = ['.env.local', '.env'];
  for (const filename of candidates) {
    const fullPath = path.resolve(process.cwd(), filename);
    if (!fs.existsSync(fullPath)) continue;
    const raw = fs.readFileSync(fullPath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIndex = trimmed.indexOf('=');
      if (eqIndex === -1) continue;
      const key = trimmed.slice(0, eqIndex).trim();
      let value = trimmed.slice(eqIndex + 1).trim();
      if (
        (value.startsWith('"') && value.endsWith('"')) ||
        (value.startsWith("'") && value.endsWith("'"))
      ) {
        value = value.slice(1, -1);
      }
      if (!process.env[key]) {
        process.env[key] = value;
      }
    }
  }
}

function resolveCredential() {
  const serviceAccountPath =
    process.env.QUERY_FIREBASE_SERVICE_ACCOUNT_PATH?.trim() ||
    process.env.FIREBASE_SERVICE_ACCOUNT_PATH?.trim();
  if (serviceAccountPath) {
    const resolved = path.resolve(process.cwd(), serviceAccountPath);
    if (!fs.existsSync(resolved)) {
      throw new Error(`Service account JSON file not found at: ${resolved}`);
    }
    const json = JSON.parse(fs.readFileSync(resolved, 'utf8'));
    return admin.credential.cert(json);
  }

  const projectId = process.env.QUERY_FIREBASE_PROJECT_ID?.trim();
  const clientEmail = process.env.QUERY_FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = process.env.QUERY_FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');

  if (projectId && clientEmail && privateKey) {
    return admin.credential.cert({
      projectId,
      clientEmail,
      privateKey,
    });
  }

  throw new Error(
    'Missing Query System Firebase Admin credentials. Set QUERY_FIREBASE_SERVICE_ACCOUNT_PATH or QUERY_FIREBASE_PROJECT_ID + QUERY_FIREBASE_CLIENT_EMAIL + QUERY_FIREBASE_PRIVATE_KEY in .env.local.'
  );
}

async function main() {
  loadEnvFiles();

  const adminEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase();
  const adminPassword = process.env.ADMIN_PASSWORD;
  const adminDisplayName =
    process.env.ADMIN_DISPLAY_NAME?.trim() || 'System Administrator';

  if (!adminEmail || !adminEmail.includes('@')) {
    throw new Error('ADMIN_EMAIL must be set to a valid email address in .env.local.');
  }
  if (!adminPassword || adminPassword.length < 8) {
    throw new Error('ADMIN_PASSWORD must be set (minimum 8 characters) in .env.local.');
  }

  const credential = resolveCredential();
  if (!admin.apps.length) {
    admin.initializeApp({ credential });
  }

  const auth = admin.auth();
  const db = admin.firestore();

  // Scan every page of Firebase Auth users to strictly enforce single-admin invariant.
  let nextPageToken = undefined;
  const existingAdmins = [];
  do {
    const page = await auth.listUsers(1000, nextPageToken);
    for (const u of page.users) {
      if (u.customClaims?.admin === true || u.customClaims?.role === 'admin') {
        existingAdmins.push(u);
      }
    }
    nextPageToken = page.pageToken;
  } while (nextPageToken);

  const conflictingAdmin = existingAdmins.find(
    (u) => (u.email || '').toLowerCase() !== adminEmail
  );

  if (conflictingAdmin) {
    throw new Error(
      `An administrator account already exists (${conflictingAdmin.email}). This system permits only one designated administrator account.`
    );
  }

  let userRecord;
  try {
    userRecord = await auth.getUserByEmail(adminEmail);
    userRecord = await auth.updateUser(userRecord.uid, {
      displayName: adminDisplayName,
      password: adminPassword,
      emailVerified: true,
    });
    console.log(`Updated existing Auth user: ${userRecord.uid} (${adminEmail})`);
  } catch (err) {
    if (err.code === 'auth/user-not-found') {
      userRecord = await auth.createUser({
        email: adminEmail,
        password: adminPassword,
        displayName: adminDisplayName,
        emailVerified: true,
      });
      console.log(`Created new Auth user: ${userRecord.uid} (${adminEmail})`);
    } else {
      throw err;
    }
  }

  // Assign authoritative server-side custom claims.
  await auth.setCustomUserClaims(userRecord.uid, {
    admin: true,
    role: 'admin',
  });

  // Sync Firestore user profile document.
  const userRef = db.collection('users').doc(userRecord.uid);
  const existingDoc = await userRef.get();
  const now = admin.firestore.FieldValue.serverTimestamp();

  await userRef.set(
    {
      uid: userRecord.uid,
      displayName: adminDisplayName,
      email: adminEmail,
      role: 'admin',
      updatedAt: now,
      ...(existingDoc.exists ? {} : { createdAt: now }),
    },
    { merge: true }
  );

  console.log('');
  console.log('Administrator initialization complete:');
  console.log(`  UID:   ${userRecord.uid}`);
  console.log(`  Email: ${adminEmail}`);
  console.log('  Claims: { admin: true, role: "admin" }');
  console.log('  Firestore: users/' + userRecord.uid + ' synced.');
  console.log('');
  console.log(
    'Note: If this user was already signed in on the browser, sign out and sign back in so the ID token refreshes with the new custom claims.'
  );
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('\nFailed to initialize administrator account:');
    console.error(err.message || err);
    process.exit(1);
  });
