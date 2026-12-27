/* 越前国府発掘プロジェクトAR：つながらない所でも開けるように、読み込んだファイルを端末に保存する
 *   lib（three.js・model-viewer・meshoptimizer）…… 保存した物を先に使う（中身は版ごとに固定）
 *   CSV・ページ本体 ……………………………………………… 新しい方を先に読み、つながらない時は保存した物
 *   遺構・出土品・画像 …… index.html が 軽くした物を 保存する（元の 大きい データは index.html が no-store で 読むので、ここでは 保存しない）
 * 保存場所の名前は index.html と同じ（ekar-フォルダ名|lib など） */
const DIR = self.location.pathname.replace(/[^/]*$/, "").replace(/^\/+|\/+$/g, "");
const PRE = "ekar-" + (DIR ? DIR + "|" : "");
const LIB = PRE + "lib", FRESH = PRE + "fresh";
const BASE = new URL("./", self.location.href).href;
const LIB_HOSTS = ["https://code4fukui.github.io/three.js/", "https://unpkg.com/@google/model-viewer@"];

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
    e.waitUntil((async () => {
        for (const k of await caches.keys()) if (k.startsWith(PRE + "data-")) await caches.delete(k);   // 名前に 番号の 付いた 古い 保存場所
        await self.clients.claim();
    })());
});

function kind(req) {
    const u = req.url;
    if (req.mode === "navigate") return "page";
    if (req.cache === "no-store" || req.cache === "reload") return "";
    if (u.startsWith(BASE + "lib/") || LIB_HOSTS.some(h => u.startsWith(h))) return "lib";
    if (/\.csv$/.test(new URL(u).pathname.toLowerCase())) return "fresh";
    return "";
}
async function cacheFirst(req, name) {
    const c = await caches.open(name), hit = await c.match(req);
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && res.type !== "opaque") c.put(req, res.clone()).catch(() => {});
    return res;
}
async function networkFirst(req, name, ignoreSearch) {
    const c = await caches.open(name);
    try {
        const res = await fetch(req, { cache: "no-cache" });
        if (res.ok && res.type !== "opaque") c.put(req, res.clone()).catch(() => {});
        return res;
    } catch (err) {
        const hit = await c.match(req, { ignoreSearch: !!ignoreSearch });
        if (hit) return hit;
        throw err;
    }
}
self.addEventListener("fetch", e => {
    const req = e.request;
    if (req.method !== "GET") return;
    const k = kind(req);
    if (k === "lib") e.respondWith(cacheFirst(req, LIB));
    else if (k === "fresh") e.respondWith(networkFirst(req, FRESH, false));
    else if (k === "page") e.respondWith(networkFirst(req, FRESH, true));
});
