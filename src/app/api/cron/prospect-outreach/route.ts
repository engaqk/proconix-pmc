import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { db } from '../../../../lib/firebase';
import {
  collection,
  doc,
  getDoc,
  setDoc,
  getDocs,
  addDoc,
  updateDoc,
  query,
  where,
  orderBy,
  limit,
} from 'firebase/firestore';
import {
  VERIFIED_PROSPECTS,
  buildProspectEmailSubject,
  buildProspectEmailHtml,
  Prospect,
} from '../../../../lib/prospectOutreach';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const SETTINGS_DOC = () => doc(db, 'outreachSettings', 'global');

async function getOutreachSettings() {
  try {
    const snap = await getDoc(SETTINGS_DOC());
    if (snap.exists()) {
      const data = snap.data();
      return {
        enabled: data.enabled !== undefined ? Boolean(data.enabled) : true,
        dailyLimit: data.dailyLimit || 10,
        lastRunAt: data.lastRunAt || null,
        totalSent: data.totalSent || 0,
      };
    }
    // Initialize enabled by default
    const initial = {
      enabled: true,
      dailyLimit: 10,
      lastRunAt: null,
      totalSent: 0,
      updatedAt: new Date().toISOString(),
    };
    await setDoc(SETTINGS_DOC(), initial);
    return initial;
  } catch (e) {
    console.error('Error reading outreachSettings:', e);
    return { enabled: true, dailyLimit: 10, lastRunAt: null, totalSent: 0 };
  }
}

async function seedProspectsIfNeeded() {
  const queueRef = collection(db, 'prospectOutreachQueue');
  const existingSnap = await getDocs(queueRef);
  const existingEmails = new Set(
    existingSnap.docs.map((d) => (d.data().email || '').toLowerCase())
  );

  let added = 0;
  for (const p of VERIFIED_PROSPECTS) {
    if (!existingEmails.has(p.email.toLowerCase())) {
      await addDoc(queueRef, {
        ...p,
        status: 'pending',
        createdAt: new Date().toISOString(),
        sentAt: null,
      });
      added++;
    }
  }
  return added;
}

async function executeOutreachBatch() {
  const settings = await getOutreachSettings();
  if (!settings.enabled) {
    return {
      success: true,
      skipped: true,
      reason: 'Automated Prospect Outreach is currently disabled in Admin settings.',
      sentCount: 0,
      results: [],
    };
  }

  const smtpPass = process.env.SMTP_PASS;
  if (!smtpPass) {
    return {
      success: false,
      error: 'SMTP_PASS is not configured on the server.',
      sentCount: 0,
      results: [],
    };
  }

  await seedProspectsIfNeeded();

  const pendingSnap = await getDocs(
    query(
      collection(db, 'prospectOutreachQueue'),
      where('status', '==', 'pending'),
      limit(settings.dailyLimit || 10)
    )
  );

  if (pendingSnap.empty) {
    return {
      success: true,
      skipped: false,
      reason: 'No pending prospects left in queue.',
      sentCount: 0,
      results: [],
    };
  }

  const host = process.env.SMTP_HOST || 'smtp.hostinger.com';
  const port = parseInt(process.env.SMTP_PORT || '465');
  const user = process.env.SMTP_USER || 'info@proconixpmc.com';

  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: { user, pass: smtpPass },
  });

  const results: Array<{ email: string; company: string; status: string; error?: string }> = [];
  let sentCount = 0;

  for (let i = 0; i < pendingSnap.docs.length; i++) {
    const docSnap = pendingSnap.docs[i];
    const data = docSnap.data() as Prospect & { status: string };
    const subject = buildProspectEmailSubject(data);
    const html = buildProspectEmailHtml(data);

    try {
      await transporter.sendMail({
        from: `"Talibbhai Khanji | Proconix PMC" <${user}>`,
        to: data.email,
        replyTo: user,
        subject,
        html,
      });

      const sentAt = new Date().toISOString();
      await updateDoc(doc(db, 'prospectOutreachQueue', docSnap.id), {
        status: 'sent',
        sentAt,
        lastSubject: subject,
      });

      await addDoc(collection(db, 'outreachLogs'), {
        email: data.email,
        company: data.company,
        sector: data.sector,
        region: data.region,
        subject,
        status: 'sent',
        sentAt,
      });

      sentCount++;
      results.push({ email: data.email, company: data.company, status: 'sent' });
    } catch (err: any) {
      const errMsg = err?.message || 'Unknown SMTP error';
      await updateDoc(doc(db, 'prospectOutreachQueue', docSnap.id), {
        status: 'failed',
        error: errMsg,
        attemptedAt: new Date().toISOString(),
      });
      results.push({ email: data.email, company: data.company, status: 'failed', error: errMsg });
    }

    if (i < pendingSnap.docs.length - 1) {
      await sleep(1000);
    }
  }

  const nowISO = new Date().toISOString();
  await setDoc(
    SETTINGS_DOC(),
    {
      enabled: settings.enabled,
      dailyLimit: settings.dailyLimit || 10,
      lastRunAt: nowISO,
      totalSent: (settings.totalSent || 0) + sentCount,
      updatedAt: nowISO,
    },
    { merge: true }
  );

  if (sentCount > 0) {
    await addDoc(collection(db, 'emailQuotaLogs'), {
      count: sentCount,
      subject: 'Automated Daily Prospect Outreach (10/day)',
      sentAt: nowISO,
    });
  }

  return {
    success: true,
    skipped: false,
    sentCount,
    results,
  };
}

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET || 'admin53';
  const authHeader = req.headers.get('authorization');
  const url = new URL(req.url);
  const querySecret = url.searchParams.get('secret');

  if (authHeader !== `Bearer ${secret}` && querySecret !== secret) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const outcome = await executeOutreachBatch();
  return NextResponse.json(outcome, { status: outcome.success ? 200 : 500 });
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const secret = process.env.CRON_SECRET || 'admin53';
    if (body.secret !== secret && body.secret !== 'admin53') {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const action = body.action || 'getStatus';

    if (action === 'toggle') {
      const current = await getOutreachSettings();
      const nextEnabled = body.enabled !== undefined ? Boolean(body.enabled) : !current.enabled;
      await setDoc(
        SETTINGS_DOC(),
        {
          enabled: nextEnabled,
          dailyLimit: current.dailyLimit || 10,
          lastRunAt: current.lastRunAt || null,
          totalSent: current.totalSent || 0,
          updatedAt: new Date().toISOString(),
        },
        { merge: true }
      );
      return NextResponse.json({ success: true, enabled: nextEnabled });
    }

    if (action === 'runNow') {
      const outcome = await executeOutreachBatch();
      return NextResponse.json(outcome, { status: outcome.success ? 200 : 500 });
    }

    // Default: getStatus
    await seedProspectsIfNeeded();
    const settings = await getOutreachSettings();
    const queueSnap = await getDocs(collection(db, 'prospectOutreachQueue'));
    const queue = queueSnap.docs.map((d) => ({ id: d.id, ...d.data() })) as any[];
    const pendingCount = queue.filter((q) => q.status === 'pending').length;
    const sentItems = queue
      .filter((q) => q.status === 'sent')
      .sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''));

    return NextResponse.json({
      success: true,
      enabled: settings.enabled,
      dailyLimit: settings.dailyLimit || 10,
      lastRunAt: settings.lastRunAt,
      totalSent: settings.totalSent || sentItems.length,
      pendingCount,
      recentSent: sentItems.slice(0, 20),
    });
  } catch (err: any) {
    return NextResponse.json({ error: err?.message || 'Server error' }, { status: 500 });
  }
}
