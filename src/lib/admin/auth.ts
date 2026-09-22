import 'server-only';
import {session} from '@/lib/auth';
import {notFound,redirect} from 'next/navigation';
export async function requirePlatformAdmin(mfa=true){
 const auth=await session();if(!auth)redirect('/login');
 const {data,error}=await auth.db.rpc('platform_admin_status');
 if(error)throw new Error('Platform admin access is unavailable. Check the admin migration.');
 if(!data?.allowed)notFound();
 if(mfa&&!data.mfa)redirect('/admin/security');
 return auth;
}
