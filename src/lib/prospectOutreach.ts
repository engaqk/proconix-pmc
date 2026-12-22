export interface Prospect {
  email: string;
  company: string;
  sector: string;
  region: string;
  source: string;
}

export const VERIFIED_PROSPECTS: Prospect[] = [
  {
    email: 'inquiries@infinitydevelopments.com',
    company: 'Infinity Developments',
    sector: 'Hospitality & Resort Development',
    region: 'Zanzibar / Tanzania',
    source: 'infinitydevelopments.com',
  },
  {
    email: 'info@manoraco.com',
    company: 'MANORA Hospitality & Resort Solutions',
    sector: 'Hospitality & Resort Engineering',
    region: 'Zanzibar / East Africa',
    source: 'manoraco.com',
  },
  {
    email: 'info@brrealestate.co.tz',
    company: 'BR Real Estate Developers Limited',
    sector: 'Real Estate Development',
    region: 'Tanzania',
    source: 'brrealestate.co.tz',
  },
  {
    email: 'invest@markshekafrica.com',
    company: 'Markshek Development',
    sector: 'Land & Estate Development',
    region: 'Zanzibar',
    source: 'markshekafrica.com',
  },
  {
    email: 'info@alp.africa',
    company: 'Africa Logistics Properties (ALP)',
    sector: 'Industrial & Logistics Parks',
    region: 'Kenya / East Africa',
    source: 'alp.africa',
  },
  {
    email: 'info@havelock-realestate.com',
    company: 'Havelock Real Estate',
    sector: 'Industrial & Logistics Real Estate',
    region: 'Kenya / East Africa',
    source: 'havelock-realestate.com',
  },
  {
    email: 'info@superiorhomes.co.ke',
    company: 'Superior Homes Kenya',
    sector: 'Master-Planned Real Estate',
    region: 'Kenya',
    source: 'superiorhomes.co.ke',
  },
  {
    email: 'info@divineresidences.co.ke',
    company: 'Vaal Real Estate / Divine Residences',
    sector: 'Luxury Residential Development',
    region: 'Kenya',
    source: 'divineresidences.co.ke',
  },
  {
    email: 'info@herihomes.co.ke',
    company: 'Heri Homes Properties Ltd',
    sector: 'Residential Development',
    region: 'Kenya',
    source: 'herihomes.co.ke',
  },
  {
    email: 'info@jointventuresafrica.com',
    company: 'Joint Ventures Africa',
    sector: 'Industrial, Logistics & Commercial JVs',
    region: 'East Africa',
    source: 'jointventuresafrica.com',
  },
  {
    email: 'info@hoteloceangroup.com',
    company: 'Ocean Hotel Group',
    sector: 'Hospitality & Resort Group',
    region: 'Zanzibar',
    source: 'hoteloceangroup.com',
  },
  {
    email: 'info@our-zanzibar.com',
    company: 'Our Zanzibar Hotel Group',
    sector: 'Boutique Hospitality & Resorts',
    region: 'Zanzibar',
    source: 'our-zanzibar.com',
  },
  {
    email: 'info@upendozanzibar.com',
    company: 'Upendo Zanzibar',
    sector: 'Boutique Hospitality Development',
    region: 'Zanzibar',
    source: 'upendozanzibar.com',
  },
  {
    email: 'info@255realestate.com',
    company: '255 Real Estate',
    sector: 'Real Estate & Asset Management',
    region: 'Tanzania',
    source: '255realestate.com',
  },
  {
    email: 'info@lgvrealestateconsultants.com',
    company: 'LGV Real Estate Consultants Limited',
    sector: 'Property Development & Consulting',
    region: 'Tanzania',
    source: 'lgvrealestateconsultants.com',
  },
  {
    email: 'info@cocorealtors.co.ke',
    company: 'Coco Realtors',
    sector: 'Property Development & Advisory',
    region: 'Kenya',
    source: 'cocorealtors.co.ke',
  },
];

export function buildProspectEmailSubject(prospect: Prospect): string {
  return `Protecting ${prospect.company}'s Capital ($5M–$100M+ Projects) — Sponsor-Side Governance in Africa`;
}

