#!/usr/bin/env node
// Drives the party game (four phones in a real room) and the slide deck, saves screenshots and a report.
// Usage: verify.mjs <doctor|game|deck|all> [--live]     Evidence: node_modules/.verify/<run>/
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../../..');
const [cmd = 'all', ...flags] = process.argv.slice(2);
const LIVE = flags.includes('--live') && 'https://chrouos.github.io/pass-and-draw';
const TOOLS = path.join(tmpdir(), 'verify-pass-and-draw');
const OUT = path.join(ROOT, 'node_modules/.verify', new Date().toISOString().replace(/[:.]/g, '-') + (LIVE ? '-live' : ''));
const CHROME = process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const problems = [], notes = [];
const bad = (where, what) => { problems.push(`${where}: ${what}`); console.log(`  ✗ ${where}: ${what}`); };
const ok = (t) => { notes.push(t); console.log(`  ✓ ${t}`); };

// one screenshot at a time per Chrome, drawn by the GPU (see launch): about half the CPU of taking them in parallel
const queue = new Map(), snap = (p, o) => { const b = p.context().browser(), r = (queue.get(b) || Promise.resolve()).then(() => p.screenshot(o)); queue.set(b, r.catch(() => {})); return r; };
// screenshots show the settled screen: wait until entrances, the penalty reveal and confetti are over
const still = async (p) => { await p.waitForTimeout(150); await p.waitForFunction(() => !document.querySelector('#fx.on') && !document.getAnimations().some((a) => a.playState === 'running' && a.effect.getComputedTiming().endTime !== Infinity), null, { timeout: 5000 }).catch(() => bad('motion', 'an animation did not end')); };

function playwright() {
  const req = createRequire(path.join(TOOLS, 'x.js'));
  try { return req('playwright-core'); } catch {
    mkdirSync(TOOLS, { recursive: true });
    execFileSync('npm', ['i', '--silent', '--no-audit', '--no-fund', '--prefix', TOOLS, 'playwright-core@1'], { stdio: 'inherit' });
    return req('playwright-core');
  }
}
// Screenshots wait for web fonts. Thirty phones each fetching the same Google font files sometimes left one waiting for 30 s, so each file is fetched once and shared.
const fonts = new Map(), font = (url, ua) => { if (!fonts.has(url)) fonts.set(url, (async () => { for (let i = 0; ; i++) try { const r = await fetch(url, { headers: { 'user-agent': ua }, signal: AbortSignal.timeout(6000) }); if (!r.ok) throw Error(`HTTP ${r.status}`); return { status: 200, contentType: r.headers.get('content-type'), headers: { 'access-control-allow-origin': '*' }, body: Buffer.from(await r.arrayBuffer()) }; } catch (e) { if (i === 2) { bad('font', `cannot load ${url.slice(0, 80)}: ${e.message}`); return null; } } })()); return fonts.get(url); };
const shareFonts = (b) => { const make = b.newContext.bind(b); b.newContext = async (o) => { const c = await make(o); await c.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, async (r) => { const f = await font(r.request().url(), r.request().headers()['user-agent']); await (f ? r.fulfill(f) : r.abort()).catch(() => {}); }); return c; }; return b; };
const TYPE = { '.js': 'text/javascript', '.css': 'text/css', '.html': 'text/html', '.svg': 'image/svg+xml' };
const serve = (dir) => new Promise((res) => {
  const s = createServer((q, r) => {
    let f = path.join(dir, decodeURIComponent(q.url.split('?')[0]));
    if (!f.startsWith(dir) || !existsSync(f) || statSync(f).isDirectory()) f = path.join(dir, 'index.html');
    r.setHeader('content-type', TYPE[path.extname(f)] || 'application/octet-stream'); r.end(readFileSync(f));
  }).listen(0, 'localhost', () => res({ url: `http://localhost:${s.address().port}`, stop: () => s.close() }));
});

/* What a person would notice: cut-off text, tiny buttons, things off screen or on top of each other. */
const inspect = (page) => page.evaluate(() => {
  const root = document.querySelector('dialog[open]') || document.querySelector('#app'), out = [];
  const name = (e) => (e.innerText || e.id || e.className).trim().replace(/\s+/g, ' ').slice(0, 24);
  const body = document.querySelector('.body');
  if (document.documentElement.scrollWidth > innerWidth) out.push('page scrolls sideways');
  if (root.tagName === 'DIALOG' && root.scrollHeight > root.clientHeight + 2) out.push('menu needs scrolling');
  const btn = [...root.querySelectorAll('button,input')].filter((e) => e.offsetWidth);
  for (const e of btn) {
    const r = e.getBoundingClientRect(), inBody = body && body.contains(e);
    if (!e.closest('.strip') && (r.left < -1 || r.right > innerWidth + 1)) out.push(`off the side: ${name(e)}`);
    if (!inBody && (r.bottom > innerHeight + 1 || r.top < -1)) out.push(`off the bottom: ${name(e)}`);
    if (r.height < 44 || r.width < 44) out.push(`too small to tap (${Math.round(r.width)}x${Math.round(r.height)}): ${name(e)}`);
  }
  for (const e of root.querySelectorAll('b,p,h1,h2,li,.btn,.side,.av>span:last-of-type,.pick button,.list li>span:not(.av)')) {
    if (!e.offsetWidth) continue;
    const st = getComputedStyle(e);
    if (e.scrollWidth > e.clientWidth + 2 && st.display !== 'inline' && st.overflow !== 'hidden') out.push(`text overflows: ${name(e)}`);
    if (st.textOverflow === 'ellipsis' && e.scrollWidth > e.clientWidth + 1) out.push(`name cut: ${name(e)}`);
  }
  for (const e of root.querySelectorAll('.side,.hold,.chat,.undo,.sheet,.bomb')) if (e.scrollHeight > e.clientHeight + 2) out.push(`content cut off: ${name(e)}`);
  for (const e of root.querySelectorAll('.t1')) { const p = e.getBoundingClientRect(), q = e.parentNode.getBoundingClientRect(); if (p.height > q.height + 1 || p.width > q.width + 1) out.push(`text does not fit its shape: ${name(e)}`); }
  const title = root.querySelector('#app.play .top .t'), next = title && title.nextElementSibling; if (next && title.scrollWidth > title.clientWidth + 2) out.push('title does not fit');
  const boxes = [...root.querySelectorAll('.body>*,.foot>*,.grid>*')].filter((e) => e.offsetHeight);
  for (const a of boxes) for (const b of boxes) {
    if (a === b || a.parentNode !== b.parentNode || a.compareDocumentPosition(b) !== 4) continue;
    const p = a.getBoundingClientRect(), q = b.getBoundingClientRect();
    if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 3 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`overlap: ${name(a)} / ${name(b)}`);
  }
  return [...new Set(out)];
});

