// Branded transactional layout, matching supabase/templates/email-otp.html.
// Table layout and inline styles only: email clients ignore stylesheets and SVG.
export const escapeHtml=(value:string)=>value.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]!);

export type BrandedEmail={title:string;preheader:string;eyebrow:string;heading:string;bodyHtml:string;action:{label:string;href:string};secondaryHtml?:string;footerHtml:string};
export function brandedEmail(e:BrandedEmail):string {
 return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="color-scheme" content="light"><meta name="supported-color-schemes" content="light">
<title>${escapeHtml(e.title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#FAF8F5;font-family:Inter,Arial,sans-serif;color:#16191D;-webkit-font-smoothing:antialiased;">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;">${escapeHtml(e.preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#FAF8F5;">
<tr><td align="center" style="padding:40px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;">
<tr><td style="padding:0 8px 24px;">
 <table role="presentation" cellpadding="0" cellspacing="0"><tr>
  <td width="36" height="36" align="center" valign="middle" style="width:36px;height:36px;background-color:#0C6B58;border-radius:10px;font-size:20px;line-height:36px;font-weight:800;color:#FAF8F5;">K</td>
  <td style="padding-left:10px;font-size:24px;font-weight:700;color:#0C6B58;">Kanti<span style="color:#16191D;">.</span></td>
 </tr></table>
</td></tr>
<tr><td style="background-color:#FFFFFF;border:1px solid #E3E1DC;border-radius:20px;overflow:hidden;">
 <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
  <tr><td style="height:6px;line-height:6px;font-size:0;background-color:#0C6B58;">&nbsp;</td></tr>
  <tr><td style="padding:32px 28px;">
   <p style="margin:0 0 12px;font-size:12px;font-weight:700;letter-spacing:1px;text-transform:uppercase;color:#0C6B58;">${escapeHtml(e.eyebrow)}</p>
   <h1 style="margin:0 0 16px;font-size:26px;line-height:1.25;font-weight:700;color:#16191D;">${escapeHtml(e.heading)}</h1>
   ${e.bodyHtml}
   <table role="presentation" cellpadding="0" cellspacing="0" style="margin:28px 0 0;"><tr>
    <td align="center" style="background-color:#0C6B58;border-radius:12px;">
     <a href="${escapeHtml(e.action.href)}" style="display:inline-block;padding:14px 26px;font-size:15px;font-weight:700;color:#FFFFFF;text-decoration:none;border-radius:12px;">${escapeHtml(e.action.label)}</a>
    </td>
   </tr></table>
   ${e.secondaryHtml??''}
  </td></tr>
 </table>
</td></tr>
<tr><td align="center" style="padding:24px 16px;font-size:12px;line-height:1.6;color:#5B6472;">
 ${e.footerHtml}<br>Orders, payments &amp; deliveries — all in one place.<br>Kanti · Built for Nigerian merchants
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}
