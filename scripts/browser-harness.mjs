// Isolated component host: never part of the production Next.js app or authentication.
import {build} from 'esbuild';
import {createServer} from 'node:http';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import postcss from 'postcss';
import tailwind from '@tailwindcss/postcss';
const absolute=file=>path.resolve(file);
const bundle=await build({entryPoints:['tests/browser/entry.tsx'],bundle:true,write:false,format:'esm',jsx:'automatic',define:{'process.env.NODE_ENV':'"test"'},alias:{'@/lib/fulfilment/actions':absolute('tests/browser/fulfilment-actions.ts'),'@/lib/support/actions':absolute('tests/browser/support-actions.ts'),'@/lib/actions':absolute('tests/browser/actions.ts'),'next/navigation':absolute('tests/browser/navigation.tsx'),'next/navigation.js':absolute('tests/browser/navigation.tsx'),'next/link':absolute('tests/browser/link.tsx'),'next/image':absolute('tests/browser/image.tsx')},tsconfig:'tsconfig.json'});
const css=await postcss([tailwind()]).process(await readFile('src/app/globals.css','utf8'),{from:absolute('src/app/globals.css')});
const icon=await readFile('public/icons/icon-192.png');
createServer(async(req,res)=>{
 const pathname=new URL(req.url,'http://localhost').pathname;
 if(['/sw.js','/offline.html'].includes(pathname)){res.setHeader('Content-Type',pathname==='/sw.js'?'text/javascript':'text/html');return res.end(await readFile(`public${pathname}`));}
 if(pathname==='/bundle.js'){res.setHeader('Content-Type','text/javascript');return res.end(bundle.outputFiles[0].contents);}
 if(pathname==='/style.css'){res.setHeader('Content-Type','text/css');return res.end(css.css);}
 if(pathname==='/api/item-images'){
  if(req.method==='POST'){for await(const chunk of req){void chunk;}res.setHeader('Content-Type','application/json');return res.end(JSON.stringify({path:'00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/00000000-0000-4000-8000-000000000003.webp'}));}
  res.setHeader('Content-Type','image/png');return res.end(icon);
 }
 res.setHeader('Content-Type','text/html');res.end('<!doctype html><html><head><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body><div id="app"></div><script type="module" src="/bundle.js"></script></body></html>');
}).listen(3210,'127.0.0.1',()=>console.log('Browser harness ready'));
