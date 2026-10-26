import {createNudgeStore,createBrevoSender,runInactivityNudges} from '@/lib/engagement/inactivity';
import {handleWorkerRequest} from '@/lib/fulfilment/worker-http';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request) {
 return handleWorkerRequest(request,process.env.NUDGE_WORKER_SECRET,()=>runInactivityNudges(createNudgeStore(),createBrevoSender(),{appUrl:process.env.APP_URL??'',idleDays:Number(process.env.NUDGE_IDLE_DAYS??7)}));
}
