import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

// Load the browser classic script in a sandbox, the same way the page
// loads it (window global, no module system).
const source = await readFile(new URL('../assets/js/pwa-install-prompt.js', import.meta.url), 'utf8');
const indexHtml = await readFile(new URL('../index.html', import.meta.url), 'utf8');
const serviceWorker = await readFile(new URL('../service-worker.js', import.meta.url), 'utf8');

const sandbox = {};
vm.createContext(sandbox);
vm.runInContext(source, sandbox);
const prompt = sandbox.PHYS_PWA_INSTALL_PROMPT;

// --- Minimal fake DOM: only the APIs the module uses. ---

class FakeElement {
  constructor(tagName) {
    this.tagName = tagName.toUpperCase();
    this.children = [];
    this.parent = null;
    this.className = '';
    this.id = '';
    this.type = '';
    this.textContent = '';
    this.attributes = {};
    this.listeners = {};
  }

  setAttribute(name, value) { this.attributes[name] = value; }
  getAttribute(name) { return this.attributes[name]; }
  appendChild(child) { child.parent = this; this.children.push(child); return child; }
  addEventListener(type, handler) { (this.listeners[type] ||= []).push(handler); }
  remove() {
    if (!this.parent) return;
    const at = this.parent.children.indexOf(this);
    if (at !== -1) this.parent.children.splice(at, 1);
    this.parent = null;
  }

  click() { for (const handler of this.listeners.click || []) handler(); }
}

class FakeDocument {
  constructor() {
    this.head = new FakeElement('head');
    this.body = new FakeElement('body');
  }

  createElement(tagName) { return new FakeElement(tagName); }
  getElementById(id) {
    const walk = (el) => {
      if (el.id === id) return el;
      for (const child of el.children) {
        const found = walk(child);
        if (found) return found;
      }
      return null;
    };
    return walk(this.head) || walk(this.body);
  }

  getElementsByTagName(name) {
    return name.toLowerCase() === 'head' ? [this.head] : [];
  }
}

function makeSessionStorage() {
  const store = new Map();
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => { store.set(key, value); }
  };
}

function makeEnv({ standalone = false, iosStandalone = false, session = null } = {}) {
  const listeners = {};
  return {
    document: new FakeDocument(),
    sessionStorage: session || makeSessionStorage(),
    navigator: { standalone: iosStandalone },
    matchMedia: () => ({ matches: standalone }),
    addEventListener: (type, handler) => { (listeners[type] ||= []).push(handler); },
    listeners
  };
}

function fakeInstallEvent() {
  let promptCalls = 0;
  const event = {
    preventDefaultCalls: 0,
    preventDefault() { this.preventDefaultCalls += 1; },
    prompt() { promptCalls += 1; return Promise.resolve({ outcome: 'accepted' }); },
    get promptCalls() { return promptCalls; }
  };
  return event;
}

function fire(env, type, event) {
  for (const handler of env.listeners[type] || []) handler(event);
}

function findBanner(env) {
  return env.document.body.children.find((el) => el.id === prompt.BANNER_ID);
}

function bannerText(banner) {
  let text = '';
  const walk = (el) => {
    text += el.textContent || '';
    for (const child of el.children) walk(child);
  };
  walk(banner);
  return text;
}

function findButton(banner, label) {
  let found = null;
  const walk = (el) => {
    if (el.tagName === 'BUTTON' && el.textContent === label) found = el;
    for (const child of el.children) walk(child);
  };
  walk(banner);
  return found;
}

test('standalone display mode suppresses the prompt', () => {
  const env = makeEnv({ standalone: true });
  assert.equal(prompt.isInstalled(env), true);
  assert.equal(prompt.shouldShow(env, true), false);
  const controller = prompt.createController(env);
  controller.start();
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  assert.equal(findBanner(env), undefined, 'no banner when already installed');
});

test('iOS navigator.standalone suppresses the prompt', () => {
  const env = makeEnv({ iosStandalone: true });
  assert.equal(prompt.isInstalled(env), true);
  assert.equal(prompt.shouldShow(env, true), false);
});

