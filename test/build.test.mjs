import test from "node:test";
import assert from "node:assert/strict";
import {readFile,stat,readdir} from "node:fs/promises";
import {dirname,resolve} from "node:path";
import {fileURLToPath} from "node:url";
import {build,FILES} from "../tools/build-site.mjs";
import {resolvePort,safeServePath,contentType} from "../tools/serve.mjs";
const root=resolve(dirname(fileURLToPath(import.meta.url)),"..");
const BUILD_SHA="b".repeat(40);
test("dev server blocks backslash, encoded traversal and dotfile paths",()=>{
  assert.ok(safeServePath("/")?.endsWith("index.html"));
  assert.ok(safeServePath("/LICENSE")?.endsWith("LICENSE"));
  assert.equal(safeServePath("/LICENSE/"),null);
  assert.equal(safeServePath("/license"),null);
  assert.equal(safeServePath("/tools%5Cxander.mjs"),null);
  assert.equal(safeServePath("/bin/xander.mjs"),null);
  assert.equal(safeServePath("/bin%5Cxander.mjs"),null);
  assert.equal(safeServePath("/test%5Cbuild.test.mjs"),null);
  assert.equal(safeServePath("/.git%5Cconfig"),null);
  assert.equal(safeServePath("/%2e%2e/package.json"),null);
  assert.equal(safeServePath("/..%5Cpackage.json"),null);
});
test("dev server resolvePort uses default 4173 and rejects invalid ports",()=>{
  assert.equal(resolvePort(undefined),4173);
  assert.equal(resolvePort(""),4173);
  assert.equal(resolvePort("4180"),4180);
  assert.equal(resolvePort("65535"),65535);
  for(const bad of ["0","-1","65536","4173.5","abc"])
    assert.throws(()=>resolvePort(bad),/Invalid PORT/);
});
test("Pages artifact only has allowlisted browser files",async()=>{
  process.env.GITHUB_SHA=BUILD_SHA;
  await build();
  for(const name of FILES) assert.ok((await stat(resolve(root,"dist",name))).isFile());
  assert.deepEqual((await readdir(resolve(root,"dist"))).sort(),
    [".nojekyll","index.html","src","styles.css","LICENSE"].sort());
  assert.deepEqual((await readdir(resolve(root,"dist/src"))).sort(),
    FILES.filter(x=>x.startsWith("src/")).map(x=>x.slice(4)).sort());
  const html=await readFile(resolve(root,"dist/index.html"),"utf8");
  assert.match(html,/Content-Security-Policy/);
  assert.doesNotMatch(html,/fonts\.googleapis\.com/);
  assert.match(html,/name="workbench-commit" content="[0-9a-f]{40}"/);
  assert.ok(html.includes(BUILD_SHA));
  const catalog=await readFile(resolve(root,"dist","src","catalog.mjs"),"utf8");
  assert.ok(catalog.includes('buildSha: "'+BUILD_SHA+'"'));
});
test("published LICENSE matches the repository LICENSE byte-for-byte",async()=>{
  process.env.GITHUB_SHA=BUILD_SHA;
  await build();
  const source=await readFile(resolve(root,"LICENSE"));
  const published=await readFile(resolve(root,"dist","LICENSE"));
  assert.deepEqual(published,source);
  assert.equal(contentType(resolve(root,"dist","LICENSE")),"text/plain; charset=utf-8");
  assert.equal(contentType(resolve(root,"index.html")),"text/html; charset=utf-8");
  assert.equal(contentType(resolve(root,"dist","src","app.mjs")),"text/javascript; charset=utf-8");
  assert.match(source.toString("utf8"),/^MIT License\n\nCopyright \(c\) 2026 Xander-Xai\n/);
});
