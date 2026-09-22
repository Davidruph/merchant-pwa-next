// UI transport doubles; authorization and persistence are covered by the real SQL tests.
import type {Inbox,Thread} from '../../src/components/support/SupportView';
const key='test-support';
export function supportData():Thread[]{return JSON.parse(sessionStorage.getItem(key)??'[]');}
function save(data:Thread[]){sessionStorage.setItem(key,JSON.stringify(data));window.dispatchEvent(new Event('test-data'));}
export function supportInbox():Inbox{const data=supportData();return {rows:data.map(d=>d.ticket),total:data.length};}
export async function createReport(input:unknown){const v=input as {subject:string;description:string;category:string;oid:string};const id=crypto.randomUUID();save([...supportData(),{ticket:{id,subject:v.subject,description:v.description,category:v.category,status:'open',created_at:new Date().toISOString(),updated_at:new Date().toISOString(),business:'Test shop',reporter:'David',reporter_id:'user',business_id:'business',order_id:v.oid||null,order_number:v.oid?1:null},messages:[],total:0}]);return {id};}
export async function replyReport(input:unknown,admin:boolean){const v=input as {tid:string;body:string;status?:string};const data=supportData();const thread=data.find(d=>d.ticket.id===v.tid)!;thread.ticket.status=admin?v.status!:'open';thread.messages.unshift({id:thread.total+1,body:v.body,from_admin:admin,status:thread.ticket.status,created_at:new Date().toISOString()});thread.total++;save(data);return {};}
