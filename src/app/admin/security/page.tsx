import {requirePlatformAdmin} from '@/lib/admin/auth';
import AdminMfa from '@/components/admin/AdminMfa';
export const dynamic='force-dynamic';
export const metadata={title:'Admin verification · Kanti',robots:{index:false,follow:false}};
export default async function AdminSecurity(){await requirePlatformAdmin(false);return <main className="max-w-lg mx-auto p-6 py-16 space-y-6"><h1 className="text-2xl font-semibold">Secure platform access</h1><AdminMfa/></main>;}
