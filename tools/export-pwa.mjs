// Produce an installable, relative-path static build for GitHub Pages or
// another HTTPS subdirectory. No deployment credentials or npm packages.
import './build-cache.mjs';
import {readFile,writeFile,mkdir,copyFile,readdir} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';

const root=new URL('../',import.meta.url);
const pub=new URL('public/',root),out=new URL('out/',root);
const worker=await readFile(new URL('sw.js',pub),'utf8');
const files=JSON.parse(worker.match(/const FILES = (\[[\s\S]*?\]);/)[1]);
const src=await readFile(new URL('game.html',root),'utf8');
const shell=src.replace('<html lang="ko">','<html lang="ko" data-static-pwa>')
 .replace('>1:1 대전</button>','>대전 서버로 이동 ↗</button>');
assert.ok(shell.includes('data-static-pwa')&&shell.includes('대전 서버로 이동'));
const version=createHash('sha256').update(worker).update(shell).digest('hex').slice(0,20);
const hashes=JSON.parse(worker.match(/const DIGESTS = (\[[\s\S]*?\]);/)[1]);
hashes[files.indexOf('index.html')]=createHash('sha256').update(shell).digest('hex');
const published=worker.replace(/const DIGESTS = \[[\s\S]*?\];/,'const DIGESTS = '+JSON.stringify(hashes,null,2)+';')
 .replace(/const VERSION = '[^']+';/,"const VERSION = '"+version+"';");
const licenses=(await readdir(pub)).filter(file=>file.endsWith('-license.txt'));
await mkdir(out,{recursive:true});
for(const file of [...files,...licenses]){
 if(file==='index.html')continue;
 assert.match(file,/^[a-zA-Z0-9][\w.-]*$/);
 await copyFile(new URL(file,pub),new URL(file,out))
}
await writeFile(new URL('index.html',out),shell);
await writeFile(new URL('sw.js',out),published);
await writeFile(new URL('.nojekyll',out),'');
const manifest=JSON.parse(await readFile(new URL('manifest.webmanifest',out),'utf8'));
for(const link of [manifest.start_url,manifest.scope,manifest.id,...manifest.shortcuts.map(x=>x.url)]){
 assert.ok(new URL(link,'https://example.org/aether-rift/').href.startsWith('https://example.org/aether-rift/'));
}
for(const icon of manifest.icons){
 const bytes=await readFile(new URL(icon.src,out));
 assert.equal(bytes.readUInt32BE(16)+'x'+bytes.readUInt32BE(20),icon.sizes)
}
console.log('Static PWA ready in '+fileURLToPath(out)+' ('+files.length+' cached entries)');
