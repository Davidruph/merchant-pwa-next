import {createWorkerStore,runImportWorker} from '@/lib/fulfilment/worker';
import {handleWorkerRequest} from '@/lib/fulfilment/worker-http';
export const runtime='nodejs';
export const maxDuration=60;
export async function POST(request:Request) {
 return handleWorkerRequest(request,process.env.IMPORT_WORKER_SECRET,()=>runImportWorker(createWorkerStore(),{budgetMs:45000,retentionDays:Number(process.env.IMPORT_RETENTION_DAYS??14)}));
}
