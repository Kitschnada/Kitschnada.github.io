/* Homepage acceptance on a real, strict static server. */
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const http = require('node:http');
const { spawnSync } = require('node:child_process');
const { chromium } = require('playwright');

const root = path.resolve(__dirname, '..');
const artifacts = process.env.NAV_ARTIFACTS || path.join(root, 'local', 'previews', 'integrated-navigation');
const selected = (process.env.NAV_CHECK || '').toLowerCase();
const passed = [], failures = [];
let origin = process.env.NAV_ORIGIN, browser, server, temporary;
fs.mkdirSync(artifacts, { recursive: true });

async function check(name, run) {
  if (selected && !name.toLowerCase().includes(selected)) return;
  try { await run(); passed.push(name); console.log('PASS ' + name); }
  catch (error) { failures.push({ name, error: error.stack }); console.error('FAIL ' + name + '\n' + error.message); }
}
async function withPage(options, run) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 1000 }, reducedMotion: 'reduce', ...options });
  const page = await context.newPage(), errors = [];
  page.setDefaultTimeout(10000);
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(origin); await page.evaluate(() => document.fonts.ready);
    await run(page); assert.deepEqual(errors, [], 'Unexpected browser errors');
  } finally { await context.close(); }
}
async function noOverflow(page) {
  const dimensions = await page.evaluate(() => ({ viewport: document.documentElement.clientWidth, content: document.documentElement.scrollWidth }));
  assert.ok(dimensions.content <= dimensions.viewport + 1, JSON.stringify(dimensions));
}
async function theme(page, palette) {
  if (await page.getAttribute('html', 'data-theme') !== palette) await page.locator('#theme-toggle').click();
  assert.equal(await page.getAttribute('html', 'data-theme'), palette);
  await page.mouse.move(1, 1);
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
}
async function targets(page, selector) {
  const elements = page.locator(selector);
  const boxes = [];
  for (const element of await elements.all()) {
    const box = await element.boundingBox();
    assert.ok(box && box.width >= 43.99 && box.height >= 43.99, selector + ' target ' + JSON.stringify(box));
    assert.ok(box.x >= -1 && box.x+box.width <= page.viewportSize().width+1, 'Off screen: '+selector);
    for (const b of boxes) {
      const x = Math.min(b.x+b.width,box.x+box.width)-Math.max(b.x,box.x);
      const y = Math.min(b.y+b.height,box.y+box.height)-Math.max(b.y,box.y);
      assert.ok(x <= 1 || y <= 1, 'Overlapping buttons in '+selector);
    }
    boxes.push(box);
  }
  assert.ok(boxes.length, 'No targets for '+selector);
}
const frame = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function shot(page, name, fullPage = false) {
  await page.mouse.move(1, 1);
  await frame(page);
  await page.screenshot({ path: path.join(artifacts, name+'.png'), fullPage, animations: 'disabled' });
}
const focused = locator => locator.evaluate(element => element === document.activeElement);
const routes = ['/home/', '/publications/', '/blogs/', '/portfolio/', '/cv/', '/profile/'];
(async () => {
  if (!origin) {
    temporary = fs.mkdtempSync(path.join(os.tmpdir(), 'navigation-check-'));
    const destination = path.join(temporary, 'site');
    const result = spawnSync('bundle', ['exec', 'jekyll', 'build', '--destination', destination], { cwd: root, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stdout + result.stderr);
    const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css', '.js': 'text/javascript', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png', '.woff2': 'font/woff2' };
    server = http.createServer((req, res) => {
      let pathname;
      try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
      catch (_) { res.writeHead(400); return res.end(); }
      const base = path.resolve(destination, pathname.replace(/^\/+/, ''));
      if (base !== destination && !base.startsWith(destination + path.sep)) { res.writeHead(403); return res.end(); }
      const file = [base, path.join(base, 'index.html')].find(file => fs.existsSync(file) && fs.statSync(file).isFile());
      if (!file) { res.writeHead(404); return res.end('Not found'); }
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream' });
      res.end(fs.readFileSync(file));
    });
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    origin = 'http://127.0.0.1:' + server.address().port;
  }
  browser = await chromium.launch({ headless: true, executablePath: process.env.NAV_CHROMIUM || process.env.GARDEN_CHROMIUM || undefined, args: ['--no-sandbox', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] });

  await check('Six direct header destinations, active states and keyboard search from inner pages', () => withPage({}, async page => {
    const links = page.locator('.garden-nav a');
    assert.deepEqual(await links.evaluateAll(items => items.map(a => new URL(a.href).pathname)), routes);
    await page.locator('#language-toggle').click();
    assert.deepEqual(await links.allInnerTexts(), ['Home','Papers','Articles','Projects','CV','About']);
    for (const route of routes) {
      const [response] = await Promise.all([page.waitForNavigation(), page.locator('.garden-nav [href="'+route+'"]').click()]);
      assert.equal(response.status(), 200, route);
      assert.equal(new URL(page.url()).pathname, route);
      assert.equal(await page.getAttribute('.garden-nav [aria-current]', 'href'), route);
      assert.ok(await page.locator('h1').innerText());
      assert.equal((await page.reload()).status(), 200, 'Clean reload of '+route);
      await page.keyboard.press('Control+k');
      assert.ok(await focused(page.locator('#quick-search')));
      await page.keyboard.press('Escape');
      await page.locator('#quick-nav').waitFor({state:'hidden'});
      await noOverflow(page);
    }
  }));

  await check('Mobile menu, native links, outside tap, Escape and focus return after a search', () => withPage({
    viewport: {width:390,height:844}, isMobile:true, hasTouch:true
  }, async page => {
    const menu = page.locator('.menu-toggle');
    await menu.focus();
    await page.keyboard.press('Enter');
    await targets(page, '.garden-nav a');
    await page.keyboard.press('Tab');
    assert.ok(await focused(page.locator('.garden-nav a').first()));
    await page.keyboard.press('Escape');
    assert.ok(await focused(menu));
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    await menu.tap();
    await page.touchscreen.tap(40,314);
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    await menu.tap();
    await page.locator('.garden-nav a').first().focus();
    await page.keyboard.press('Control+k');
    assert.ok(await focused(page.locator('#quick-search')));
    assert.equal(await menu.getAttribute('aria-expanded'), 'false');
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.matches('.menu-toggle'));
    await menu.tap();
    await page.locator('.garden-nav a[href="/blogs/"]').tap();
    for (const category of ['life','academic','study','sharing']) {
      const url = '/blogs/'+category+'/';
      await page.locator('.blog-index a[href="'+url+'"]').tap();
      await page.waitForURL(origin+url);
      assert.equal(await page.getAttribute('.garden-nav [aria-current]', 'href'), '/blogs/');
    }
  }));

  await check('Mobile homepage defers decorative images and search opens the local project demo', () => withPage({
    viewport:{width:390,height:844}
  },async page => {
    await frame(page);
    const webps = () => page.evaluate(()=>performance.getEntriesByType('resource')
      .filter(item=>item.name.endsWith('.webp')).map(item=>new URL(item.name).pathname));
    assert.deepEqual(await webps(),[]);
    await page.locator('#contact').scrollIntoViewIfNeeded();
    await page.locator('.contact-art').waitFor({state:'visible'});
    await page.locator('.contact-art').evaluate(img=>img.decode());
    assert.deepEqual(await webps(),['/assets/art/tide.webp']);
    await page.keyboard.press('Control+k');
    await page.locator('#quick-search').fill('工单');
    await page.keyboard.press('Enter');
    await page.waitForURL(origin+'/portfolio/#work-media');
    assert.ok(await page.locator('#work-media .ticket').first().isVisible());
  }));

  await check('No JavaScript keeps the poster, publication disclosures, navigation and work links', async () => {
    for (const width of [1440,390,320]) await withPage({javaScriptEnabled:false,viewport:{width,height:844}}, async page => {
      await noOverflow(page);
      await targets(page,'.garden-nav a');
      assert.equal(await page.locator('.work-demo h3 a').count(),3);
      assert.ok(await page.locator('.scene-fallback').evaluate(img => img.complete && img.naturalWidth >= 720));
      assert.equal(await page.locator('.scene-toolbar:visible, .demo-window:visible, .sun-button:visible').count(),0);
      await page.screenshot({path:path.join(artifacts,'fallback-'+width+'.png')});
      await page.locator('.paper-more summary').first().click();
      assert.ok(await page.locator('.paper-more[open] [href="https://arxiv.org/abs/2610.14558"]').isVisible());
      await page.locator('.garden-nav [href="/publications/"]').click();
      await page.waitForURL(origin+'/publications/');
      await targets(page,'.garden-nav a');
    });
  });

  await check('Klein glass, mesh, points, tint, live section and full-window controls', () => withPage({}, async page => {
    const canvas = page.locator('#hero-canvas'), slice = page.locator('[data-slice]'), viewer = page.locator('[data-expand]');
    assert.equal(await page.getAttribute('html','data-motion'),'paused');
    assert.equal(await page.getAttribute('[data-visual-stage]','data-renderer'),'webgl');
    const capture = async () => {
      await page.mouse.move(1,1);
      await frame(page);
      const box = await canvas.boundingBox();
      // Compare central pixels only, independent of controls and the orbit.
      return page.screenshot({clip:{x:box.x+box.width/2-115, y:box.y+box.height/2-115,width:230,height:230}});
    };
    // Compare the rendered pixels, allowing subpixel rounding by the compositor.
    const same = (a,b) => page.evaluate(async urls => {
      async function decode(url) {
        const img = new Image();
        img.src = 'data:image/png;base64,'+url;
        await img.decode();
        const ctx = new OffscreenCanvas(img.width,img.height).getContext('2d');
        ctx.drawImage(img,0,0);
        return ctx.getImageData(0,0,img.width,img.height).data;
      }
      const [a,b] = await Promise.all(urls.map(decode));
      const error = a.reduce((sum,channel,i)=>sum+Math.abs(channel-b[i]),0);
      return error/a.length < .1;
    },[a.toString('base64'),b.toString('base64')]);
    const glass = await capture();
    assert.ok(await same(glass,await capture()), 'Original glass render is stationary');
    assert.equal(await page.getAttribute('html','data-tint'),'cinnabar');
    const sun = page.locator('[data-sun]');
    for (const tint of ['jade','gold','cinnabar']) {
      await sun.click();
      assert.equal(await page.getAttribute('html','data-tint'),tint);
      const actual = await capture();
      assert.equal(await same(glass,actual),tint==='cinnabar','Bottle color '+tint);
    }
    // Reset should bring back the original appearance from either non-red tint.
    for (const [tint,material,reset] of [['jade','mesh','button'],['gold','points','key']]) {
      await sun.click();
      if (tint==='gold') await sun.click();
      assert.equal(await page.getAttribute('html','data-tint'),tint);
      await page.locator('[data-material="'+material+'"]').click();
      await canvas.press('ArrowLeft');
      await slice.click();
      if (reset==='button') await page.locator('[data-scene-reset]').click();
      else await canvas.press('Home');
      assert.equal(await page.getAttribute('html','data-tint'),'cinnabar');
      assert.equal(await page.getAttribute('html','data-motion'),'paused');
      assert.equal(await page.getAttribute('.sculpture','data-mode'),'glass');
      assert.ok(await page.locator('#slice-control').isHidden());
      assert.ok(await same(glass,await capture()),'Original red glass restored via '+reset);
    }
    for (const material of ['mesh','points','glass']) {
      await canvas.press('Enter');
      assert.equal(await page.getAttribute('[data-material][aria-pressed="true"]','data-material'),material);
      assert.equal(await same(glass,await capture()),material==='glass',material);
    }
    await slice.click();
    assert.ok(await focused(page.locator('#cut-plane')));
    const section = await capture();
    assert.ok(!await same(glass,section));
    await page.keyboard.press('PageDown');
    assert.ok(!await same(section,await capture()),'Cut moves when the section slider changes');
    await page.keyboard.press('Escape');
    assert.ok(await focused(slice));
    assert.ok(await same(glass,await capture()));
    await viewer.click();
    assert.ok(await focused(canvas));
    assert.ok(await page.locator('dialog.scene-lightbox[open]').isVisible());
    await page.keyboard.press('Control+k');
    assert.ok(await page.locator('#quick-nav').isHidden(), 'Never stack the two dialogs');
    const enlarged = await capture();
    await page.locator('[data-zoom="1"]').click();
    assert.ok(!await same(enlarged,await capture()));
    await canvas.hover();
    await page.mouse.wheel(0,120);
    await frame(page);
    const zoomed = await capture();
    await canvas.press('ArrowUp');
    assert.ok(!await same(zoomed,await capture()));
    await canvas.press('Home');
    assert.ok(await same(enlarged,await capture()));
    await slice.click();
    await page.keyboard.press('Escape');
    assert.ok(await page.locator('#slice-control').isHidden());
    assert.ok(await page.locator('.scene-lightbox').isVisible());
    await page.keyboard.press('Escape');
    await page.waitForFunction(() => document.activeElement.hasAttribute('data-expand'));
    assert.equal(await page.locator('.scene-lightbox').isVisible(),false);
    assert.ok(await same(glass,await capture()));
  }));

  await check('Real touch drag, pinch zoom and short screens in expanded view', async () => {
    for (const viewport of [{width:390,height:844}, {width:900,height:412}, {width:320,height:568}]) {
      await withPage({viewport, hasTouch:true, isMobile:true}, async page => {
        await page.locator('[data-expand]').tap();
        await targets(page,'.scene-toolbar button');
        await noOverflow(page);
        const canvas = page.locator('#hero-canvas');
        assert.equal(await canvas.evaluate(el => getComputedStyle(el).touchAction), 'none');
        const box = await canvas.boundingBox();
        const x = box.x+box.width/2, y = box.y+box.height/2;
        const capture = async () => {
          await frame(page);
          return page.screenshot({clip:{x:x-88,y:y-88,width:176,height:176}});
        };
        const cdp = await page.context().newCDPSession(page);
        const touch = (type,...offsets) => cdp.send('Input.dispatchTouchEvent',{
          type,touchPoints:offsets.map((dx,id) => ({x:x+dx,y,id}))
        });
        const initial = await capture();
        await page.locator('[data-sun]').tap();
        assert.equal(await page.getAttribute('html','data-tint'),'jade');
        await page.locator('[data-scene-reset]').tap();
        assert.equal(await page.getAttribute('html','data-tint'),'cinnabar');
        assert.ok(initial.equals(await capture()), 'Touch reset restores vermilion glass');
        await touch('touchStart',0);
        await touch('touchMove',35);
        await touch('touchMove',72);
        await touch('touchEnd');
        const dragged = await capture();
        assert.ok(!initial.equals(dragged),'Drag must rotate the model');
        await touch('touchStart',-55,55);
        await touch('touchMove',-82,82);
        await touch('touchEnd');
        assert.ok(!dragged.equals(await capture()),'Pinch must zoom');
        await page.locator('[data-scene-reset]').tap();
        assert.ok(initial.equals(await capture()),'Reset brings the model back');
        await shot(page,'viewer-'+viewport.width);
        await page.locator('[data-expand]').tap();
        await page.waitForFunction(() => !document.documentElement.classList.contains('scene-expanded'));
        assert.equal(await canvas.evaluate(el => getComputedStyle(el).touchAction), 'pan-y');
      });
    }
  });

  await check('Synthetic examples preserve task updates and the global rank budget', () => {
    const {sharedBasis,entropy,allocate} = require('../assets/js/work-models.js').WorkModels;
    const close = (a,b)=>assert.ok(Math.abs(a-b)<1e-7, a+' differs from '+b);
    for (let seed=260;seed<280;seed++) {
      const {cores,ql,qr,updates,merged,weights} = sharedBasis(seed);
      // Back-project the compact cores independently of the implementation.
      for (const [i,row] of weights.entries()) for (const [j,value] of row.entries()) {
        let average = 0;
        for (const [task,core] of cores.entries()) {
          let v = 0;
          for (let l=0;l<3;l++) for (let r=0;r<3;r++) v+=ql[i][l]*core[l][r]*qr[j][r];
          close(v,updates[task][i][j]);
          average += updates[task][i][j]/cores.length;
        }
        close(merged[i][j],value+average);
      }
    }
    close(entropy([1,1,1,1]),1);
    close(entropy([0,1,0,0]),0);
    close(entropy([0,0,0,0]),0);
    const spectra = Array.from({length:8},(_,k)=>[1,1/(2+k),1/(3+k),1/(4+k)]);
    for (let count=0;count<=4;count++) {
      const layers = allocate(spectra,count);
      assert.equal(layers.reduce((n,a)=>n+a.values.length,0),32);
      layers.forEach((layer,i)=>{
        const expected = i<count ? 1 : i>=8-count ? -1 : 0;
        assert.equal(layer.delta,expected);
        assert.equal(spectra[i].length,4);
        assert.deepEqual(layer.values,expected>0 ? [...spectra[i],0] : spectra[i].slice(0,4+expected));
      });
    }
  });

  await check('Desktop and touch inspection in the portfolio and on the homepage',async () => {
    for (const route of ['/','/portfolio/']) await withPage({
      viewport:{width:390,height:844},hasTouch:true,isMobile:true
    },async page=>{
      if (route !== '/') await page.goto(origin+route);
      assert.equal(await page.locator('.work-demo').count(),3);
      assert.equal(await page.locator('main [href="https://liumuqing.pythonanywhere.com"]').count(),1);
      const basis = page.locator('[data-demo="basis"] canvas'), rank=page.locator('[data-demo="rank"] canvas');
      const box = await basis.boundingBox();
      await basis.tap({position:{x:box.width*58/400,y:box.height*41/220}});
      assert.match(await page.locator('[data-demo="basis"] .demo-readout').innerText(),/ΔW₁.*8×8/);
      await basis.press('End');
      assert.match(await basis.getAttribute('aria-valuetext'),/Uʀ.*8×3/);
      await page.locator('.basis-steps button').last().tap();
      await basis.press('End');
      assert.match(await basis.getAttribute('aria-valuetext'),/W merge.*8×8/);
      await rank.press('Home');
      assert.match(await rank.getAttribute('aria-valuetext'),/W₁.*0\.932.*4 → 5/);
      await rank.press('ArrowRight');
      assert.match(await rank.getAttribute('aria-valuetext'),/W₂.*4 → 3/);
      await rank.press('Escape');
      assert.ok(await page.locator('[data-demo="rank"] .demo-caption').isVisible());
      await page.locator('#language-toggle').tap();
      await rank.press('Home');
      assert.match(await rank.getAttribute('aria-valuetext'),/Entropy/);
      await noOverflow(page);
    });
  });

  await check('Research illustrations and local work order states stay independent', () => withPage({},async page => {
    const selected = page.locator('.work-demo');
    assert.deepEqual(await selected.evaluateAll(items => items.map(el => el.dataset.demo)), ['basis','rank','media']);
    const source = demo => page.locator('[data-demo="'+demo+'"] canvas').evaluate(c=>c.toDataURL());
    const basis = page.locator('[data-demo="basis"]');
    const steps = basis.locator('.basis-steps button');
    let last = await source('basis');
    for (const i of [1,2,0]) {
      await steps.nth(i).click();
      assert.equal(await steps.nth(i).getAttribute('aria-pressed'),'true');
      const current = await source('basis');
      assert.ok(current !== last);
      last = current;
    }
    await basis.locator('.shuffle').click();
    assert.ok(last !== await source('basis'));
    const rank = page.locator('#rank-transfer');
    await rank.press('Home');
    const flat = await source('rank');
    assert.deepEqual(await page.locator('[data-demo="rank"] canvas').getAttribute('aria-label'),'各层的秩 4, 4, 4, 4, 4, 4, 4, 4');
    await rank.press('End');
    assert.ok(flat !== await source('rank'));
    assert.match(await page.locator('[data-demo="rank"] .demo-caption').innerText(),/32.*4.*4/);
    const tickets = page.locator('.ticket'), action = page.locator('[data-ticket-action]');
    const states = () => tickets.evaluateAll(items=>items.map(el=>Number(el.dataset.state)));
    assert.deepEqual(await states(),[0,1,2]);
    await tickets.nth(2).click();
    await action.click();
    assert.deepEqual(await states(),[0,1,0]);
    await tickets.first().click();
    await action.click();
    await action.click();
    assert.deepEqual(await states(),[2,1,0]);
    await page.locator('#language-toggle').click();
    assert.equal(await action.innerText(),'Reopen');
    assert.match(await page.locator('.ticket-count').innerText(),/1 \/ 3 done/);
    assert.match(await page.locator('[data-demo="rank"] .demo-caption').innerText(),/Rank budget 32/);
    await page.locator('[data-ticket-reset]').click();
    assert.deepEqual(await states(),[0,1,2]);
    assert.equal(await page.locator('[data-demo="media"] h3 a').getAttribute('href'),'https://liumuqing.pythonanywhere.com');
    assert.equal(new URL(page.url()).pathname,'/');
  }));

  await check('Weight Spectra scales the leading four values and preserves the rest', async () => {
    for (const route of ['/','/publications/']) await withPage({viewport:{width:390,height:844}}, async page => {
      if (route !== '/') await page.goto(origin+route);
      await page.locator('.paper-more summary').last().click();
      const input = page.locator('#spectrum-scale');
      await input.press('Home');
      const bars = async () => page.locator('.spectrum-bars span').evaluateAll(items => items.map(item => {
        const matrix = getComputedStyle(item,'::after').transform;
        return item.getBoundingClientRect().height*(matrix === 'none' ? 1 : new DOMMatrix(matrix).d);
      }));
      const base = await bars();
      assert.equal(base.length,24);
      await input.press('End');
      const amplified = await bars();
      for (let i=0;i<24;i++) assert.equal(amplified[i],base[i]*(i<4 ? 2 : 1));
      assert.equal(await page.locator('.spectrum-study output').innerText(),'2.00×');
      await noOverflow(page);
    });
  });

  await check('Responsive layout with reachable controls, both languages and both themes', async () => {
    for (const width of [1440,1024,901,821,768,390,320]) {
      await withPage({viewport:{width, height:width<=390?844:1000}}, async page => {
        for (const palette of ['dark','light']) {
          await theme(page,palette);
          await noOverflow(page);
          if (width<=820) await page.locator('.menu-toggle').click();
          await targets(page,'.garden-nav a');
          if (width<=820) await page.keyboard.press('Escape');
          await targets(page,'.scene-toolbar button');
          await targets(page,'.hero-links a');
          await targets(page,'.ticket');
          await targets(page,'.basis-steps button');
          if (width === 390 || width === 1440) await shot(page,'home-'+width+'-'+palette,true);
          await page.locator('#language-toggle').click();
          await noOverflow(page);
          const outside = await page.locator('.work-demo,.ticket,.work-demo header,.site-signature,.hero-heading').evaluateAll(items =>
            items.filter(el=>el.scrollWidth>el.clientWidth+2).map(el=>el.className));
          assert.deepEqual(outside,[], 'Content overflows at '+width+' '+outside);
          const title = await page.locator('.site-signature').boundingBox();
          const nav = await page.locator('.header-right').boundingBox();
          assert.ok(title.x+title.width <= nav.x && nav.x+nav.width <= width, 'Header fits at '+width);
        }
      });
    }
  });

  await check('Losing a graphics context leaves the viewer and project links usable', async () => {
    await withPage({}, async page => {
      const stage=page.locator('[data-visual-stage]');
      assert.equal(await stage.getAttribute('data-renderer'),'webgl');
      await page.evaluate(()=>document.querySelector('#hero-canvas').getContext('webgl').getExtension('WEBGL_lose_context').loseContext());
      await page.waitForFunction(()=>document.querySelector('[data-visual-stage]').dataset.renderer==='canvas');
      await page.locator('[data-material="points"]').click();
      assert.equal(await page.locator('.sculpture').getAttribute('data-mode'),'points');
      await page.locator('[data-expand]').click();
      assert.ok(await page.locator('.scene-lightbox #hero-canvas').isVisible());
    });
    await withPage({}, async page => {
      await page.addInitScript(()=>{ HTMLCanvasElement.prototype.getContext=()=>null; });
      await page.reload();
      assert.ok(await page.locator('.scene-fallback').isVisible());
      assert.ok(await page.locator('.scene-toolbar').isHidden());
      assert.equal(await page.locator('.demo-window:visible').count(),1);
      assert.equal(await page.locator('.work-demo h3 a:visible').count(),3);
      await page.locator('[data-ticket-action]').click();
      assert.equal(await page.locator('.ticket').first().getAttribute('data-state'),'1');
    });
  });

  await check('Normal motion animates and pausing stops rendering', async () => {
    for (const width of [1440,390]) await withPage({reducedMotion:'no-preference',viewport:{width,height:900}}, async page => {
      assert.equal(await page.getAttribute('html','data-motion'),'running');
      const bearing = () => page.locator('[data-visual-stage]').evaluate(el=>el.style.getPropertyValue('--bearing'));
      const before = await bearing();
      await page.waitForFunction(b => document.querySelector('[data-visual-stage]').style.getPropertyValue('--bearing') !== b, before);
      await page.locator('#motion-toggle').click();
      await frame(page);
      const paused = await bearing();
      await frame(page);
      assert.equal(await bearing(),paused);
      await shot(page,'motion-'+width,true);
    });
  });
})().catch(error => { failures.push({ name: 'setup', error: error.stack }); console.error(error); }).finally(async () => {
  if (browser) await browser.close();
  if (server) await new Promise(resolve => server.close(resolve));
  if (temporary) fs.rmSync(temporary, { recursive: true, force: true });
  fs.writeFileSync(path.join(artifacts, 'verification.json'), JSON.stringify({ passed, failures }, null, 2));
  console.log(passed.length + ' passed; ' + failures.length + ' failed');
  process.exitCode = failures.length ? 1 : 0;
});
