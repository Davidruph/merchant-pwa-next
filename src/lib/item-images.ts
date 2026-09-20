import sharp from 'sharp';
export async function prepareItemImage(input:Buffer) {
 const source=sharp(input,{limitInputPixels:25_000_000,animated:false});
 const metadata=await source.metadata();
 if(!['jpeg','png','webp'].includes(metadata.format??''))throw new Error('Unsupported image format');
 return source.rotate().resize({width:1280,height:1280,fit:'inside',withoutEnlargement:true}).webp({quality:80}).toBuffer();
}
