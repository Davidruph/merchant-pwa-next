// Node-only weekly check-in for quiet businesses, run by the scheduled endpoint.
import {createClient} from '@supabase/supabase-js';
import {brandedEmail,escapeHtml} from './email-template';

export type Nudge={nudge_id:string;email:string;business_name:string;idle_since:string};
export type NudgeResult={claimed:number;sent:number;released:number;failed:number};
export type EmailMessage={to:string;subject:string;text:string;html:string;idempotencyKey:string};
export interface NudgeStore {
 claim(idleDays:number,limit:number):Promise<Nudge[]>;
 release(id:string):Promise<void>;
}
export type SendEmail=(message:EmailMessage)=>Promise<void>;
// Retryable failures (rate limits, outages) stop the run and release unsent claims.
export class EmailError extends Error {constructor(readonly retryable:boolean){super('Email delivery failed.');}}

export function createNudgeStore():NudgeStore {
 const url=process.env.NEXT_PUBLIC_SUPABASE_URL,secret=process.env.SUPABASE_SECRET_KEY;
 if(!url||!secret)throw new Error('Nudge configuration missing.');
 const db=createClient(url,secret,{auth:{persistSession:false,autoRefreshToken:false},global:{fetch:(input,init)=>fetch(input,{...init,signal:AbortSignal.any([AbortSignal.timeout(5000),...(init?.signal?[init.signal]:[])])})}});
 return {
  async claim(idle_days,max_rows){const {data,error}=await db.rpc('claim_inactivity_nudges',{idle_days,max_rows});if(error)throw new Error('Nudge claim failed.');return (data??[]) as Nudge[];},
  async release(nid){const {error}=await db.rpc('release_inactivity_nudge',{nid});if(error)throw new Error('Nudge release failed.');},
 };
}

// Brevo's transactional email API; the idempotency key stops a retried request sending twice.
export function createBrevoSender():SendEmail {
 const key=process.env.BREVO_API_KEY,email=process.env.NUDGE_SENDER_EMAIL,name=process.env.NUDGE_SENDER_NAME||'Kanti',replyTo=process.env.NUDGE_REPLY_TO;
 if(!key||!email)throw new Error('Email configuration missing.');
 return async message=>{
  let response:Response;
  try {
   response=await fetch('https://api.brevo.com/v3/smtp/email',{method:'POST',signal:AbortSignal.timeout(8000),headers:{'api-key':key,'Content-Type':'application/json',Accept:'application/json'},
    body:JSON.stringify({sender:{name,email},to:[{email:message.to}],subject:message.subject,textContent:message.text,htmlContent:message.html,headers:{idempotencyKey:message.idempotencyKey},...(replyTo?{replyTo:{email:replyTo}}:{})})});
  } catch {throw new EmailError(true);}
  // Auth/permission errors are configuration problems, not bad recipients: retry after fixing.
  if(!response.ok)throw new EmailError([401,403,429].includes(response.status)||response.status>=500);
 };
}

export function inactivityEmail(nudge:Nudge,appUrl:string):Omit<EmailMessage,'idempotencyKey'> {
 const origin=appUrl.replace(/\/+$/,''),support=`${origin}/support`,settings=`${origin}/settings/app`,workspace=`${origin}/merchant`,name=nudge.business_name;
 const subject='Everything okay with Kanti?';
 const text=[
  'Hi there,',
  `We noticed ${name} hasn’t recorded any orders, customers or expenses on Kanti in over a week, so we wanted to check in.`,
  'Is anything getting in the way? We’d especially like to hear about:\n- Something that isn’t working as expected\n- A step that’s confusing or slow\n- A feature your business needs',
  `Reply to this email or tell us in Help & Support: ${support}`,
  `Just taking a break? No action needed — your records are safe whenever you’re ready: ${workspace}`,
  '— The Kanti team',
  `Don’t want these check-ins? Turn off Notifications in App Settings: ${settings}`,
 ].join('\n\n');
 const p='margin:0 0 16px;font-size:15px;line-height:1.6;color:#5B6472;';
 const item=(label:string)=>`<tr><td width="22" valign="top" style="padding:6px 0;font-size:15px;line-height:1.5;color:#0C6B58;font-weight:700;">•</td><td style="padding:6px 0;font-size:15px;line-height:1.5;color:#16191D;">${label}</td></tr>`;
 const html=brandedEmail({
  title:subject,
  preheader:'We noticed things have been quiet. Is anything getting in the way?',
  eyebrow:'Checking in',
  heading:'Everything okay?',
  bodyHtml:`<p style="${p}">Hi there,</p>
   <p style="${p}">We noticed <strong style="color:#16191D;">${escapeHtml(name)}</strong> hasn’t recorded any orders, customers or expenses on Kanti in over a week, so we wanted to check in.</p>
   <p style="${p}margin-bottom:8px;">Is anything getting in the way? We’d especially like to hear about:</p>
   <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#E6F4F1;border:1px solid #CDE5DF;border-radius:12px;"><tr><td style="padding:10px 16px;"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${item('Something that isn’t working as expected')}${item('A step that’s confusing or slow')}${item('A feature your business needs')}
   </table></td></tr></table>
   <p style="margin:20px 0 0;font-size:15px;line-height:1.6;color:#5B6472;">Just reply to this email, or use the button below. A real person on our team reads every message.</p>`,
  action:{label:'Tell us what’s wrong',href:support},
  secondaryHtml:`<p style="margin:24px 0 0;padding-top:20px;border-top:1px solid #E3E1DC;font-size:13px;line-height:1.6;color:#5B6472;">Just taking a break? No action needed — your records are safe whenever you’re ready. <a href="${escapeHtml(workspace)}" style="color:#0C6B58;font-weight:600;">Open Kanti</a></p>`,
  footerHtml:`Don’t want these check-ins? Turn off Notifications in <a href="${escapeHtml(settings)}" style="color:#5B6472;text-decoration:underline;">App Settings</a>.`,
 });
 return {to:nudge.email,subject,text,html};
}

export async function runInactivityNudges(store:NudgeStore,send:SendEmail,options:{appUrl:string;idleDays?:number;limit?:number;budgetMs?:number;now?:()=>number}):Promise<NudgeResult> {
 const now=options.now??Date.now,idleDays=options.idleDays??7,limit=options.limit??40,budget=options.budgetMs??45000;
 if(!/^https?:\/\//.test(options.appUrl))throw new Error('Invalid app URL.');
 if(!Number.isInteger(idleDays)||idleDays<3||idleDays>90)throw new Error('Invalid idle period.');
 const deadline=now()+budget;
 const nudges=await store.claim(idleDays,limit);
 const result:NudgeResult={claimed:nudges.length,sent:0,released:0,failed:0};
 let stopped=false;
 for(const nudge of nudges) {
  // Leave time to release whatever remains unsent before the host's deadline.
  if(stopped||now()>deadline-10000){await store.release(nudge.nudge_id);result.released++;continue;}
  try {await send({...inactivityEmail(nudge,options.appUrl),idempotencyKey:nudge.nudge_id});result.sent++;}
  catch(error) {
   // Permanent rejections (e.g. invalid address) keep the claim so they aren't retried daily.
   result.failed++;
   if(!(error instanceof EmailError)||error.retryable){stopped=true;await store.release(nudge.nudge_id);result.released++;}
  }
 }
 return result;
}