test('no deferred prompt means nothing to show', () => {
  const env = makeEnv();
  assert.equal(prompt.isInstalled(env), false);
  assert.equal(prompt.shouldShow(env, false), false);
  const controller = prompt.createController(env);
  assert.equal(controller.maybeShow(), false);
  assert.equal(findBanner(env), undefined);
});

test('beforeinstallprompt shows the banner once and marks the session', () => {
  const env = makeEnv();
  const controller = prompt.createController(env);
  controller.start();
  const event = fakeInstallEvent();
  fire(env, 'beforeinstallprompt', event);
  assert.equal(event.preventDefaultCalls, 1, 'the native prompt must be deferred');
  const banner = findBanner(env);
  assert.ok(banner, 'banner appears after the install event');
  assert.equal(env.sessionStorage.getItem(prompt.SESSION_KEY), '1');
  const text = bannerText(banner);
  assert.match(text, /安装到手机/, 'wording invites installation');
  assert.doesNotMatch(text, /已安装/, 'wording must never claim the app is installed');
  assert.ok(findButton(banner, '安装到手机'), 'install button present');
  assert.ok(findButton(banner, '暂不安装'), 'dismiss button present');
});

test('a second install event in the same session does not re-show', () => {
  const env = makeEnv();
  const controller = prompt.createController(env);
  controller.start();
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  assert.ok(findBanner(env));
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  assert.equal(env.document.body.children.filter((el) => el.id === prompt.BANNER_ID).length, 1,
    'exactly one banner, never a duplicate');
  // A fresh controller in the same session (e.g. after navigation) stays silent.
  const second = prompt.createController(env);
  second.start();
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  assert.equal(env.document.body.children.filter((el) => el.id === prompt.BANNER_ID).length, 1);
  assert.equal(second.maybeShow(), false);
});

test('dismiss removes the banner and blocks re-show this session', () => {
  const env = makeEnv();
  const controller = prompt.createController(env);
  controller.start();
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  const banner = findBanner(env);
  findButton(banner, '暂不安装').click();
  assert.equal(findBanner(env), undefined, 'banner removed on dismiss');
  assert.equal(env.sessionStorage.getItem(prompt.SESSION_KEY), '1');
  assert.equal(controller.maybeShow(), false, 'no re-show after dismiss');
});

test('install calls the deferred prompt and blocks re-show this session', () => {
  const env = makeEnv();
  const controller = prompt.createController(env);
  controller.start();
  const event = fakeInstallEvent();
  fire(env, 'beforeinstallprompt', event);
  const banner = findBanner(env);
  findButton(banner, '安装到手机').click();
  assert.equal(event.promptCalls, 1, 'the native install prompt is triggered');
  assert.equal(findBanner(env), undefined, 'banner removed after choosing install');
  assert.equal(env.sessionStorage.getItem(prompt.SESSION_KEY), '1');
  assert.equal(controller.maybeShow(), false, 'no re-show after install choice');
});

test('appinstalled clears a visible banner', () => {
  const env = makeEnv();
  const controller = prompt.createController(env);
  controller.start();
  fire(env, 'beforeinstallprompt', fakeInstallEvent());
  assert.ok(findBanner(env));
  fire(env, 'appinstalled', {});
  assert.equal(findBanner(env), undefined);
});

test('prompt is wired into the page and the service worker', () => {
  const promptTag = indexHtml.indexOf('assets/js/pwa-install-prompt.js');
  const legacyTag = indexHtml.indexOf('assets/js/legacy-app.js');
  assert.ok(promptTag !== -1 && legacyTag !== -1 && promptTag < legacyTag,
    'index.html must load the install-prompt module before the legacy app so the listener registers early');
  assert.ok(serviceWorker.includes("'./assets/js/pwa-install-prompt.js'"),
    'service worker must precache the install-prompt module');
  assert.match(serviceWorker, /const CACHE = 'physchem-v\d+'/);
});
