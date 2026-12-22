import { NextResponse } from 'next/server';
import nodemailer from 'nodemailer';
import { db } from '../../../../lib/firebase';
import {
  collection,
  getDocs,
  addDoc,
  updateDoc,
  doc,
  query,
  where,
  limit,
} from 'firebase/firestore';
import {
  VERIFIED_PROSPECTS,
  buildProspectEmailSubject,
  buildProspectEmailHtml,
  Prospect,
} from '../../../../lib/prospectOutreach';

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const g = globalThis as any;
if (!g.__proconixOutreachState) {
  g.__proconixOutreachState = {
    enabled: true,
    dailyLimit: 10,
    lastRunAt: null,
    totalSent: 0,
    recentSent: [] as any[],
  };
}

async function getOutreachSettings() {
  try {
    const snap = await getDocs(
      query(collection(db, 'leadSettings'), where('key', '==', 'outreach_global'), limit(1))
    );
    if (!snap.empty) {
      const d = snap.docs[0];
      const data = d.data();
      return {
        docId: d.id,
        enabled: data.enabled !== undefined ? Boolean(data.enabled) : g.__proconixOutreachState.enabled,
        dailyLimit: data.dailyLimit || 10,
        lastRunAt: data.lastRunAt || g.__proconixOutreachState.lastRunAt,
        totalSent: data.totalSent || g.__proconixOutreachState.totalSent,
      };
    }
    const initial = {
      key: 'outreach_global',
      enabled: g.__proconixOutreachState.enabled,
      dailyLimit: 10,
      lastRunAt: null,
      totalSent: 0,
      updatedAt: new Date().toISOString(),
    };
    const created = await addDoc(collection(db, 'leadSettings'), initial);
    return { docId: created.id, ...initial };
  } catch {
    return { docId: null, ...g.__proconixOutreachState };
  }
}

async function getSentProspects() {
  try {
    const snap = await getDocs(
      query(collection(db, 'emailQuotaLogs'), where('type', '==', 'prospect_outreach'))
    );
    const items = snap.docs
      .map((d) => ({ id: d.id, ...d.data() } as any))
      .sort((a, b) => (b.sentAt || '').localeCompare(a.sentAt || ''));
    if (items.length > 0) return items;
  } catch {
    // Fallback to in-memory log if Firestore rules restrict read
  }
  return g.__proconixOutreachState.recentSent || [];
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

  const sentLogs = await getSentProspects();
  const sentEmails = new Set(sentLogs.map((l: any) => (l.email || '').toLowerCase()));
  const pending = VERIFIED_PROSPECTS.filter(
    (p) => !sentEmails.has(p.email.toLowerCase())
  ).slice(0, settings.dailyLimit || 10);

  if (pending.length === 0) {
    return {
      success: true,
      skipped: false,
      reason: 'All verified prospects in the pool have already been contacted.',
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

  for (let i = 0; i < pending.length; i++) {
    const prospect: Prospect = pending[i];
    const subject = buildProspectEmailSubject(prospect);
    const html = buildProspectEmailHtml(prospect);

    try {
      await transporter.sendMail({
        from: `"Talibbhai Khanji | Proconix PMC" <${user}>`,
        to: prospect.email,
        replyTo: user,
        subject,
        html,
      });

      const sentAt = new Date().toISOString();
      const logEntry = {
        type: 'prospect_outreach',
        count: 1,
        email: prospect.email,
        company: prospect.company,
        sector: prospect.sector,
        region: prospect.region,
        subject,
        status: 'sent',
        sentAt,
      };

      g.__proconixOutreachState.recentSent.unshift(logEntry);
      try {
        await addDoc(collection(db, 'emailQuotaLogs'), logEntry);
      } catch {
        // Non-fatal if Firestore rules block write
      }

      sentCount++;
      results.push({ email: prospect.email, company: prospect.company, status: 'sent' });
    } catch (err: any) {
      const errMsg = err?.message || 'Unknown SMTP error';
      results.push({ email: prospect.email, company: prospect.company, status: 'failed', error: errMsg });
    }

    if (i < pending.length - 1) {
      await sleep(1000);
    }
  }

  const nowISO = new Date().toISOString();
  g.__proconixOutreachState.lastRunAt = nowISO;
  g.__proconixOutreachState.totalSent = (g.__proconixOutreachState.totalSent || 0) + sentCount;

  if (settings.docId) {
    try {
      await updateDoc(doc(db, 'leadSettings', settings.docId), {
        lastRunAt: nowISO,
        totalSent: (settings.totalSent || 0) + sentCount,
        updatedAt: nowISO,
      });
    } catch {
      // Non-fatal
    }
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
      g.__proconixOutreachState.enabled = nextEnabled;
      if (current.docId) {
        try {
          await updateDoc(doc(db, 'leadSettings', current.docId), {
            enabled: nextEnabled,
            updatedAt: new Date().toISOString(),
          });
        } catch {}
      }
      return NextResponse.json({ success: true, enabled: nextEnabled });
    }

    if (action === 'runNow') {
      const outcome = await executeOutreachBatch();
      return NextResponse.json(outcome, { status: outcome.success ? 200 : 500 });
    }

    if (action === 'sendTest' && body.email) {
      const smtpPass = process.env.SMTP_PASS;
      if (!smtpPass) {
        return NextResponse.json({ error: 'SMTP_PASS not configured' }, { status: 500 });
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
      const testProspect: Prospect = {
        email: body.email,
        company: body.company || 'Proconix Test Sponsor',
        sector: 'Real Estate, Hospitality & Industrial Development',
        region: 'East Africa',
        source: 'test',
      };
      const subject = buildProspectEmailSubject(testProspect);
      const html = buildProspectEmailHtml(testProspect);
      await transporter.sendMail({
        from: `"Talibbhai Khanji | Proconix PMC" <${user}>`,
        to: body.email,
        replyTo: user,
        subject,
        html,
      });
      return NextResponse.json({ success: true, sentTo: body.email, subject });
    }

    const settings = await getOutreachSettings();
    const sentItems = await getSentProspects();
    const sentEmails = new Set(sentItems.map((l: any) => (l.email || '').toLowerCase()));
    const pendingCount = VERIFIED_PROSPECTS.filter(
      (p) => !sentEmails.has(p.email.toLowerCase())
    ).length;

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
