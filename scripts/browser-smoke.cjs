'use strict';

const { chromium } = require('playwright');
const fs = require('node:fs');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 }, deviceScaleFactor: 1 });
  const pageErrors = [];
  page.on('pageerror', error => pageErrors.push(error.message));

  try {
    // The instrument-workbench assertions below are about a single
    // experiment view, so land on one explicitly: plain '/' opens the lab
    // overview (see the overview-scope check at the end of this script).
    await page.goto('http://127.0.0.1:4173/#exp=p1', { waitUntil: 'networkidle', timeout: 30000 });
    const referenceStylesheet = page.locator('link[rel="stylesheet"][href*="reference-platform-v4.css"]');
    if (await referenceStylesheet.count() !== 1) throw new Error('PhysChem control-room stylesheet is not linked');
    const referenceCssResponse = await page.request.get(await referenceStylesheet.evaluate(node => node.href));
    const referenceCssText = await referenceCssResponse.text();
    const labLayout = await page.locator('#experimentSidebar').evaluate(node => ({
      position: getComputedStyle(node).position,
      width: getComputedStyle(node).width
    }));
    if (!referenceCssResponse.ok() || !referenceCssText.includes('width:296px;flex-basis:296px') ||
        labLayout.position !== 'fixed' || labLayout.width !== '296px') {
      throw new Error('PhysChem control-room layout was not loaded/applied: ' + JSON.stringify(labLayout));
    }
    const physchemGeometry = await page.evaluate(() => {
      const sidebar = document.querySelector('#experimentSidebar');
      const main = document.querySelector('#main-content');
      const side = sidebar.getBoundingClientRect();
      const body = main.getBoundingClientRect();
      const style = getComputedStyle(main);
      return {
        sidebarRight: side.right,
        mainLeft: body.left,
        mainStyleLeft: style.left,
        mainMarginLeft: style.marginLeft,
        mainWidth: body.width,
        viewport: innerWidth
      };
    });
    // Lock the desktop acceptance viewport after navigation and app boot.
    await page.setViewportSize({ width: 1440, height: 1000 });
    const instrumentLayout = await page.evaluate(() => {
      const workspace = document.querySelector('#main-content');
      const stage = document.querySelector('#sw');
      const dock = document.querySelector('.bt2');
      const sidebar = document.querySelector('#experimentSidebar');
      const notebook = document.querySelector('.lab-notebook');
      const css = node => getComputedStyle(node);
      const box = node => {
        const r = node.getBoundingClientRect();
        return { left:r.left, right:r.right, width:r.width, top:r.top, bottom:r.bottom };
      };
      const panels = [...dock.querySelectorAll('.pnl')];
      return {
        viewport: { width:innerWidth, height:innerHeight, devicePixelRatio },
        main:box(workspace), stage:box(stage), dock:box(dock), sidebar:box(sidebar),
        dockPosition:css(dock).position,
        dockAreas:css(dock).gridTemplateAreas,
        dockWidthVariable:css(document.body).getPropertyValue('--pc-dock-w').trim(),
        mainOverflowY:css(workspace).overflowY,
        panels:panels.map(box),
        notebookPosition:css(notebook).position,
        notebookVisibility:css(notebook).visibility
      };
    });
    const dockWidth = Number.parseFloat(instrumentLayout.dockWidthVariable);
    const panels = instrumentLayout.panels;
    const benchShellValid =
      instrumentLayout.dockPosition === 'fixed' &&
      Number.isFinite(dockWidth) &&
      Math.abs(instrumentLayout.dock.width - dockWidth) <= 3 &&
      Math.abs(instrumentLayout.dock.right - instrumentLayout.viewport.width) <= 2 &&
      instrumentLayout.main.right <= instrumentLayout.dock.left + 2 &&
      instrumentLayout.main.left >= instrumentLayout.sidebar.right - 1 &&
      instrumentLayout.main.width >= instrumentLayout.viewport.width * 0.45 &&
      instrumentLayout.stage.left >= instrumentLayout.main.left - 2 &&
      instrumentLayout.stage.right <= instrumentLayout.main.right + 2 &&
      instrumentLayout.dockAreas.includes('controls') &&
      instrumentLayout.dockAreas.includes('results') &&
      instrumentLayout.dockAreas.includes('tutor') &&
      panels.length === 3 &&
      panels[0].top < panels[1].top &&
      panels[1].top < panels[2].top &&
      panels.every(panel => Math.abs(panel.left - panels[0].left) <= 2);
    if (!benchShellValid) {
      throw new Error('PhysChem desktop bench must keep the experiment rack, simulation canvas and fixed right instrument dock in separate regions: ' +
        JSON.stringify(instrumentLayout));
    }

    if (Math.abs(physchemGeometry.sidebarRight - physchemGeometry.mainLeft) > 1 ||
        physchemGeometry.mainStyleLeft !== '296px' ||
        physchemGeometry.mainMarginLeft !== '0px' ||
        physchemGeometry.mainWidth < physchemGeometry.viewport * 0.45) {
      throw new Error('PhysChem main panel is still offset from the experiment rack: ' + JSON.stringify(physchemGeometry));
    }

    const instrumentWorkspace = await page.evaluate(() => {
      const main = document.querySelector('#main-content');
      const canvas = document.querySelector('#sw');
      const dock = document.querySelector('.bt2');
      const panels = [...dock.querySelectorAll('.pnl')];
      const notebook = document.querySelector('.lab-notebook');
      const canvasBox = canvas.getBoundingClientRect();
      const mainBox = main.getBoundingClientRect();
      const dockBox = dock.getBoundingClientRect();
      return {
        scrollable: getComputedStyle(main).overflowY === 'auto',
        canvasContainedInBench: canvasBox.left >= mainBox.left - 2 && canvasBox.right <= mainBox.right + 2,
        dockFixed: getComputedStyle(dock).position === 'fixed',
        dockWithinViewport: dockBox.right <= innerWidth + 2 && dockBox.left >= mainBox.right - 2,
        panelBoxes: panels.map(node => {
          const r = node.getBoundingClientRect();
          return {top:r.top,bottom:r.bottom,height:r.height,minHeight:getComputedStyle(node).minHeight};
        }),
        panelsStacked: panels.length === 3 &&
          panels[0].getBoundingClientRect().top < panels[1].getBoundingClientRect().top &&
          panels[1].getBoundingClientRect().top < panels[2].getBoundingClientRect().top,
        notebookDrawer: getComputedStyle(notebook).position === 'fixed' &&
          getComputedStyle(notebook).visibility === 'hidden'
      };
    });
    if (!instrumentWorkspace.scrollable || !instrumentWorkspace.canvasContainedInBench ||
        !instrumentWorkspace.dockFixed || !instrumentWorkspace.dockWithinViewport ||
        !instrumentWorkspace.panelsStacked || !instrumentWorkspace.notebookDrawer) {
      throw new Error('PhysChem desktop bench dock or notebook drawer overlaps the simulation workspace: ' +
        JSON.stringify(instrumentWorkspace));
    }

    // Test the initial keyboard entry point on the default overview route.
    // This smoke reaches the experiment route first to validate the right dock;
    // route restoration may legitimately move focus into the selected bench.
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'domcontentloaded', timeout: 20000 });
    await page.waitForFunction(() =>
      !!document.querySelector('a.skip-link[href="#main-content"]') &&
      !!document.querySelector('#experimentSidebar') &&
      !!document.querySelector('#main-content'),
    undefined, { timeout: 15000 });
    await page.evaluate(() => {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    });
    const skipLink = page.locator('a.skip-link[href="#main-content"]');
    if (await skipLink.count() !== 1) throw new Error('Keyboard skip-navigation link is missing');
    // Validate real keyboard traversal rather than inferring focus order from
    // layout visibility. A skip link is intentionally translated off-canvas
    // until focus; its DOM rect is still a valid keyboard target.
    await page.keyboard.press('Tab');
    const firstKeyboardTarget = await page.evaluate(() => ({
      tag: document.activeElement?.tagName || null,
      id: document.activeElement?.id || null,
      className: document.activeElement?.className || null,
      isSkipLink: !!document.activeElement?.matches('a.skip-link[href="#main-content"]')
    }));
    if (!firstKeyboardTarget.isSkipLink) {
      throw new Error('Skip navigation must be the first keyboard target: ' +
        JSON.stringify(firstKeyboardTarget));
    }
    await skipLink.focus();
    if (!(await skipLink.evaluate(node => document.activeElement === node))) {
      throw new Error('Skip navigation cannot receive keyboard focus');
    }
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.id === 'main-content');
    const semanticCatalog = await page.evaluate(() => ({
      listRole: document.querySelector('#lst')?.getAttribute('role'),
      items: [...document.querySelectorAll('#lst > [role="listitem"]')].length,
      buttons: [...document.querySelectorAll('#lst > [role="listitem"] > button.it')].length,
      keyboardOperable: [...document.querySelectorAll('#lst > [role="listitem"] > button.it')].every(node =>
        node.tagName === 'BUTTON' && node.type === 'button' && node.hasAttribute('aria-pressed'))
    }));
    if (semanticCatalog.listRole !== 'list' || !semanticCatalog.items ||
        semanticCatalog.items !== semanticCatalog.buttons || !semanticCatalog.keyboardOperable) {
      throw new Error('PhysChem experiment catalogue must expose keyboard-operable list buttons: ' +
        JSON.stringify(semanticCatalog));
    }
    await page.waitForFunction(() => {
      const total = document.querySelector('#catalogueTotal');
      return total && total.textContent.trim() === '108' &&
        document.querySelectorAll('#lst .it').length === 108 &&
        document.querySelector('#simulationStatus')?.textContent.trim() === '运行中';
    }, undefined, { timeout: 20000 });

    const contextScript = await page.locator('script[src*="workspace-v5-context.js"]').getAttribute('src');
    if (!contextScript || !contextScript.includes('v=20261022-context-mount-v3')) {
      throw new Error('Live experiment context metrics asset version is missing: ' + contextScript);
    }

    const total = await page.locator('#lst .it').count();
    if (total !== 108) throw new Error(`Expected 108 visible experiment entries, received ${total}`);

    await page.waitForSelector('#w5ExperimentCatalogue', { timeout: 10000 });
    await page.waitForTimeout(150);
    const initialContext = await page.evaluate(() => ({
      title: document.querySelector('#w5ExperimentTitle')?.textContent.trim(),
      catalogue: document.querySelector('#w5ExperimentCatalogue')?.textContent.trim(),
      params: document.querySelector('#w5ExperimentParams')?.textContent.trim(),
      archive: document.querySelector('#w5ExperimentArchive')?.textContent.trim()
    }));
    const initialStatus = await page.locator('#w5ExperimentStatus').innerText();
    if (!initialContext.title || !initialContext.catalogue.startsWith('108 / 108') ||
        !/^\d+ 个可调变量$/.test(initialContext.params) ||
        !initialContext.archive.includes('0 条') || !['正在运行', '静态预览'].includes(initialStatus)) {
      throw new Error('Live experiment context metrics did not reflect the full catalogue, active parameters, archive and simulation state: ' +
        JSON.stringify({ ...initialContext, status: initialStatus, visibleItems: total, simulationStatus: await page.locator('#simulationStatus').innerText() }));
    }

    const simulationInputsBeforeNist = await page.locator('#pb input').evaluateAll(nodes => nodes.map(node => node.value));
    await page.locator('#nistReferenceOpen').click();
    const nistDialog = page.locator('#nistReferenceDialog');
    await nistDialog.waitFor({ state: 'visible' });
    if (!(await nistDialog.innerText()).includes('不会自动修改实验参数') ||
        !(await nistDialog.innerText()).includes('最近更新为 2025')) {
      throw new Error('NIST reference search must explain its source age and must not claim automatic model validation');
    }
    await nistDialog.locator('#nistReferenceCompound').fill('water & <reference>');
    const nistLink = await nistDialog.locator('#nistReferenceSearch').evaluate(node => {
      const url = new URL(node.href);
      return { host:url.hostname, path:url.pathname, name:url.searchParams.get('Name'), units:url.searchParams.get('Units') };
    });
    if (nistLink.host !== 'webbook.nist.gov' || nistLink.path !== '/cgi/cbook.cgi' ||
        nistLink.name !== 'water & <reference>' || nistLink.units !== 'SI') {
      throw new Error('NIST reference lookup did not safely encode the submitted compound name: ' + JSON.stringify(nistLink));
    }
    await nistDialog.locator('button[aria-label="关闭"]').click();
    await page.evaluate(() => document.activeElement?.blur());
    const simulationInputsAfterNist = await page.locator('#pb input').evaluateAll(nodes => nodes.map(node => node.value));
    if (JSON.stringify(simulationInputsBeforeNist) !== JSON.stringify(simulationInputsAfterNist) ||
        await page.locator('#lst .it').count() !== 108) {
      throw new Error('NIST reference lookup must not change existing model parameters or the 108-experiment catalogue');
    }

    const drawResults = [];
    for (let index = 0; index < total; index++) {
      const item = page.locator('#lst .it').nth(index);
      const label = (await item.getAttribute('aria-label')) || `experiment #${index + 1}`;
      await item.click();
      await page.waitForTimeout(100);
      if (index === 0) {
        await page.waitForFunction(() =>
          document.querySelector('#w5ExperimentTitle')?.textContent === document.querySelector('#et')?.textContent
        );
        await page.locator('#bp').click();
        await page.waitForFunction(() => document.querySelector('#w5ExperimentStatus')?.textContent === '已暂停');
        await page.locator('#bp').click();
        await page.waitForFunction(() => document.querySelector('#w5ExperimentStatus')?.textContent === '正在运行');
        await page.locator('#bs').click();
        await page.waitForFunction(() =>
          document.querySelector('#si')?.textContent.includes('1 / 30 条') &&
          document.querySelector('#w5ExperimentArchive')?.textContent.includes('1 条')
        , undefined, { timeout: 10000 });

        await page.locator('#pb input').first().evaluate(node => {
          const current=Number(node.value),step=Number(node.step)||1;
          const min=Number(node.min),max=Number(node.max);
          const next=current+step<=max?current+step:current-step>=min?current-step:current;
          node.value=String(next);
          node.dispatchEvent(new Event('input',{bubbles:true}));
        });
        await page.waitForTimeout(80);
        await page.locator('#bs').click();
        await page.waitForFunction(() =>
          document.querySelector('#si')?.textContent.includes('2 / 30 条') &&
          document.querySelector('#w5ExperimentArchive')?.textContent.includes('2 条')
        , undefined, { timeout: 10000 });

        const savedArchiveBeforeCompare = await page.evaluate(() =>
          localStorage.getItem('physchem_lab_saved_experiments_v1'));
        await page.locator('#bd').click();
        await page.waitForSelector('#archiveComparisonPanel');
        const comparePicks = page.locator('#db [data-compare-save]');
        if (await comparePicks.count() !== 2) {
          throw new Error('Two saved runs of the same active experiment must be selectable for comparison');
        }
        await comparePicks.nth(0).click();
        await comparePicks.nth(1).click();
        await page.waitForFunction(() =>
          document.querySelector('#archiveCompareRun')?.disabled === false);
        await page.locator('#archiveCompareRun').click();
        await page.waitForSelector('.w9-archive-compare__identity');
        const archiveComparison = await page.evaluate(() => ({
          status:document.querySelector('#archiveCompareSelectionStatus')?.textContent || '',
          experiment:document.querySelector('.w9-archive-compare__identity strong')?.textContent || '',
          parameterRows:document.querySelectorAll('.w9-archive-compare__table-section:first-of-type tbody tr').length,
          readoutRows:document.querySelectorAll('.w9-archive-compare__table-section:last-of-type tbody tr').length,
          resultText:document.querySelector('#archiveCompareResult')?.innerText || '',
          storage:localStorage.getItem('physchem_lab_saved_experiments_v1')
        }));
        if (!archiveComparison.status.includes('2 / 2') ||
            !archiveComparison.experiment ||
            archiveComparison.parameterRows < 1 ||
            archiveComparison.readoutRows < 1 ||
            !archiveComparison.resultText.includes('差值（右 − 左）') ||
            archiveComparison.storage !== savedArchiveBeforeCompare) {
          throw new Error('Archive comparison must present two same-model snapshots without mutating stored history: ' +
            JSON.stringify({...archiveComparison,storageUnchanged:archiveComparison.storage===savedArchiveBeforeCompare}));
        }
        fs.mkdirSync('artifacts',{recursive:true});
        await page.locator('#archiveComparisonPanel').screenshot({
          path:'artifacts/physchem-archive-comparison-desktop.png'
        });
        await page.setViewportSize({width:390,height:844});
        const archiveStylesheet = await page.locator('link[rel="stylesheet"][href*="archive-comparison-v1.css"]').getAttribute('href');
        if (!archiveStylesheet || !archiveStylesheet.includes('archive-compare-v2')) {
          throw new Error('Archive comparison stylesheet cache version was not refreshed: ' + archiveStylesheet);
        }
        const mobileArchivePanel=await page.locator('#archiveComparisonPanel').evaluate(node=>{
          const rect=node.getBoundingClientRect();
          const drawer=document.querySelector('#dr');
          const drawerRect=drawer.getBoundingClientRect();
          const style=getComputedStyle(drawer);
          return {left:rect.left,right:rect.right,width:rect.width,drawerWidth:drawerRect.width,
            drawerCssWidth:style.width,drawerMaxWidth:style.maxWidth,drawerOpen:drawer.classList.contains('on')};
        });
        if (!mobileArchivePanel.width || mobileArchivePanel.width<320 ||
            mobileArchivePanel.left<0 || mobileArchivePanel.right>391 ||
            mobileArchivePanel.drawerWidth<350 ||
            Number.parseFloat(mobileArchivePanel.drawerCssWidth)<350 ||
            !mobileArchivePanel.drawerOpen) {
          throw new Error('Mobile archive comparison panel is clipped: '+JSON.stringify(mobileArchivePanel));
        }
        await page.locator('#archiveComparisonPanel').screenshot({
          path:'artifacts/physchem-archive-comparison-mobile.png'
        });
        await page.setViewportSize({width:1440,height:1000});
        // Explicitly dispatch resize after the viewport transition. The app
        // debounces its resize handler, so this guarantees the browser test
        // exercises the same code path as a real orientation/viewport change.
        await page.evaluate(() => window.dispatchEvent(new Event('resize')));
        try {
          await page.waitForFunction(() => {
            const canvas=document.querySelector('#cv');
            const host=document.querySelector('#sw');
            if(!canvas||!host)return false;
            const rect=host.getBoundingClientRect();
            const dpr=Math.min(window.devicePixelRatio||1,2);
            // resize() floors CSS dimensions before applying DPR.
            const cssWidth=Math.floor(rect.width);
            const cssHeight=Math.floor(rect.height);
            return canvas.width===Math.floor(cssWidth*dpr) &&
              canvas.height===Math.floor(cssHeight*dpr);
          }, undefined, {timeout:10000});
        } catch (error) {
          const state=await page.evaluate(() => {
            const canvas=document.querySelector('#cv');
            const host=document.querySelector('#sw');
            const rect=host?.getBoundingClientRect();
            const dpr=Math.min(window.devicePixelRatio||1,2);
            return {
              viewport:{width:innerWidth,height:innerHeight,dpr},
              host:rect?{width:rect.width,height:rect.height}:null,
              canvas:canvas?{width:canvas.width,height:canvas.height,styleWidth:canvas.style.width,styleHeight:canvas.style.height}:null,
              expected:rect?{width:Math.floor(Math.floor(rect.width)*dpr),height:Math.floor(Math.floor(rect.height)*dpr)}:null
            };
          });
          throw new Error('Canvas did not resize after returning to desktop viewport: '+JSON.stringify(state)+'; '+error.message);
        }
        await page.waitForFunction(() => {
          const canvas=document.querySelector('#cv');
          const context=canvas?.getContext('2d');
          if(!context||canvas.width<100||canvas.height<100)return false;
          const data=context.getImageData(0,0,Math.min(canvas.width,900),Math.min(canvas.height,520)).data;
          let colored=0;
          for(let i=0;i<data.length;i+=4){
            if(data[i+3]>0&&Math.max(data[i],data[i+1],data[i+2])-Math.min(data[i],data[i+1],data[i+2])>35)colored++;
            if(colored>=20)return true;
          }
          return false;
        }, undefined, {timeout:10000});
        await page.locator('#archiveCompareClear').click();
        await page.waitForFunction(() =>
          document.querySelector('#archiveCompareSelectionStatus')?.textContent.includes('0 / 2') &&
          document.querySelector('#archiveCompareRun')?.disabled === true &&
          document.querySelector('#archiveCompareResult')?.textContent.includes('在下方任意两份档案')
        );
        const selectionReset = await page.evaluate(() => ({
          pressed:[...document.querySelectorAll('#db [data-compare-save]')].filter(button=>button.getAttribute('aria-pressed')==='true').length,
          disabled:[...document.querySelectorAll('#db [data-compare-save]')].filter(button=>button.disabled).length
        }));
        if(selectionReset.pressed!==0 || selectionReset.disabled!==0) {
          throw new Error('Clearing archive comparison must reset both selection controls: '+JSON.stringify(selectionReset));
        }
        await page.locator('#dx').click();
        await page.waitForFunction(()=>!document.querySelector('#dr')?.classList.contains('on'));
      }
      const renderError = await page.evaluate(() => window.__physchemDrawError || window.__physchemStepError || null);
      if (renderError) throw new Error(`${label}: renderer error: ${renderError.message}`);
      const result = await page.evaluate(() => {
        const baseCanvas = document.querySelector('#cv');
        const chartHost = document.querySelector('#curveChart');
        const chartIsVisible = !!chartHost &&
          getComputedStyle(chartHost).display !== 'none' &&
          chartHost.getBoundingClientRect().width >= 100 &&
          chartHost.getBoundingClientRect().height >= 100;
        // Curve experiments use the local ECharts overlay when available;
        // physical diagrams and the offline fallback use #cv. Inspect the
        // active renderer rather than treating an intentionally hidden canvas
        // as a blank experiment.
        const canvases = chartIsVisible
          ? [...chartHost.querySelectorAll('canvas')]
          : (baseCanvas ? [baseCanvas] : []);
        const samples = canvases.map(canvas => {
          const context = canvas.getContext('2d');
          if (!context || canvas.width < 100 || canvas.height < 100) return { pixels: 0, colored: 0 };
          const width = Math.min(canvas.width, 900);
          const height = Math.min(canvas.height, 520);
          const data = context.getImageData(0, 0, width, height).data;
          let visible = 0;
          let colored = 0;
          for (let i = 0; i < data.length; i += 4) {
            if (data[i + 3] > 0) visible++;
            const max = Math.max(data[i], data[i + 1], data[i + 2]);
            const min = Math.min(data[i], data[i + 1], data[i + 2]);
            if (data[i + 3] > 0 && max - min > 35) colored++;
          }
          return { pixels: visible, colored };
        }).sort((a, b) => b.colored - a.colored);
        return { ...(samples[0] || { pixels: 0, colored: 0 }), renderer: chartIsVisible ? 'echarts' : 'canvas' };
      });
      if (result.pixels < 80 || result.colored < 20) {
        throw new Error(`${label}: canvas appears blank or has no colored model drawing (${JSON.stringify(result)})`);
      }
      drawResults.push(label);
    }

    const animatedExperiments = [
      '抛体运动轨迹',
      '单摆与简谐振动',
      '弹簧振子与能量转化',
      '欧姆定律电路',
      '理想气体分子运动'
    ];
    const frameSignature = async () => page.locator('#cv').evaluate(canvas => {
      const context = canvas.getContext('2d');
      if (!context) throw new Error('Canvas 2D context is unavailable during animation test');
      // Animated objects can travel into the lower part of the tall
      // experiment scope. Hash the complete backing bitmap rather than a
      // fixed 900x520 crop that can miss the moving trajectory marker.
      const width = canvas.width;
      const height = canvas.height;
      const bytes = context.getImageData(0, 0, width, height).data;
      let hash = 2166136261;
      // Hash every pixel rather than sampling one pixel in eight. Small
      // moving objects (for example the projectile marker) can pass between
      // a sparse sampling grid and produce a false "static animation" result.
      for (let i = 0; i < bytes.length; i += 4) {
        hash ^= bytes[i];
        hash = Math.imul(hash, 16777619);
        hash ^= bytes[i + 1];
        hash = Math.imul(hash, 16777619);
        hash ^= bytes[i + 2];
        hash = Math.imul(hash, 16777619);
      }
      return hash >>> 0;
    });
    const motionResults = [];
    for (const name of animatedExperiments) {
      const item = page.locator('#lst .it').filter({ hasText: name }).first();
      if (await item.count() !== 1) throw new Error('Animated experiment is missing or duplicated: ' + name);
      await item.click();
      await page.waitForFunction(expected => document.querySelector('#et')?.textContent === expected, name);
      await page.waitForFunction(() =>
        document.querySelector('#simulationStatus')?.textContent === '运行中',
        undefined,
        { timeout: 5000 }
      );
      const frames = [];
      for (let sample = 0; sample < 3; sample++) {
        await page.waitForTimeout(280);
        frames.push(await frameSignature());
      }
      if (new Set(frames).size < 2) {
        throw new Error(name + ': canvas pixels did not change across consecutive animation frames (' + frames.join(',') + ')');
      }
      motionResults.push(name);
    }

    // Reduced-motion must freeze the simulation without removing its static drawing,
    // then restore animation when the operating-system/browser preference is cleared.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.waitForFunction(() => document.querySelector('#simulationStatus')?.textContent.includes('静态预览'));
    await page.waitForFunction(() => document.querySelector('#w5ExperimentStatus')?.textContent === '静态预览');
    const reducedExperiment = page.locator('#lst .it').filter({ hasText: '单摆与简谐振动' }).first();
    await reducedExperiment.click();
    await page.waitForFunction(() => document.querySelector('#et')?.textContent === '单摆与简谐振动');
    const frozenFrames = [];
    for (let sample = 0; sample < 3; sample++) {
      await page.waitForTimeout(280);
      frozenFrames.push(await frameSignature());
    }
    if (new Set(frozenFrames).size !== 1) {
      throw new Error('Reduced-motion preference did not freeze the experiment canvas: ' + frozenFrames.join(','));
    }
    if (!(await page.locator('#bp').isDisabled())) {
      throw new Error('Animation control must be disabled while reduced-motion is active');
    }

    await page.emulateMedia({ reducedMotion: 'no-preference' });
    await page.waitForFunction(() => document.querySelector('#simulationStatus')?.textContent === '运行中');
    await page.waitForFunction(() => document.querySelector('#w5ExperimentStatus')?.textContent === '正在运行');
    const resumedFrames = [];
    for (let sample = 0; sample < 3; sample++) {
      await page.waitForTimeout(280);
      resumedFrames.push(await frameSignature());
    }
    if (new Set(resumedFrames).size < 2) {
      throw new Error('Animation did not resume after reduced-motion preference was cleared: ' + resumedFrames.join(','));
    }
    if (await page.locator('#bp').isDisabled()) {
      throw new Error('Animation controls remained disabled after reduced-motion preference was cleared');
    }

    await page.setViewportSize({ width: 390, height: 844 });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForFunction(() => document.querySelectorAll('#lst .it').length === 108);
    const menu = page.locator('#mobileMenu');
    await menu.click();
    if (await menu.getAttribute('aria-expanded') !== 'true') {
      throw new Error('Mobile experiment drawer did not open accessibly');
    }
    await page.waitForFunction(() => {
      const sidebar = document.querySelector('#experimentSidebar');
      const rect = sidebar?.getBoundingClientRect();
      return !document.body.classList.contains('pc-rack-collapsed') &&
        document.querySelector('#pcRail-rack')?.getAttribute('aria-pressed') === 'true' &&
        rect && rect.bottom > 0 && rect.top < innerHeight;
    }, undefined, { timeout: 5000 });
    const openedRack = await page.evaluate(() => {
      const sidebar = document.querySelector('#experimentSidebar');
      const rect = sidebar?.getBoundingClientRect();
      return {
        collapsed:document.body.classList.contains('pc-rack-collapsed'),
        railPressed:document.querySelector('#pcRail-rack')?.getAttribute('aria-pressed'),
        top:rect?.top ?? null,
        bottom:rect?.bottom ?? null,
        viewportHeight:innerHeight
      };
    });
    if (openedRack.collapsed || openedRack.railPressed !== 'true' ||
        openedRack.bottom <= 0 || openedRack.top >= openedRack.viewportHeight) {
      throw new Error('Mobile drawer ARIA and bench-rail states disagree or drawer is off-screen: '+JSON.stringify(openedRack));
    }
    const lastMobileExperiment = page.locator('#lst .it').nth(107);
    const experimentList = page.locator('#lst');
    // The catalogue is its own scroll container inside the bottom mobile
    // drawer. Scroll that container explicitly before the pointer action;
    // window scrolling alone cannot bring its last item into the viewport.
    await experimentList.evaluate(node => { node.scrollTop = node.scrollHeight; });
    await lastMobileExperiment.scrollIntoViewIfNeeded();
    try {
      await page.waitForFunction(() => {
        const list = document.querySelector('#lst');
        const item = list?.querySelectorAll('.it')[107];
        if (!list || !item) return false;
        const listRect = list.getBoundingClientRect();
        const itemRect = item.getBoundingClientRect();
        const visibleTop = Math.max(listRect.top, 0);
        const visibleBottom = Math.min(listRect.bottom, innerHeight);
        return itemRect.top >= visibleTop && itemRect.bottom <= visibleBottom &&
          itemRect.top >= listRect.top && itemRect.bottom <= listRect.bottom;
      }, undefined, { timeout: 5000 });
    } catch (error) {
      const layout = await page.evaluate(() => {
        const sidebar = document.querySelector('#experimentSidebar');
        const list = document.querySelector('#lst');
        const item = list?.querySelectorAll('.it')[107];
        const rect = node => {
          if (!node) return null;
          const r = node.getBoundingClientRect();
          const style = getComputedStyle(node);
          return {
            top:r.top,bottom:r.bottom,height:r.height,scrollTop:node.scrollTop,
            scrollHeight:node.scrollHeight,clientHeight:node.clientHeight,
            display:style.display,visibility:style.visibility,overflowY:style.overflowY,
            transform:style.transform
          };
        };
        return {
          viewport:{width:innerWidth,height:innerHeight},
          body:{classes:document.body.className},
          sidebar:rect(sidebar),
          list:rect(list),
          item:rect(item),
          menuExpanded:document.querySelector('#mobileMenu')?.getAttribute('aria-expanded'),
          rackToggle:document.querySelector('[data-pc-rack-toggle]')?.outerHTML?.slice(0,300)||null
        };
      });
      throw new Error('Mobile experiment rack did not reveal its last catalogue item: '+JSON.stringify(layout)+'; '+error.message);
    }
    await lastMobileExperiment.click({ timeout: 5000 });
    if (await menu.getAttribute('aria-expanded') !== 'false') {
      throw new Error('Selecting a mobile experiment did not close the drawer');
    }
    // The instrument-rail rack control must keep the mobile menu's accessible
    // state and the drawer's actual visibility synchronized in both directions.
    const rackRail = page.locator('#pcRail-rack');
    await rackRail.click();
    await page.waitForFunction(() => {
      const sidebar = document.querySelector('#experimentSidebar');
      const rect = sidebar?.getBoundingClientRect();
      return !document.body.classList.contains('pc-rack-collapsed') &&
        document.querySelector('#mobileMenu')?.getAttribute('aria-expanded') === 'true' &&
        rect && rect.bottom > 0 && rect.top < innerHeight;
    }, undefined, { timeout: 5000 });
    const railOpened = await page.locator('#experimentSidebar').boundingBox();
    if (!railOpened || railOpened.y + railOpened.height <= 0 || railOpened.y >= 844) {
      throw new Error('Bench rail opened state left the mobile experiment rack off-screen: ' + JSON.stringify(railOpened));
    }
    await rackRail.click();
    await page.waitForFunction(() =>
      document.body.classList.contains('pc-rack-collapsed') &&
      document.querySelector('#mobileMenu')?.getAttribute('aria-expanded') === 'false'
    );
    const mobileCanvas = await page.locator('#cv').evaluate(canvas => ({
      width: canvas.width,
      height: canvas.height,
      cssWidth: canvas.getBoundingClientRect().width
    }));
    if (mobileCanvas.width < 100 || mobileCanvas.height < 100 || mobileCanvas.cssWidth < 200) {
      throw new Error(`Mobile canvas did not size correctly: ${JSON.stringify(mobileCanvas)}`);
    }

    // Overview scoping (2026-12-11): the four-channel panel and the
    // blackbody 3D surface belong only to the lab overview — never inside a
    // single experiment view — except that the surface is o4's own data, so
    // it also shows on o4's own view. Plain '/' must land on the overview;
    // picking any experiment must hide both sections; o4 shows only the
    // surface; the sidebar 总览 button must bring the overview back.
    await page.setViewportSize({ width: 1440, height: 1000 });
    await page.goto('http://127.0.0.1:4173/', { waitUntil: 'networkidle', timeout: 30000 });
    await page.waitForFunction(() => document.querySelectorAll('#lst .it').length === 108);
    const homeVisibility = () => page.evaluate(() => {
      const shown = id => { const n = document.querySelector(id); return !!n && getComputedStyle(n).display !== 'none'; };
      return {
        title: document.querySelector('#et')?.textContent.trim(),
        multichannel: shown('#multichannel'),
        blackbody: shown('#blackbody3d'),
        simulation: shown('#sw'),
        panels: shown('#experimentPanels'),
        notebook: shown('#labNotebook')
      };
    });
    const overview = await homeVisibility();
    if (overview.title !== '实验室总览' || !overview.multichannel || !overview.blackbody ||
        overview.simulation || overview.panels || overview.notebook) {
      throw new Error('Lab overview must show the four-channel panel and blackbody surface and hide experiment sections: ' + JSON.stringify(overview));
    }
    await page.locator('#lst .it').nth(0).click();
    await page.waitForFunction(() => document.querySelector('#et')?.textContent === '抛体运动轨迹');
    const experimentView = await homeVisibility();
    if (experimentView.multichannel || experimentView.blackbody ||
        !experimentView.simulation || !experimentView.panels || !experimentView.notebook) {
      throw new Error('A single experiment view must hide both home sections and show its own sections: ' + JSON.stringify(experimentView));
    }
    await page.locator('#lst .it').filter({ hasText: '黑体辐射(维恩位移)' }).first().click();
    await page.waitForFunction(() => document.querySelector('#et')?.textContent === '黑体辐射(维恩位移)');
    const o4View = await homeVisibility();
    if (o4View.multichannel || !o4View.blackbody || !o4View.simulation) {
      throw new Error('The o4 view must show only the blackbody surface, not the four-channel panel: ' + JSON.stringify(o4View));
    }
    await page.locator('#homeButton').click();
    await page.waitForFunction(() => document.querySelector('#et')?.textContent === '实验室总览');
    const overviewAgain = await homeVisibility();
    if (!overviewAgain.multichannel || !overviewAgain.blackbody || overviewAgain.simulation) {
      throw new Error('The sidebar 总览 button must restore the overview: ' + JSON.stringify(overviewAgain));
    }

    if (pageErrors.length) throw new Error('Browser runtime errors: ' + pageErrors.join(' | '));
    console.log(`Browser canvas smoke test passed: ${drawResults.length}/108 experiments drew visible colored output; ${motionResults.length}/${animatedExperiments.length} representative simulations changed rendered frames; mobile drawer and canvas passed.`);
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
