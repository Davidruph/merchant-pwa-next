import {supportPage,type SupportParams} from '@/lib/support/page';
export const dynamic='force-dynamic';
export const metadata={title:'Support inbox · Kanti',robots:{index:false,follow:false}};
export default async function Page({searchParams}:{searchParams:SupportParams}){return supportPage(searchParams,true);}
