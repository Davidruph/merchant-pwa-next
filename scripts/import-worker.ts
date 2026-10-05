/** Optional standalone runner; hosted deployments use Supabase Cron + the protected route. */
import {createWorkerStore,runImportWorker} from '../src/lib/fulfilment/worker';
runImportWorker(createWorkerStore(),{budgetMs:240000,retentionDays:Number(process.env.IMPORT_RETENTION_DAYS??14)})
 .then(result=>{console.log(JSON.stringify(result));if(result.failed)process.exitCode=1;})
 .catch(()=>{console.error('Import worker failed. Check configuration, migrations and connectivity.');process.exitCode=1;});
