/* 越前国府発掘プロジェクトAR：つながらない所でも開けるように、読み込んだファイルを端末に保存する
 *   lib（three.js・model-viewer）…… 保存した物を先に使う（中身は版ごとに固定）
 *   data（遺構・出土品・画像）……… 保存した物を先に使う。ar_config.csv の dataVersion を変えると 古い物を消して読み直す
 *   CSV・ページ本体 ……………………… 新しい方を先に読み、つながらない時は保存した物
 *   遺構の 元の GLB（sw.js?site= の URL）は 保存しない（大きいので、軽くした物を index.html が 保存する）
 * 保存場所の名前は index.html と同じ（ekar-フォルダ名|lib など） */
const DIR = self.location.pathname.replace(/[^/]*$/, "").replace(/^\/+|\/+$/g, "");
const PRE = "ekar-" + (DIR ? DIR + "|" : "");
const Q = new URL(self.location.href).searchParams;
const V = Q.get("v") || "1", SITE = Q.get("site") || "";
const DATA = PRE + "data-" + V, LIB = PRE + "lib", FRESH = PRE + "fresh";
const BASE = new URL("./", self.location.href).href;
const LIB_HOSTS = ["https://code4fukui.github.io/three.js/", "https://unpkg.com/@google/model-viewer@"];
const SKIP_HOSTS = ["https://cyberjapandata.gsi.go.jp/"];   // 開発パネルの 地図（地理院タイル）は 保存しない

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", e => {
    e.waitUntil((async () => {
        for (const k of await caches.keys()) if (k.startsWith(PRE + "data-") && k !== DATA) await caches.delete(k);
        await self.clients.claim();
    })());
});

function kind(req) {
    const u = req.url;
    if (req.mode === "navigate") return "page";
    if (SKIP_HOSTS.some(h => u.startsWith(h)) || (SITE && u === SITE)) return "";
    if (u.startsWith(BASE + "lib/") || LIB_HOSTS.some(h => u.startsWith(h))) return "lib";
    const p = new URL(u).pathname.toLowerCase();
    if (/\.(glb|gltf|bin|png|jpe?g|webp|ktx2)$/.test(p)) return "data";
    if (/\.csv$/.test(p)) return "fresh";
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
    else if (k === "data") e.respondWith(cacheFirst(req, DATA));
    else if (k === "fresh") e.respondWith(networkFirst(req, FRESH, false));
    else if (k === "page") e.respondWith(networkFirst(req, FRESH, true));
});
