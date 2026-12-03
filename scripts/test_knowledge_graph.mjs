import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const readPage = (page) => readFile(new URL(`../web/${page}`, import.meta.url), "utf8");
const pages = ["index.html", "map.html", "provinces.html", "explore.html", "method.html", "about.html", "404.html"];
const nav = (html) => html.match(/<nav\b[^>]*\bclass="main"[^>]*>([\s\S]*?)<\/nav>/)?.[1] ?? "";

test("数据库各页可以从主导航进入原始知识图谱，并在站内继续导航", async () => {
  for (const page of pages) {
    assert.match(nav(await readPage(page)), />检索<\/a>\s*<a href="\/?knowledge-graph\.html">知识图谱<\/a>/, page);
  }

  const graph = await readPage("knowledge-graph.html");
  const graphNav = nav(graph);
  assert.match(graphNav, /<a\b(?=[^>]*\bhref="knowledge-graph\.html")(?=[^>]*\baria-current="page")[^>]*>知识图谱<\/a>/);
  assert.match(graphNav, /href="index\.html">概览<\/a>/);

  const origin = "https://jinhuazhang.top/xiangfeng/";
  const frame = graph.match(/<iframe\b[^>]*>/)?.[0] ?? "";
  assert.ok(frame.includes(`src="${origin}"`), "站内应加载原始交互页面");
  assert.match(frame, /\btitle="[^"]+"/);
  assert.match(frame, /\bsandbox="allow-scripts"/);
  const fallback = graph.match(/<a\b[^>]*>新窗口打开原图谱/)?.[0] ?? "";
  assert.ok(fallback.includes(`href="${origin}"`), "原图谱链接应始终可用");
  assert.match(fallback, /\btarget="_blank"/);
  assert.match(fallback, /\brel="noopener noreferrer"/);
});