async function room(browser, url, names, size) {
  const ps = [];
  const shot = async (p, n) => { await still(p); await snap(p, { path: path.join(OUT, `game-${n}.png`) }); for (const x of await inspect(p)) bad(`game ${n}`, x); };
  const wait = async (p, f, a, why) => { try { await p.waitForFunction(f, a, { timeout: 10000, polling: 20 }); } catch { throw Error(`timed out: ${why}`); } };
  const all = (f, a, why) => Promise.all(ps.map((p) => wait(p, f, a, why)));
  let code = '';
  for (const n of names) {
    const p = await (await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
    p.on('pageerror', (e) => bad('game', `script error ${e.message}`));
    await p.goto(url + '/' + (code && '#r=' + code));
    await p.fill('#name', n);
    await p.tap(code ? 'form button' : '[data-act=create]');
    await wait(p, () => L.mode === 'room', null, `${n} enters the room`);
    ps.push(p); code ||= (await p.innerText('.code')).trim();
  }
  await all((k) => people().length === k, names.length, 'everyone is listed');
  // tap on one phone, then every phone must catch up; a phone draws an update one frame after it arrives
  const tap = async (p, sel, nth = 0) => { const v = await ps[0].evaluate(() => S.v); await p.locator(sel).nth(nth).tap(); await all((v) => S.v > v, v, `everyone sees the tap on ${sel}`); await Promise.all(ps.map((p) => p.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)))))); };
  const close = async () => { await ps[0].evaluate(async () => { for (const k of Object.keys(P)) await room.pub('p/' + k, null); await room.pub('s', null); }).catch(() => {}); await ps[0].waitForTimeout(200); };
  return { ps, tap, all, wait, shot, close };
}
const who = (h, f, names) => h.evaluate(f).then((n) => names.indexOf(n));
const secretHold = async (r, p, n) => { const b = await p.locator('#hold').boundingBox(); await p.mouse.move(b.x + 40, b.y + 40); await p.mouse.down(); await p.waitForTimeout(80); const t = await p.locator('#hold').innerText(); await r.shot(p, n); await p.mouse.up(); await p.waitForTimeout(80); if ((await p.locator('#hold').innerText()) === t) bad(n, 'secret stays visible after letting go'); return t; };

/* 你說我猜 and 猜歌: nothing can be read before 開始, and only the performer has that button. */
const startTurn = async (r, p, t) => { for (const q of r.ps) if ((await q.locator('#hold').count()) || (await q.locator('[data-act=start]').count()) !== +(q === p)) bad(t, 'the question or 開始 is offered before the turn starts'); await r.shot(p, `${t}-before-start`); await r.tap(p, '[data-act=start]'); };

/* Marks per loss: 1 is fixed, so counts can be asserted; it is also the default. */
const fixed = async (r, x) => { const h = r.ps[0]; await h.tap('[data-act=menu]'); await r.shot(h, `menu-max${x}`); await h.tap(`[data-act=max][data-v="${x}"]`); await r.all((x) => S.max === x, x, 'setting'); await h.tap('dialog [data-act=close]'); };