export function buildProspectEmailHtml(prospect: Prospect): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Proconix PMC — Executive Governance Briefing</title>
</head>
<body style="margin:0;padding:0;background-color:#07142A;font-family:'Helvetica Neue',Arial,sans-serif;color:#FFFFFF;line-height:1.65;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#07142A;padding:36px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="620" cellspacing="0" cellpadding="0" style="max-width:620px;width:100%;background-color:#0E203D;border:1px solid rgba(201,168,76,0.28);border-radius:6px;overflow:hidden;">
          <!-- Gold Top Bar -->
          <tr>
            <td style="height:4px;background-color:#C9A84C;font-size:0;line-height:0;">&nbsp;</td>
          </tr>

          <!-- Brand Header -->
          <tr>
            <td style="padding:30px 36px 22px;border-bottom:1px solid rgba(255,255,255,0.08);">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td>
                    <div style="font-family:Georgia,'Times New Roman',serif;font-size:24px;font-weight:700;letter-spacing:1px;color:#FFFFFF;">
                      PROCONIX <span style="color:#C9A84C;">PMC</span>
                    </div>
                    <div style="font-size:11px;letter-spacing:2px;text-transform:uppercase;color:#8EA8C3;margin-top:4px;">
                      Sponsor-Aligned Construction Project Governance in Africa
                    </div>
                  </td>
                  <td align="right" valign="middle">
                    <span style="display:inline-block;padding:5px 10px;border:1px solid rgba(201,168,76,0.45);border-radius:3px;font-size:11px;color:#C9A84C;font-weight:600;">
                      $250M+ Delivered
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Main Body -->
          <tr>
            <td style="padding:32px 36px 24px;">
              <p style="margin:0 0 16px;font-size:15px;color:#E2ECF7;">
                Dear ${prospect.company} Leadership Team,
              </p>

              <h1 style="margin:0 0 18px;font-family:Georgia,'Times New Roman',serif;font-size:26px;line-height:1.25;font-weight:700;color:#FFFFFF;">
                You Run Your Business, Anywhere.<br/>
                <span style="color:#C9A84C;">We Run Your Construction Projects, in Africa.</span>
              </h1>

              <p style="margin:0 0 16px;font-size:15px;color:#D0DFEE;">
                If you are sponsoring or investing in <strong style="color:#FFFFFF;">${prospect.sector}</strong> in <strong style="color:#FFFFFF;">${prospect.region}</strong>, you already know the gap: you approve the budget and appoint the contractor—then step back, and cost, schedule, and quality begin to drift without you.
              </p>

              <p style="margin:0 0 20px;font-size:15px;color:#D0DFEE;">
                Without structured owner-side construction project governance, sponsors can lose <strong style="color:#C9A84C;">up to 30% of planned project value</strong> to overruns, unchecked variations, and procurement leakage—<em>The 30% Hidden Cost Trap</em>.
              </p>

              <!-- Value Box -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#132A4E;border-left:3px solid #C9A84C;border-radius:4px;margin:0 0 24px;">
                <tr>
                  <td style="padding:18px 20px;">
                    <div style="font-size:12px;text-transform:uppercase;letter-spacing:1.5px;color:#C9A84C;font-weight:700;margin-bottom:8px;">
                      What Proconix PMC Delivers for Sponsors ($5M–$100M+)
                    </div>
                    <ul style="margin:0;padding-left:18px;color:#E8F0F8;font-size:14px;line-height:1.7;">
                      <li><strong>End-to-End EPCM Governance:</strong> From inception to handover—protecting your CAPEX, schedule, and quality.</li>
                      <li><strong>On-Site, Hybrid, or Virtual Governance Control Room:</strong> Working alongside your in-house team, never replacing it.</li>
                      <li><strong>Proven African Track Record:</strong> Led by Talibbhai Khanji (Registered Civil Engineer, MBA, PMP) with 19+ years experience (15+ in Africa), including the <strong>Meliá Zanzibar</strong> and <strong>Four Seasons</strong> builds.</li>
                      <li><strong>Executive Time Reclaimed:</strong> <strong>15–20 executive hours reclaimed every week</strong> with zero guesswork.</li>
                    </ul>
                  </td>
                </tr>
              </table>

              <p style="margin:0 0 24px;font-size:15px;color:#D0DFEE;">
                Whether you have an ongoing build or are preparing to mobilise a new project, let us spend 20 minutes reviewing how our governance architecture can safeguard your capital.
              </p>

              <!-- Primary & Secondary CTAs -->
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:0 0 26px;">
                <tr>
                  <td align="center" style="padding-bottom:12px;">
                    <a href="https://www.proconixpmc.com/executive-governance-briefing-call" target="_blank" style="display:inline-block;background-color:#C9A84C;color:#07142A;font-size:15px;font-weight:700;text-decoration:none;padding:14px 28px;border-radius:4px;letter-spacing:0.3px;">
                      Book Your Executive Governance Briefing Call &rarr;
                    </a>
                  </td>
                </tr>
                <tr>
                  <td align="center">
                    <a href="tel:+255695964527" style="display:inline-block;background-color:transparent;color:#C9A84C;border:1px solid #C9A84C;font-size:14px;font-weight:600;text-decoration:none;padding:11px 24px;border-radius:4px;">
                      Call Talibbhai Directly: +255 695 964 527
                    </a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Signature & Contact Details -->
          <tr>
            <td style="padding:24px 36px;background-color:#091830;border-top:1px solid rgba(201,168,76,0.22);">
              <p style="margin:0 0 4px;font-size:15px;font-weight:700;color:#FFFFFF;">
                Talibbhai Khanji <span style="color:#C9A84C;font-weight:600;">PMP, MBA</span>
              </p>
              <p style="margin:0 0 12px;font-size:13px;color:#8EA8C3;">
                Founder &amp; Principal Consultant, Proconix PMC
              </p>
              <p style="margin:0;font-size:13px;color:#D0DFEE;line-height:1.7;">
                <strong>Email:</strong> <a href="mailto:info@proconixpmc.com" style="color:#C9A84C;text-decoration:none;">info@proconixpmc.com</a><br/>
                <strong>Direct Phone / WhatsApp:</strong> <a href="tel:+255695964527" style="color:#C9A84C;text-decoration:none;">+255 695 964 527</a><br/>
                <strong>Website:</strong> <a href="https://proconixpmc.com" style="color:#C9A84C;text-decoration:none;">https://proconixpmc.com</a>
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
