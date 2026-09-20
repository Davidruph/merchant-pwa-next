import { NextResponse, type NextRequest } from 'next/server';
import {prepareItemImage} from '@/lib/item-images';
import { requireMerchant } from '@/lib/auth';
import { imagePathSchema } from '@/lib/domain/schemas';
export const runtime = 'nodejs';
export async function POST(request:NextRequest) {
 const {db,businessId,user}=await requireMerchant();
 if(request.headers.get('origin')!==new URL(request.url).origin)return NextResponse.json({error:'Invalid request origin.'},{status:403});
 if(Number(request.headers.get('content-length')??0)>6*1024*1024)return NextResponse.json({error:'Choose an image smaller than 5 MB.'},{status:413});
 try {
  const reader=request.body?.getReader();if(!reader)return NextResponse.json({error:'Choose an image.'},{status:400});
  const chunks:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>6*1024*1024){await reader.cancel();return NextResponse.json({error:'Choose an image smaller than 5 MB.'},{status:413});}chunks.push(value);}
  const body=await new Response(Buffer.concat(chunks),{headers:{'Content-Type':request.headers.get('content-type')??''}}).formData();
  const file=body.get('image');
  if(!(file instanceof File)||file.size>5*1024*1024||file.size===0||!['image/jpeg','image/png','image/webp'].includes(file.type))return NextResponse.json({error:'Choose a JPEG, PNG or WebP image up to 5 MB.'},{status:400});
  // Decode, resize and re-encode; discard EXIF and user-provided filenames.
  const image=await prepareItemImage(Buffer.from(await file.arrayBuffer()));
  const path=`${businessId}/${user.id}/${crypto.randomUUID()}.webp`;
  const {error}=await db.storage.from('order-item-images').upload(path,image,{contentType:'image/webp',upsert:false,cacheControl:'0'});
  if(error)return NextResponse.json({error:'Could not store the image. Please retry.'},{status:503});
  return NextResponse.json({path},{headers:{'Cache-Control':'private, no-store'}});
 }catch{return NextResponse.json({error:'Could not read this image. Try another JPEG, PNG or WebP.'},{status:400});}
}
export async function GET(request:NextRequest) {
 const {db,businessId}=await requireMerchant();
 const parsed=imagePathSchema.safeParse(request.nextUrl.searchParams.get('path'));
 if(!parsed.success||parsed.data.split('/')[0]!==businessId)return new Response('Not found',{status:404});
 const {data,error}=await db.storage.from('order-item-images').download(parsed.data);
 if(error||!data)return new Response('Not found',{status:404});
 return new Response(data,{headers:{'Content-Type':'image/webp','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; sandbox"}});
}