/* Ten games picked and played only by tapping, shared by two rooms to save time. Everyone drinks a different amount per loss. */
const ORDER = ['ban', 'vote', 'hum', 'same', 'chain', 'taboo', 'spy', 'ito', 'truth', 'know'], AMOUNT = { 阿明: 1, 小美: 2, 大寶: 0.5, Kevin: 1 };
const sips = (x) => (x === 0.5 ? '半口' : `${Math.floor(x)} 口${x % 1 ? '半' : ''}`);
async function walk(browser, url, from, to) {
  const names = ['阿明', '小美', '大寶', 'Kevin'], r = await room(browser, url, names, { width: 390, height: 664 }), { ps, tap, all, shot } = r, h = ps[0];
  try {
    if (from === 1) await shot(h, '02-lobby'); if (!(await h.locator('.join .qr').count())) console.log('  · no room QR: this address is too long for it'); const total = {}; for (const i of [1, 2]) await ps[i].tap(`[data-act=amt][data-v="${AMOUNT[names[i]]}"]`); await all(() => /兩口/.test(document.querySelector('.grid').innerText) && /半口/.test(document.querySelector('.grid').innerText), null, 'amounts show on every phone'); if (from === 1) await shot(h, '02-lobby-amounts'); await tap(h, '[data-act=begin]'); if ((await h.evaluate(() => S.max)) !== 1) bad('setting', 'a loss is not one sip by default'); await fixed(r, from === 1 ? 1 : 3);
    for (let leg = from; leg <= to; leg++) {
      const id = String(leg + 2).padStart(2, '0');
      await all((l) => S.view === 'board' && S.stop === l && !S.alt, leg - from, `pick game ${leg}`); if (leg < 3) await shot(h, `${id}-leg${leg}-pick`);
      if (leg === from) { await tap(ps[1], '[data-act=pick][data-v=dice]'); await tap(ps[2], '[data-act=back]'); await h.waitForSelector('.pick'); }
      await tap(ps[3], `[data-act=pick][data-v=${ORDER[leg - 1]}]`); await h.waitForSelector('.sheet'); await shot(h, `${id}-leg${leg}-rules`);
      await tap(ps[leg % 4], '[data-act=go]');
      const t = await h.evaluate(() => typeAt(S));
      if (t === 'ban' || t === 'task') {
        const words = []; if (leg < 4) for (const p of ps) words.push(await secretHold(r, p, `${id}-leg${leg}-secret-${names[ps.indexOf(p)]}`));
        if (t === 'ban' && words.length) words.forEach((w, i) => { if (w.includes(names[i])) bad('禁語', `${names[i]} can read their own word`); });
        for (let i = 0; i < 3; i++) await tap(ps[i], t === 'ban' ? '.grid [data-act=caught]' : '[data-act=did]', t === 'ban' ? i : 0);
        await tap(ps[1], '[data-act=topic]'); await tap(ps[3], '[data-act=undo]');
      } else if (t === 'spy') {
        const words = []; for (const p of ps) words.push(await secretHold(r, p, `${id}-spy-word-${names[ps.indexOf(p)]}`));
        const odd = words.findIndex((w) => words.filter((x) => x === w).length === 1);
        if (new Set(words).size !== 2 || odd < 0) bad('誰是臥底', `words were ${words}`);
        // no turn buttons: a wrong accusation can be undone, the right one ends it
        const face = (p, n) => p.locator('.grid [data-act=accuse]').filter({ hasText: n }), wrong = names[(odd + 1) % 4];
        await face(ps[1], wrong).tap(); await all((n) => S.g.out.includes(n), wrong, 'wrong accusation'); await shot(h, `${id}-spy-wrong`); await tap(ps[0], '[data-act=undo]');
        if (await h.evaluate(() => S.g.out.length || Object.values(S.miss).some((n) => n))) bad('誰是臥底', 'undo left the accusation standing');
        await face(ps[2], names[odd]).tap(); await all(() => S.g.over, null, 'spy caught'); if (await h.evaluate(() => S.g.win)) bad('誰是臥底', 'the right accusation did not end the game'); await shot(h, `${id}-spy-caught`);
      } else if (t === 'vote') {
        await shot(h, `${id}-leg${leg}-question`);
        for (let q = 0; q < 3; q++) {
          const before = await h.evaluate(() => [S.round, Object.values(S.miss).reduce((a, b) => a + b, 0)]);
          const face = ps[q].locator('.grid [data-act=point]').nth(q % 2); const at = await face.boundingBox(), x = at.x + at.width / 2, y = at.y + at.height / 3;
          // by position: a second locator tap waits for the page and can land after the 500 ms the game guards
          const t0 = Date.now(); await ps[q].touchscreen.tap(x, y); await ps[q].touchscreen.tap(x, y); const gap = Date.now() - t0;
          await all((n) => S.round === n, before[0] + 1, 'one tap moves on').catch(async (e) => { throw Error(`${e.message}; both taps took ${gap} ms, round went from ${before[0]} to ${await h.evaluate(() => S.round)}`); });
          if (process.env.GAPS) console.log(`  · double tap took ${gap} ms`); await h.waitForTimeout(550);
          if ((await h.evaluate(() => Object.values(S.miss).reduce((a, b) => a + b, 0))) !== before[1] + 1) bad('誰最可能', 'a double tap was counted twice');
        }
        await tap(ps[3], '[data-act=undo]'); await shot(h, `${id}-leg${leg}-play`);
      } else if (t === 'same') {
        await shot(h, `${id}-leg${leg}-question`);
        for (let q = 0; q < 2; q++) { for (const i of [q, 3]) await tap(ps[i], '.grid [data-act=tag]', i); await tap(ps[2], '[data-act=skipq]'); }
        const miss = await h.evaluate(() => S.cast.map((n) => S.miss[n] || 0)); if (miss.join() !== '1,1,0,2') bad('心有靈犀', `marks were ${miss}`);
      } else if (t === 'know') {
        for (let i = 0; i < 3; i++) {
          const [title, card] = [await h.innerText('.say'), await h.innerText('.chat')], b = names.find((n) => title.includes(n)), a = names.find((n) => card.includes(n + ' 說了算'));
          if (!a || !b || a === b || /\{t\}/.test(card)) bad('熟不熟', `bad pairing: ${title} / ${card}`);
          if (!i) { await tap(ps[2], '[data-act=other]'); if ((await h.innerText('.chat')) === card) bad('熟不熟', 'skip shows the same question'); }
          await tap(ps[i], i ? '[data-act=dunno]' : '[data-act=knew]');
        }
        await tap(ps[3], '[data-act=undo]');
      } else if (t === 'ito') {
        const nums = []; for (const p of ps) nums.push(+(await secretHold(r, p, `${id}-ito-number-${names[ps.indexOf(p)]}`))); if (new Set(nums).size !== 4 || nums.some((n) => !(n >= 1 && n <= 100))) bad('默契數字', `numbers were ${nums}`);
        await tap(ps[1], '[data-act=reveal]'); await tap(ps[2], '[data-act=loser]', 0);
      } else if (t === 'taboo' || t === 'hum') {
        for (let q = 0; q < 2; q++) { const star = names.indexOf(await h.evaluate(() => star(S))), other = ps[(star + 1) % 4]; await startTurn(r, ps[star], t); if (!q) await shot(other, `${id}-${t}-guess`);
          const left = await Promise.all(ps.map(async (p) => +(await p.innerText('#left')).replace(/\D/g, ''))); if (left.some((x) => x < 20 || x > 30) || Math.max(...left) - Math.min(...left) > 2) bad(t, `phones count ${left}`);
          if (!q) { await other.evaluate(() => { S.g.at -= 31000; }); await r.wait(other, () => document.querySelector('#left').textContent === '時間到', null, 'time is up'); await shot(other, `${id}-${t}-timeup`); }
          const holds = await Promise.all(ps.map((p) => p.locator('#hold').count())); if (holds.some((n, i) => n !== +(i === star))) bad(t, 'the secret is offered to the wrong phone'); const told = await secretHold(r, ps[star], `${id}-${t}-secret${q}`); if (t === 'hum' && !/^旋律：.+\n歌詞：.+$/.test(told)) bad(t, `the singer is told ${told}`); await tap(ps[q], q ? '[data-act=dunno]' : '[data-act=knew]'); }
      } else if (t === 'truth') {
        const was = await h.innerText('.chat'); await tap(ps[1], '[data-act=other]'); if ((await h.innerText('.chat')) === was) bad('真心話', 'skip shows the same question');
        await tap(ps[2], '[data-act=knew]'); await tap(ps[3], '[data-act=dunno]');
      } else for (let i = 0; i < 3; i++) await tap(ps[i], '.grid [data-act=call]', i % 2);
      if (leg === 5) {
        // a multiplied loss is announced on every phone with the amount that was really added, then gets out of the way
        let x = 1; for (let i = 0; i < 25 && x < 2; i++) { const was = await h.evaluate(() => S.miss[S.cast[2]] || 0); await tap(ps[0], '.grid [data-act=call]', 2); x = await h.evaluate((was) => S.miss[S.cast[2]] - was, was); }
        await Promise.all(ps.slice(0, 2).map((p) => p.waitForSelector('#fx.on.big', { timeout: 4000 }))); await h.waitForTimeout(500);
        const said = await Promise.all(ps.slice(0, 2).map((p) => p.innerText('#fx'))); if (said.some((s) => !s.includes(`+${x}`) || !s.includes(names[2]) || !/雙倍|三倍/.test(s))) bad('multiplier', `added ${x}, phones said ${said}`);
        await snap(h, { path: path.join(OUT, 'game-multiplier.png') }); await h.waitForFunction(() => !document.querySelector('#fx.on'), null, { timeout: 4000 });
      }
      if (!['vote', 'spy'].includes(t)) await shot(h, `${id}-leg${leg}-play`);
      if (t !== 'spy') {
        // counts can be corrected long after the tap, and an open sheet follows other phones
        const was = await h.evaluate(() => S.cast.map((n) => S.miss[n] || 0)); await ps[1].tap('[data-act=marks]'); await ps[2].tap('[data-act=marks]');
        await tap(ps[1], '.adj [data-act=plus]', 3); await tap(ps[1], '.adj [data-act=plus]', 3); await tap(ps[2], '.adj [data-act=minus]', 3);
        await r.wait(ps[1], (x) => document.querySelectorAll('.adj>b')[3].innerText === String(x), was[3] + 1, 'sheet follows'); if (leg < 3) await shot(ps[1], `${id}-marks`);
        for (const p of [ps[1], ps[2]]) await p.tap('dialog [data-act=close]');
        const now = await h.evaluate(() => S.cast.map((n) => S.miss[n] || 0)); if (now.join() !== [was[0], was[1], was[2], was[3] + 1].join()) bad(t, `counts ${was} became ${now}`);
      }
      await tap(ps[(leg + 1) % 4], '[data-act=finish]'); await all(() => S.view === 'result', null, 'result');
      // what each person drinks is their marks times the amount they set; every phone must say the same
      const due = async () => { const d = await h.evaluate(() => S.drink); return names.filter((n) => d[n]).map((n) => [n, d[n] * AMOUNT[n], d[n]]).sort((a, b) => b[1] - a[1]); };
      const says = async (p) => (await p.locator('.shares li').evaluateAll((l) => l.map((e) => [e.children[1].textContent, e.children[2].textContent, e.children[3].textContent].join(' ')))).sort().join(), check = async () => { const want = await due(), text = want.map(([n, x, k]) => `${n} ${k} 次 ${sips(x)}`).sort().join(); for (const [i, p] of ps.entries()) { if ((await says(p)) !== text) bad(`leg ${leg}`, `phone ${i + 1} says ${await says(p)}, should be ${text}`); const mine = want.find(([n]) => n === names[i]), head = await p.innerText('.say'); if (head !== (!want.length ? '沒人輸' : mine ? `你喝 ${sips(mine[1])}` : '你不用喝')) bad(`leg ${leg}`, `${names[i]} is told ${head}`); } return want; }; await check();
      await shot(h, `${id}-leg${leg}-result`);
      if (leg === 1) { await tap(h, '[data-act=resume]'); await tap(h, '[data-act=finish]'); await ps[3].reload(); await r.wait(ps[3], () => S.view === 'result', null, 'rejoin after reload'); ok('reload returns to the same screen'); }
      const owed = await h.evaluate(() => S.cast.filter((n) => (S.drink[n] || 0) !== (S.miss[n] || 0))); if (owed.length) bad(`leg ${leg}`, `${owed} do not drink what was marked`);
      if (leg === 2) { const was = await h.evaluate(() => S.drink[S.cast[3]] || 0); await h.tap('[data-act=marks]'); await tap(h, '.adj [data-act=plus]', 3); await shot(h, 'result-marks'); await h.tap('dialog [data-act=close]'); if ((await ps[1].evaluate(() => S.drink[S.cast[3]])) !== was + 1) bad('result', 'sips did not change'); }
      for (const [n, x] of await check()) total[n] = (total[n] || 0) + x; if (leg === 4) { await fixed(r, 3); }
      await tap(h, '[data-act=next]');
      if (leg === 1) { await h.tap('[data-act=menu]'); await shot(h, 'menu'); await h.tap('[data-act=close]'); await h.tap('[data-act=menu]'); await h.tap('[data-act=crew]'); await shot(h, 'menu-crew'); await h.evaluate(() => dlg.close()); }
    }
    await tap(ps[1], '[data-act=end]'); await all(() => S.view === 'end', null, 'end'); const told = await h.evaluate(() => S.tally), list = await h.innerText('.list'); for (const n of names) { if ((told[n] || 0) !== (total[n] || 0)) bad('end', `${n} has ${told[n]}, results added up to ${total[n]}`); if (!list.replace(/\s+/g, ' ').includes(`${n} 喝了 ${sips(total[n] || 0)}`)) bad('end', `${n} should read ${sips(total[n] || 0)}: ${list}`); }
    const vague = await h.evaluate(() => CHAT.map((_, i) => topicAt({ ...S, chat: i })).filter((c) => !S.cast.some((n) => c.tag.includes(n)) || /他/.test(c.text)).map((c) => c.tag + c.text)); if (vague.length) bad('topics', `nobody is named in: ${vague}`); await shot(h, `99-end-${to}`); await tap(ps[2], '[data-act=extra]'); await all(() => S.view === 'board' && !S.alt, null, '還早，繼續玩'); ok(`games ${from} to ${to} played by tapping; four phones agreed on every amount`);
  } finally { await r.close(); }
}
/* Every game that is not on the route, on a short phone with long names. */
async function extras(browser, url, list) {
  const names = ['陳大明先生', 'Christine', '小', '王小美美'], r = await room(browser, url, names, { width: 375, height: 580 }), { ps, tap, all, shot } = r, h = ps[0];
  try {
    await tap(h, '[data-act=begin]'); await fixed(r, 1);
    for (const t of list) {
      await tap(h, `[data-act=pick][data-v=${t}]`); await all((t) => S.alt === t, t, t);
      await shot(h, `x-${t}-rules`); await tap(h, '[data-act=go]'); await shot(h, `x-${t}-start`);
      if (t === 'cans') {
        const turn = () => h.evaluate(() => cur(S)).then((n) => names.indexOf(n)), idle = (i) => ps[(i + 1) % 4], first = await turn(); await shot(idle(first), 'x-cans-waiting');
        await tap(idle(first), '[data-act=skipcan]'); if ((await turn()) === first) bad(t, 'an absent player cannot be skipped');
        while (!(await h.evaluate(() => S.g.over))) { const i = await turn(), free = await Promise.all(ps.map((p) => p.locator('.can:not(:disabled)').count())); if (free.some((n, k) => !!n !== (k === i))) bad(t, `cans that can be opened: ${free}, but it is the turn of ${names[i]}`); await tap(ps[i], '.can:not(:disabled)'); }
      }
      else if (t === 'ito') {
        for (let q = 0; q < 2; q++) {
          const nums = []; for (const p of ps) nums.push(+(await secretHold(r, p, `x-ito-number${q}-${ps.indexOf(p)}`)));
          if (new Set(nums).size !== 4 || nums.some((n) => !(n >= 1 && n <= 100))) bad(t, `numbers were ${nums}`);
          await tap(ps[q], '[data-act=reveal]');
          const shown = await h.locator('.cards .num').allInnerTexts(), want = nums.map((n, i) => [n, names[i]]).sort((a, b) => a[0] - b[0]).map(([n, m]) => `${n}${m}`); if (shown.map((x) => x.replace(/\s/g, '')).join() !== want.join()) bad(t, `revealed ${shown}, phones held ${want}`);
          await tap(ps[3], '[data-act=loser]', 0); await tap(ps[1], '[data-act=loser]', 2); await tap(ps[2], '[data-act=loser]', 0); await shot(h, `x-ito-reveal${q}`);
          const sum = await h.evaluate(() => Object.values(S.miss).reduce((a, b) => a + b, 0)); if (sum !== q + 1) bad(t, `one drinker per round gave ${sum} marks after round ${q + 1}`);
          await tap(ps[2], '[data-act=skipq]');
        }
      }
      else if (['truth', 'three', 'sing', 'taboo', 'hum'].includes(t)) {
        for (let q = 0; q < 3; q++) {
          if (t === 'taboo' || t === 'hum') await startTurn(r, ps[names.indexOf(await h.evaluate(() => star(S)))], t);
          const seers = await h.evaluate(() => typeAt(S) === 'sing' ? trio(S).slice(0, 2) : [star(S)]), star = names.indexOf(seers[0]), holds = await Promise.all(ps.map((p) => p.locator('#hold').count()));
          if (['sing', 'taboo', 'hum'].includes(t)) { if (holds.some((n, i) => n !== +seers.includes(names[i]))) bad(t, 'the secret is offered to the wrong phone'); const a = await secretHold(r, ps[star], `x-${t}-secret${q}`); await tap(ps[star], '[data-act=other]'); if (a === (await secretHold(r, ps[star], `x-${t}-secret${q}b`))) bad(t, 'skip keeps the same secret'); }
          else { const a = await h.innerText('.chat'); await tap(ps[q], '[data-act=other]'); if (a === (await h.innerText('.chat'))) bad(t, 'skip keeps the same question'); }
          if (t === 'sing' && q) for (const p of ps) await shot(p, `x-sing-${q}-${names[ps.indexOf(p)]}`);
          if (t === 'sing' && q === 2) { const before = await h.evaluate(() => JSON.stringify(S.miss)); await tap(ps[0], '[data-act=undo]').catch(() => bad(t, 'no undo')); if (!(await h.evaluate(() => Object.values(S.miss).every((n) => n === 0)))) bad(t, `undo left marks, before ${before}`); }
          await tap(ps[(q + 1) % 4], q ? '[data-act=dunno]' : '[data-act=knew]');
        }
        if (t !== 'sing') { await shot(h, `x-${t}-play`); await tap(ps[2], '[data-act=undo]'); }
      } else if (t === 'task' || t === 'seven') {
        for (let i = 0; i < 3; i++) await tap(ps[i], t === 'task' ? '[data-act=did]' : '.grid [data-act=call]', t === 'task' ? 0 : i); await tap(ps[3], '[data-act=undo]');
        const sum = await h.evaluate(() => Object.values(S.miss).reduce((a, b) => a + b, 0)); if (sum !== 2) bad(t, `three marks and one undo gave ${sum}`);
      } else if (t === 'laugh') {
        for (const i of [0, 1, 0]) await tap(ps[i], '.grid [data-act=laugh]', i); await tap(ps[2], '[data-act=undo]'); await tap(ps[3], '[data-act=stage]'); await tap(ps[1], '[data-act=stage]');
        const sum = await h.evaluate(() => Object.values(S.miss).reduce((a, b) => a + b, 0)); if (sum !== 3) bad(t, `two laughs and one silent act gave ${sum} marks`);
      } else if (t === 'never') {
        for (let q = 0; q < 2; q++) { await tap(ps[q], '.grid [data-act=tag]', q); await tap(ps[3], '.grid [data-act=tag]', 2); await shot(h, `x-never-${q}`); await tap(ps[q], '[data-act=skipq]'); }
        if ((await h.evaluate(() => S.cast.map((n) => S.miss[n] || 0).join())) !== '1,1,2,0') bad(t, 'marks are wrong');
      } else for (let q = 0; q < 3; q++) {
        await Promise.all(ps.map(async (p, i) => {
          if (t === 'clock') { await p.tap('#clk'); await p.waitForTimeout(150 + i * 90); await p.tap('#clk'); }
          else if (t === 'react') { await p.tap('#lamp'); if (i) await p.waitForFunction(() => lampAt > 0, null, { polling: 20 }); await p.tap('#lamp'); }
          else { await p.tap('[data-act=roll]'); await p.tap('[data-act=roll]'); await p.tap('[data-act=stay]'); }
        }));
        await all(() => ready(answers()), null, t); if (!q) await shot(h, `x-${t}-reveal`); await tap(ps[q], '[data-act=score]');
      }
      if (await h.locator('[data-act=finish]').count()) { await shot(h, `x-${t}-done`); await tap(h, '[data-act=finish]'); }
      await all(() => S.view === 'result', null, 'result'); await tap(h, '[data-act=next]');
    }
    // change game mid-leg: marks start from zero, played games are grey, the dice button picks an unplayed one
    await tap(h, '[data-act=pick][data-v=vote]'); await tap(h, '[data-act=go]');
    await h.tap('[data-act=games]'); await tap(h, '[data-act=pick][data-v=chain]'); await tap(h, '[data-act=go]'); await tap(ps[1], '.grid [data-act=call]', 2);
    await ps[3].tap('[data-act=games]'); await shot(ps[3], `x-picker-${list[0]}`); const grey = await ps[3].locator('.pick .used').count(); if (grey < list.length) bad('picker', `only ${grey} games are grey after ${list.length} were played`);
    const v = await h.evaluate(() => S.v); await ps[3].tap('[data-act=lucky]'); await all((v) => S.v > v && S.view === 'board', v, 'random game'); if (await h.evaluate(() => S.used.includes(typeAt(S)))) bad('picker', 'random gave a game already played');
    await tap(ps[2], '[data-act=go]'); if (await h.evaluate(() => Object.values(S.miss).some((n) => n > 0))) bad('picker', 'marks of the old game are still there after changing');
    ok(`${list.length} spare games finished on a short phone; changing game clears marks and greys played ones`);
  } finally { await r.close(); }
}
async function edges(browser, url) {
  const p = await (await browser.newContext({ viewport: { width: 375, height: 580 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  const shot = async (n) => { await still(p); await snap(p, { path: path.join(OUT, `game-${n}.png`) }); for (const x of await inspect(p)) bad(`game ${n}`, x); };
  await p.goto(url + '/'); await shot('01-home'); await p.tap('[data-act=create]'); await p.waitForTimeout(150); if (!/名字/.test(await p.innerText('#toast'))) bad('home', 'no hint when the name is empty');
  await p.fill('#name', '測試'); await p.fill('#code', 'ZZ99'); await p.tap('form button'); await p.waitForFunction(() => /找不到/.test(document.querySelector('#toast').innerText), null, { timeout: 12000 }); await shot('e-wrong-code'); ok('empty name and wrong room code are explained');
  await p.tap('[data-act=solo]'); if (await p.locator('#toast.on').count()) bad('home', 'old hint stays after changing screen'); for (let i = 1; i <= 12; i++) { await p.fill('#who', '玩家' + i); await p.tap('form button'); if (await p.inputValue('#who')) bad('home', 'the name stays in the box after 加入'); }
  await shot('e-solo-12'); await p.tap('[data-act=begin]');
  // a random loss gives 1..max and undo takes back exactly that
  const roll = await p.evaluate(() => { const s = { ...blank(), seed: 'T', cast: ['a', 'b', 'c'], view: 'play', max: 3, g: { c: { a: 0 } } }, got = {}; for (let i = 0; i < 300; i++) { const was = s.miss.a || 0; mark(s, 'a'); got[s.miss.a - was] = 1; if (i % 2) { DO.undo(s, { n: 'a' }); if (s.miss.a !== was) return 'undo is wrong'; } } return Object.keys(got).join(); });
  if (roll !== '1,2,3') bad('marks', roll);
  await p.tap('[data-act=menu]'); await p.tap('[data-act=max][data-v="1"]'); await p.tap('dialog [data-act=close]'); await shot('e-solo-pick'); await p.tap('[data-act=pick][data-v=ban]'); await shot('e-solo-12-rules'); await p.tap('[data-act=go]');
  // the phone names each holder in turn; nobody sees their own banned thing
  const r = { shot: (_, n) => shot(n) };
  for (let i = 1; i <= 12; i++) {
    if ((await p.innerText('.say')) !== '手機給 玩家' + i) bad('pass', `turn ${i} is announced as ${await p.innerText('.say')}`);
    if (i === 1) await shot('e-solo-12-pass');
    if (i === 1 || i === 12) { const t = await secretHold(r, p, `e-solo-12-peek${i}`); if (t.split('\n').length !== 11 || t.split('\n').some((l) => l.startsWith(`玩家${i}：`))) bad('pass', `玩家${i} sees the wrong list`); }
    await p.tap('[data-act=passed]');
  }
  await shot('e-solo-12-ban'); await p.tap('[data-act=marks]'); await p.waitForTimeout(300); await snap(p, { path: path.join(OUT, 'game-e-solo-12-marks.png') }); await p.tap('dialog [data-act=close]'); await p.locator('.grid button').nth(4).tap(); const again = await secretHold(r, p, 'e-solo-12-new'); if (!/^玩家5：不能/.test(again) || again.includes('\n')) bad('pass', `after a catch the phone shows: ${again}`);
  await p.tap('[data-act=repass]'); if (!/手機給 玩家1$/.test(await p.innerText('.say'))) bad('pass', 'passing again does not restart'); for (let i = 0; i < 12; i++) await p.tap('[data-act=passed]');
  for (let i = 0; i < 12; i++) for (let k = 0; k <= i % 6; k++) await p.locator('.grid button').nth(i).tap(); await p.tap('[data-act=finish]'); await shot('e-solo-12-result'); 
  // on a shared phone amounts are changed from the menu, also on the result screen
  await p.tap('[data-act=menu]'); await p.tap('dialog [data-act=folks]'); await shot('e-solo-12-folks'); await p.locator('dialog [data-act=who]').nth(11).tap(); await shot('e-solo-12-who'); await p.tap('dialog [data-act=amt][data-v="0"]'); await p.tap('dialog [data-act=close]'); await shot('e-solo-12-soft'); if (!/玩家12\s*6 次\s*6 口無酒精/.test(await p.innerText('.shares'))) bad('result', `無酒精 is not shown: ${await p.innerText('.shares')}`); const big = await p.evaluate(() => Object.values(S.drink)); if (big.length !== 12) bad('result', `marks were ${big}`);
  for (const t of ['spy', 'task', 'ito']) {
    await p.tap('[data-act=next]'); await p.tap(`[data-act=pick][data-v=${t}]`); await p.tap('[data-act=go]');
    if ((await p.innerText('.say')) !== '手機給 玩家1') bad(t, 'does not start by passing the phone'); await shot(`e-solo-${t}-pass`);
    for (let i = 0; i < 12; i++) await p.tap('[data-act=passed]'); await shot(`e-solo-${t}`);
    if (t === 'task') { await p.locator('.grid button').nth(3).tap(); await p.tap('[data-act=undo]'); if (await p.evaluate(() => Object.values(S.miss).some((n) => n))) bad(t, 'undo left a mark'); await p.tap('[data-act=skipq]'); if ((await p.innerText('.say')) !== '手機給 玩家1') bad(t, 'new missions are not passed round'); for (let i = 0; i < 12; i++) await p.tap('[data-act=passed]'); }
    if (t !== 'ito') await p.tap('[data-act=finish]');
    else { await p.tap('[data-act=reveal]'); await p.locator('[data-act=loser]').nth(1).tap(); await shot('e-solo-ito-reveal'); await p.tap('[data-act=skipq]'); if ((await p.innerText('.say')) !== '手機給 玩家1') bad(t, 'the next round does not pass the phone'); }
  }
  // playing a game again continues its deck: nothing repeats until every question has been used
  const repeats = await p.evaluate(() => { const out = []; let s = { ...blank(), seed: 'TEST', cast: ['a', 'b', 'c'], view: 'board' };
    const asked = {}, deck = { vote: VOTE, same: SAME, know: KNOW, taboo: TABOO }; for (let k = 0; k < 12; k++) for (const t of Object.keys(deck)) { s.alt = t; s.re++; setup(s); for (let i = 0; i < 2; i++) { const q = String(nth(s, deck[t], s.round + (s.g.skip || 0))), l = asked[t] = asked[t] || []; if (l.length < deck[t].length && l.includes(q)) out.push(t + ' ' + q); l.push(q); if (!i) s.round++; } } return out; });
  if (repeats.length) bad('questions', `repeat too early: ${repeats.slice(0, 3)}`);
  // games decided by pointing or shouting never ask to pass the phone
  for (const t of ['vote', 'same', 'never']) {
    await p.tap('[data-act=games]'); await p.tap(`[data-act=pick][data-v=${t}]`); await p.tap('[data-act=go]');
    if (/手機給/.test(await p.innerText('.body'))) bad(t, 'still passes the phone round');
    const sum = () => p.evaluate(() => Object.values(S.miss).reduce((a, b) => a + b, 0)), n = await sum(), want = t === 'vote' ? 1 : 2;
    for (let i = 0; i < want; i++) await p.locator('.grid button').nth(i + 1).tap();
    if ((await sum()) !== n + want) bad(t, `marks went from ${n} to ${await sum()}`); await shot(`e-solo-${t}`);
    const r0 = await p.evaluate(() => S.round); await p.tap('[data-act=skipq]'); if ((await p.evaluate(() => S.round)) !== r0 + 1) bad(t, 'no next question');
  }
  ok('one-phone mode works with 12 players; the phone names who looks next');
}
/* The buttons beside the games: invite, remove, amounts, sound, leave, and the ways to go on. */
async function controls(browser, url) {
  const names = ['阿明', '小美', '大寶', 'Kevin'], size = { width: 390, height: 664 }, r = await room(browser, url, names, size), { ps, tap, all, shot, wait } = r, h = ps[0];
  const menu = async (p, a) => { await p.tap('[data-act=menu]'); await p.tap(`dialog [data-act=${a}]`); }, shut = (p) => p.tap('dialog [data-act=close]');
  const play = async (t) => { if (await h.evaluate(() => S.view === 'play')) await h.tap('[data-act=games]'); else if (await h.evaluate(() => !!S.alt)) await tap(h, '[data-act=back]'); await tap(h, `[data-act=pick][data-v=${t}]`); await tap(h, '[data-act=go]'); };
  try {
    await ps[3].tap('[data-act=amt][data-v="0"]'); await all(() => [...document.querySelectorAll('.grid .av')].some((e) => /Kevin\s*無酒/.test(e.innerText)), null, '無酒精 shows on every phone'); await shot(h, 'c-soft');
    // removing is for a phone that is gone; it takes two taps
    await ps[2].context().close(); ps.splice(2, 1);
    const gone = h.locator('.grid [data-act=kick]').filter({ hasText: '大寶' }); await gone.tap(); await shot(h, 'c-kick-confirm'); if (!(await gone.count())) bad('kick', 'one tap already removes a friend');
    await gone.tap(); await all(() => !document.querySelector('.grid').innerText.includes('大寶'), null, 'removed on every phone');
    // the system share sheet is outside the page, so only that is replaced; a new phone then joins with the shared link
    await h.evaluate(() => Object.defineProperty(navigator, 'share', { configurable: true, value: async (d) => { window.shared = d; } })); await h.tap('[data-act=share]');
    const link = await h.evaluate(() => window.shared && window.shared.url); if (!link) throw Error('share gives no link');
    const p = await (await browser.newContext({ viewport: size, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage(); p.on('pageerror', (e) => bad('game', `script error ${e.message}`));
    await p.goto(link); await p.fill('#name', '小華'); await p.tap('form button'); await wait(p, () => L.mode === 'room', null, 'joins with the shared link'); ps.push(p); await all(() => people().length === 4, null, 'the new friend is listed');
    await tap(h, '[data-act=begin]');
    const sound = () => h.locator('dialog [data-act=mute]').getAttribute('aria-pressed'); await menu(h, 'mute'); if ((await sound()) !== 'false') bad('mute', 'the switch does not turn off');
    await h.reload(); await wait(h, () => L.mode === 'room' && S.view === 'board' && room.up, null, 'back and connected after reload'); await h.tap('[data-act=menu]'); if ((await sound()) !== 'false') bad('mute', 'sound is on again after a reload'); await shut(h);
    await play('task'); await tap(ps[1], '[data-act=busted]'); await all(() => [...document.querySelectorAll('.grid .av')].some((e) => /小美\s*1/.test(e.innerText)), null, '我被抓包 marks the player who pressed it'); await shot(h, 'c-busted');
    await play('spy'); const odd = await h.evaluate(() => spyInfo(S).who); await tap(ps[1], `[data-act=accuse][data-v="${odd}"]`); await tap(ps[2], '[data-act=respy]');
    await all(() => !S.g.over && document.querySelector('#hold'), null, 'a new round of 誰是臥底'); await shot(h, 'c-respy');
    await play('clock'); await h.tap('#clk'); await h.waitForTimeout(200); await h.tap('#clk'); await h.waitForSelector('[data-act=force]'); await shot(h, 'c-force-waiting'); await tap(h, '[data-act=force]');
    await all(() => document.querySelectorAll('.body .list li').length === 1, null, '不等了 shows the answers so far'); await shot(ps[1], 'c-force');
    await play('chain'); for (const n of ['Kevin', '小美']) await tap(h, `.grid [data-act=call][data-v="${n}"]`); await tap(h, '[data-act=finish]');
    await all(() => /Kevin\s*1 次\s*1 口無酒精/.test(document.querySelector('.shares').innerText) && /小美\s*1 次\s*1 口(?!無)/.test(document.querySelector('.shares').innerText), null, '無酒精 is named on the result'); await shot(ps[2], 'c-soft-result');
    // right after a reload the amounts of the others must already be right
    await ps[1].reload(); await wait(ps[1], () => S.view === 'result' && document.querySelector('.shares'), null, 'result after reload'); if (!/Kevin\s*1 次\s*1 口無酒精/.test(await ps[1].innerText('.shares'))) bad('amounts', 'wrong just after a reload'); await wait(ps[1], () => room.up, null, 'connected again');
    // changing your own amount in the menu changes the result on every phone
    await menu(ps[1], 'amt][data-v="2"'); await shot(ps[1], 'c-amount'); await shut(ps[1]); await all(() => /小美\s*1 次\s*2 口/.test(document.querySelector('.shares').innerText), null, 'a new amount reaches every phone');
    await tap(h, '[data-act=next]'); await tap(ps[1], '[data-act=end]'); await all(() => S.view === 'end' && /Kevin\s*無酒精/.test(document.querySelector('.list').innerText), null, 'end'); await tap(ps[1], '[data-act=extra]'); await all(() => S.view === 'board', null, '還早，繼續玩');
    const first = await h.evaluate(() => S.v); await h.tap('[data-act=lucky]'); await all((v) => S.v > v && !!S.alt, first, '隨機選一個'); await shot(h, 'c-lucky');
    const out = ps.pop(); await menu(out, 'leave'); if (await out.locator('#name').count()) bad('leave', 'one tap already leaves'); await out.tap('dialog [data-act=leave]'); await out.waitForSelector('#name'); await all(() => people().length === 3, null, 'the others see who left');
    // one phone: a face opens that person's amount, and removes them
    await out.tap('[data-act=solo]'); for (const n of ['甲', '乙', '丙', '丁']) { await out.fill('#who', n); await out.tap('form button'); }
    const face = out.locator('.grid [data-act=who]').filter({ hasText: '丁' }); await face.tap(); await shot(out, 'c-solo-who'); await out.tap('dialog [data-act=amt][data-v="0"]'); await shut(out); if (!/無酒/.test(await face.innerText())) bad('solo', 'the amount is not shown'); await shot(out, 'c-solo-soft'); await face.tap(); await out.tap('dialog [data-act=del]'); if (await face.count()) bad('solo', 'remove does not remove'); await out.tap('[data-act=leave]'); await out.waitForSelector('#name');
    ok('invite link, remove, amounts, 無酒精, sound, 不等了, random pick, ending and leaving all work');
  } finally { await r.close(); }
}
/* Rooms are independent, so they run at once, two or three per Chrome: all in one Chrome makes screenshots time out. */
async function game(chrome) {
  const s = LIVE ? { url: LIVE, stop() {} } : await serve(path.join(ROOT, 'game'));
  const run = async (b, n, f) => { const t0 = Date.now(); try { await f(b, s.url); } catch (e) { bad(n, e.message.split('\n')[0]); console.log(e.stack.replace(/^/gm, '    ')); } console.log(`  · ${n} took ${Math.round((Date.now() - t0) / 1000)} s`); };
  const spare = (b, l) => run(b, `spare games ${l[0]}..${l.at(-1)}`, (b, u) => extras(b, u, l)), legs = (b, x, y) => run(b, `games ${x}-${y}`, (b, u) => walk(b, u, x, y));
  try {
    const [a, b, c] = await Promise.all([chrome(), chrome(), chrome()]);
    await Promise.all([legs(a, 1, 5), spare(a, ['cans', 'ito', 'never', 'truth']), legs(b, 6, 10), spare(b, ['clock', 'react', 'dice', 'sing']), run(b, 'edges', edges), spare(c, ['task', 'seven', 'laugh', 'three', 'taboo', 'hum']), run(c, 'controls', controls)]);
  } finally { s.stop(); }
}
async function deck(chrome) {
  if (!LIVE) execFileSync('pnpm', ['build'], { cwd: ROOT, stdio: 'pipe' });
  const s = LIVE ? { url: LIVE + '/deck', stop() {} } : await serve(path.join(ROOT, 'dist'));
  try {
    const src = readFileSync(path.join(ROOT, 'slides/nye-drink-run/index.tsx'), 'utf8'), last = +src.match(/const LAST = (\d+)/)[1] + 1, jobs = Array.from({ length: last }, (_, i) => i + 1);
    const browser = await chrome();
    await Promise.all([0, 1, 2].map(async () => { for (let n; (n = jobs.shift()); ) {
      const p = await browser.newPage({ viewport: { width: 1920, height: 1080 } }); p.on('pageerror', (e) => bad(`deck ${n}`, `script error ${e.message}`));
      await p.goto(`${s.url}/s/nye-drink-run?p=${n}`); await p.waitForTimeout(900); await p.keyboard.press('f'); await p.waitForTimeout(n === last ? 7500 : 4300);
      await snap(p, { path: path.join(OUT, `deck-${String(n).padStart(2, '0')}.png`) }); await p.close(); } }));
    ok(`${last} pages captured`);
  } finally { s.stop(); }
}
/* Contact sheets, so every screenshot can be looked at in a few reads. */
async function sheets(browser) {
  const all = readdirSync(OUT).filter((f) => /^(game|deck)-.*\.png$/.test(f)).sort(), p = await browser.newPage({ viewport: { width: 1840, height: 900 } });
  for (const [kind, per, w] of [['deck', 9, 600], ['game', 21, 250]]) {
    const l = all.filter((f) => f.startsWith(kind));
    for (let i = 0; i < l.length; i += per) {
      const html = path.join(OUT, 'sheet.html');
      writeFileSync(html, `<meta charset="utf-8"><body style="margin:8px;display:flex;flex-wrap:wrap;gap:10px;background:#888;font:14px sans-serif">${l.slice(i, i + per).map((f) => `<div style="width:${w}px"><div>${f.slice(5, -4)}</div><img width="${w}" src="${encodeURIComponent(f)}"></div>`).join('')}`);
      await p.goto(pathToFileURL(html).href); await snap(p, { path: path.join(OUT, `sheet-${kind}-${i / per + 1}.png`), fullPage: true }); rmSync(html);
    }
  }
  await p.close();
}
async function doctor() {
  for (const f of ['game/index.html', 'slides/nye-drink-run/index.tsx']) existsSync(path.join(ROOT, f)) ? ok(f) : bad('doctor', `${f} is missing`);
  existsSync(CHROME) ? ok('Google Chrome') : bad('doctor', `no Chrome at ${CHROME}; set CHROME`);
  const up = await new Promise((r) => { const w = new WebSocket('wss://public.cloud.shiftr.io/mqtt', 'mqtt'); const t = setTimeout(() => r(false), 6000); w.onopen = () => { clearTimeout(t); w.close(); r(true); }; w.onerror = () => { clearTimeout(t); r(false); }; });
  up ? ok('room relay answers') : bad('doctor', 'room relay unreachable; rooms cannot be tested on this network');
  const live = await fetch('https://chrouos.github.io/pass-and-draw/?' + Date.now()).then((r) => r.text()).catch(() => '');
  console.log(live === readFileSync(path.join(ROOT, 'game/index.html'), 'utf8') ? '  · published game = this checkout' : '  · published game differs from this checkout');
}

if (!['doctor', 'game', 'deck', 'all'].includes(cmd)) { console.error('usage: verify.mjs <doctor|game|deck|all> [--live]'); process.exit(2); }
await doctor();
if (cmd !== 'doctor' && !problems.length) {
  mkdirSync(OUT, { recursive: true });
  const { chromium } = playwright(), opened = [], chrome = async () => { const b = await chromium.launch({ executablePath: CHROME, args: process.platform === 'darwin' ? ['--use-angle=metal'] : [] }); opened.push(b); return shareFonts(b); };
  try { await Promise.all([cmd !== 'deck' && game(chrome), cmd === 'deck' && deck(chrome)]); await sheets(opened[0]); } catch (e) { bad(cmd, e.message.split('\n')[0]); } finally { await Promise.all(opened.map((b) => b.close())); }
  writeFileSync(path.join(OUT, 'report.txt'), [`target ${LIVE || 'this checkout'}`, ...notes.map((n) => 'ok   ' + n), ...problems.map((n) => 'FAIL ' + n)].join('\n') + '\n');
  console.log('evidence', OUT);
}
console.log(problems.length ? `${problems.length} problems` : 'no problems found'); process.exit(problems.length ? 1 : 0);
