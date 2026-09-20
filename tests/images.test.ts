import {test} from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {prepareItemImage} from '../src/lib/item-images';
test('item photos are bounded, decoded, resized and stripped of metadata',async()=>{
 const source=await sharp({create:{width:1600,height:900,channels:3,background:'#0c6b58'}}).withMetadata().png().toBuffer();
 const metadata=await sharp(await prepareItemImage(source)).metadata();assert.equal(metadata.format,'webp');assert.equal(metadata.width,1280);assert.equal(metadata.exif,undefined);
 await assert.rejects(prepareItemImage(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><rect width="10" height="10"/></svg>')));
 await assert.rejects(prepareItemImage(Buffer.from('not an image')));
});
