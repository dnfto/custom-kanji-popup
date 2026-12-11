import { build } from 'esbuild';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
const dir=await mkdtemp(join(tmpdir(),'kanji-popup-test-'));
try {
  const out=join(dir,'test.mjs');
  await build({entryPoints:['tests/data.test.ts'],bundle:true,platform:'node',format:'esm',outfile:out,plugins:[{name:'obsidian-stub',setup(b){b.onResolve({filter:/^obsidian$/},()=>({path:join(process.cwd(),'tests/obsidianStub.ts')}));}}]});
  await import(pathToFileURL(out).href);
} finally { await rm(dir,{recursive:true,force:true}); }
