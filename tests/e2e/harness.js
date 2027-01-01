/**
 * E2E Test Harness for Linux Game Launcher v1.0
 * Provides mock Electron runtime, simulated DOM sandbox, HTML parser,
 * filesystem verification, and network byte-range probing.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');
const vm = require('vm');
const https = require('https');
const http = require('http');
const crypto = require('crypto');
const { spawnSync } = require('child_process');

const PROJECT_ROOT = path.resolve(__dirname, '../..');
const MAIN_JS_PATH = path.join(PROJECT_ROOT, 'main.js');
const INDEX_HTML_PATH = path.join(PROJECT_ROOT, 'index.html');

class MockClassList {
  constructor(element) {
    this.element = element;
  }
  add(...classes) {
    const set = new Set((this.element.className || '').split(/\s+/).filter(Boolean));
    for (const c of classes) set.add(c);
    this.element.className = Array.from(set).join(' ');
  }
  remove(...classes) {
    const set = new Set((this.element.className || '').split(/\s+/).filter(Boolean));
    for (const c of classes) set.delete(c);
    this.element.className = Array.from(set).join(' ');
  }
  contains(c) {
    const set = new Set((this.element.className || '').split(/\s+/).filter(Boolean));
    return set.has(c);
  }
  toggle(c) {
    if (this.contains(c)) this.remove(c);
    else this.add(c);
  }
}

/**
 * Lightweight Mock DOM Element for UI sandbox testing
 */
class MockElement {
  constructor(tag, id = '') {
    this.tagName = tag.toUpperCase();
    this.id = id;
    this.dataset = {};
    this.children = [];
    this._innerHTML = '';
    this.innerText = '';
    this.textContent = '';
    this.className = '';
    this.value = '';
    this.style = {};
    this.attributes = {};
    this.listeners = {};
    this.classList = new MockClassList(this);
  }

  set innerHTML(val) {
    this._innerHTML = val;
    this.innerText = val ? val.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim() : '';
    this.textContent = this.innerText;
  }

  get innerHTML() {
    return this._innerHTML;
  }

  setAttribute(k, v) {
    this.attributes[k] = String(v);
    if (k === 'class') this.className = String(v);
    if (k === 'value') this.value = String(v);
  }

  getAttribute(k) {
    return this.attributes[k] !== undefined ? this.attributes[k] : null;
  }

  removeAttribute(k) {
    delete this.attributes[k];
  }

  appendChild(child) {
    if (child) this.children.push(child);
    return child;
  }

  addEventListener(event, fn) {
    if (!this.listeners[event]) this.listeners[event] = [];
    this.listeners[event].push(fn);
  }

  dispatchEvent(event) {
    const list = this.listeners[event.type || event] || [];
    for (const fn of list) fn(event);
  }

  focus() {}
  click() {
    this.dispatchEvent({ type: 'click', target: this });
  }

  querySelectorAll(selector) {
    // Basic selector support for button, option, .class, [attr]
    const results = [];
    function search(node) {
      if (!node) return;
      if (matchesSelector(node, selector)) {
        results.push(node);
      }
      for (const child of node.children) {
        search(child);
      }
    }
    for (const child of this.children) {
      search(child);
    }
    return results;
  }

  querySelector(selector) {
    const all = this.querySelectorAll(selector);
    return all.length > 0 ? all[0] : null;
  }
}

function matchesSelector(node, sel) {
  if (!sel) return false;
  sel = sel.trim();
  if (sel.startsWith('.')) {
    const cls = sel.slice(1);
    return (node.className || '').split(/\s+/).includes(cls);
  }
  if (sel.startsWith('#')) {
    return node.id === sel.slice(1);
  }
  if (sel.startsWith('[') && sel.endsWith(']')) {
    const attr = sel.slice(1, -1);
    if (attr.includes('*=')) {
      const [k, v] = attr.split('*=').map(s => s.replace(/['"]/g, '').trim());
      return (node.getAttribute(k) || '').includes(v);
    }
    return node.getAttribute(attr) !== null;
  }
  return node.tagName.toLowerCase() === sel.toLowerCase();
}

/**
 * Create a backend sandbox running main.js
 */
function createMainContext() {
  const ipcHandlers = {};
  const ipcListeners = {};

  const electronMock = {
    app: {
      on: () => {},
      whenReady: () => Promise.resolve(),
      getPath: (name) => {
        if (name === 'userData') return path.join(os.homedir(), '.config', 'linux-game-launcher');
        return PROJECT_ROOT;
      },
      quit: () => {}
    },
    BrowserWindow: class {
      constructor() {
        this.webContents = {
          send: (channel, ...args) => {
            const handlers = ipcListeners[channel] || [];
            for (const h of handlers) h(null, ...args);
          }
        };
      }
      loadFile() {}
      loadURL() {}
      on() {}
      once() {}
      maximize() {}
      setFullScreen() {}
      isFullScreen() { return false; }
      show() {}
      isDestroyed() { return false; }
    },
    ipcMain: {
      handle: (channel, fn) => {
        ipcHandlers[channel] = fn;
      },
      on: (channel, fn) => {
        if (!ipcListeners[channel]) ipcListeners[channel] = [];
        ipcListeners[channel].push(fn);
      }
    },
    dialog: {
      showOpenDialog: () => Promise.resolve({ canceled: true, filePaths: [] }),
      showErrorBox: () => {}
    },
    screen: {
      getPrimaryDisplay: () => ({ workAreaSize: { width: 1920, height: 1080 } })
    },
    shell: {
      openPath: () => Promise.resolve(),
      openExternal: () => Promise.resolve()
    }
  };

  const customHttps = Object.create(https);
  const origHttpsGet = https.get.bind(https);
  customHttps.get = function(url, options, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }
    options = Object.assign({}, options, { timeout: 4000 });
    const req = origHttpsGet(url, options, callback);
    req.on('timeout', () => {
      req.destroy(new Error('Network timeout'));
    });
    return req;
  };

  const customHttp = Object.create(http);
  const origHttpGet = http.get.bind(http);
  customHttp.get = function(url, options, callback) {
    if (typeof options === 'function') {
      callback = options;
      options = {};
    }
    options = Object.assign({}, options, { timeout: 4000 });
    const req = origHttpGet(url, options, callback);
    req.on('timeout', () => {
      req.destroy(new Error('Network timeout'));
    });
    return req;
  };

  const code = fs.readFileSync(MAIN_JS_PATH, 'utf8');
  const sandbox = {
    require: (id) => {
      if (id === 'electron') return electronMock;
      if (id === 'https') return customHttps;
      if (id === 'http') return customHttp;
      return require(id);
    },
    module: { exports: {} },
    exports: {},
    process,
    console: {
      log: () => {},
      warn: () => {},
      error: () => {},
      info: () => {}
    },
    __dirname: PROJECT_ROOT,
    __filename: MAIN_JS_PATH,
    Buffer,
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  vm.createContext(sandbox);
  vm.runInContext(code, sandbox);

  return {
    sandbox,
    getVar: (name) => {
      try {
        return vm.runInContext(name, sandbox);
      } catch (e) {
        return undefined;
      }
    },
    setVar: (name, val) => {
      sandbox._temp_setVar = val;
      try {
        vm.runInContext(`${name} = _temp_setVar; delete _temp_setVar;`, sandbox);
      } catch (e) {
        sandbox[name] = val;
        delete sandbox._temp_setVar;
      }
    },
    callFunc: (name, ...args) => {
      const fn = vm.runInContext(name, sandbox);
      if (typeof fn !== 'function') throw new Error(`${name} is not a function in main.js`);
      return fn(...args);
    },
    searchRemoteGames: async (queryOrObj, maybePlatform, regions, maxResults) => {
      let q = queryOrObj;
      let p = maybePlatform !== undefined ? maybePlatform : 'all';
      if (queryOrObj && typeof queryOrObj === 'object') {
        q = queryOrObj.query || '';
        p = ('platform' in queryOrObj) ? queryOrObj.platform : 'all';
      }
      const fn = vm.runInContext('searchRemoteGames', sandbox);
      return await fn(q, p, regions, maxResults);
    },
    sanitizeAndEnrichLibrary: (rawGames) => {
      const fn = vm.runInContext('sanitizeAndEnrichLibrary', sandbox);
      const res = fn(rawGames);
      return res && res.games ? res.games : res;
    },
    ipcHandlers
  };
}

/**
 * Create a frontend UI sandbox running index.html client script
 */
function createUiContext(initialData = {}) {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const scriptMatches = [...html.matchAll(/<script(?![^>]*src=)[^>]*>([\s\S]*?)<\/script>/gi)];
  if (scriptMatches.length < 2) {
    throw new Error('Could not find application script in index.html');
  }
  const appScript = scriptMatches[1][1];

  class MockAudioContext {
    constructor() {
      this.destination = {};
      this.currentTime = 0;
      this.state = 'running';
      this.sampleRate = 44100;
    }
    resume() {
      this.state = 'running';
      return Promise.resolve();
    }
    close() {
      this.state = 'closed';
      return Promise.resolve();
    }
    createOscillator() {
      return {
        connect() {},
        start() {},
        stop() {},
        type: 'sine',
        frequency: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {}
        }
      };
    }
    createGain() {
      return {
        connect() {},
        gain: {
          setValueAtTime() {},
          linearRampToValueAtTime() {},
          exponentialRampToValueAtTime() {}
        }
      };
    }
    createBuffer(channels, length, sampleRate) {
      return {
        getChannelData: () => new Float32Array(length || 1024)
      };
    }
    createBufferSource() {
      return {
        buffer: null,
        connect() {},
        start() {},
        stop() {}
      };
    }
    createBiquadFilter() {
      return {
        type: 'bandpass',
        frequency: { setValueAtTime() {}, exponentialRampToValueAtTime() {} },
        Q: { setValueAtTime() {} },
        connect() {}
      };
    }
    createAnalyser() {
      return {
        fftSize: 64,
        frequencyBinCount: 32,
        getByteFrequencyData(arr) { if (arr) arr.fill(128); },
        connect() {}
      };
    }
    createDelay() {
      return {
        delayTime: { setValueAtTime() {} },
        connect() {}
      };
    }
  }

  const domElements = {};
  function getOrCreateElement(id, tag = 'div') {
    if (!domElements[id]) {
      domElements[id] = new MockElement(tag, id);
    }
    return domElements[id];
  }

  // Pre-populate core known UI IDs
  getOrCreateElement('platform-list', 'div');
  getOrCreateElement('games-container', 'div');
  getOrCreateElement('platform-count', 'span');
  getOrCreateElement('active-filter-label', 'span');
  getOrCreateElement('downloader-platform-select', 'select');
  getOrCreateElement('downloader-quick-pills', 'div');
  getOrCreateElement('downloader-search-input', 'input');
  getOrCreateElement('modal-game-downloader', 'div');
  getOrCreateElement('gr-platform-select', 'select');
  getOrCreateElement('platform-datalist', 'datalist');

  const documentMock = {
    getElementById: (id) => getOrCreateElement(id),
    createElement: (tag) => new MockElement(tag),
    querySelectorAll: (sel) => {
      const results = [];
      for (const el of Object.values(domElements)) {
        if (matchesSelector(el, sel)) results.push(el);
        results.push(...el.querySelectorAll(sel));
      }
      return results;
    },
    querySelector: (sel) => {
      for (const el of Object.values(domElements)) {
        if (matchesSelector(el, sel)) return el;
        const sub = el.querySelector(sel);
        if (sub) return sub;
      }
      return null;
    },
    addEventListener: () => {},
    body: new MockElement('body')
  };

  const ipcRendererMock = {
    on: () => {},
    send: () => {},
    invoke: () => Promise.resolve()
  };

  const windowMock = {
    require: (id) => (id === 'electron' ? { ipcRenderer: ipcRendererMock } : require(id)),
    document: documentMock,
    addEventListener: () => {},
    removeEventListener: () => {},
    requestAnimationFrame: () => {},
    cancelAnimationFrame: () => {},
    localStorage: {
      _data: {},
      getItem(k) { return this._data[k] !== undefined ? this._data[k] : null; },
      setItem(k, v) { this._data[k] = String(v); },
      removeItem(k) { delete this._data[k]; }
    },
    sessionStorage: {
      _data: {},
      getItem(k) { return this._data[k] !== undefined ? this._data[k] : null; },
      setItem(k, v) { this._data[k] = String(v); },
      removeItem(k) { delete this._data[k]; }
    },
    Audio: class { play() {} pause() {} },
    AudioContext: MockAudioContext,
    webkitAudioContext: MockAudioContext,
    navigator: { userAgent: 'Mozilla/5.0 Linux' },
    electronAPI: ipcRendererMock,
    electron: { ipcRenderer: ipcRendererMock },
    ipcRenderer: ipcRendererMock,
    location: { reload: () => {} }
  };

  const sandbox = {
    window: windowMock,
    document: documentMock,
    navigator: windowMock.navigator,
    localStorage: windowMock.localStorage,
    sessionStorage: windowMock.sessionStorage,
    Audio: windowMock.Audio,
    AudioContext: MockAudioContext,
    webkitAudioContext: MockAudioContext,
    electronAPI: ipcRendererMock,
    electron: { ipcRenderer: ipcRendererMock },
    ipcRenderer: ipcRendererMock,
    requestAnimationFrame: windowMock.requestAnimationFrame,
    cancelAnimationFrame: windowMock.cancelAnimationFrame,
    console: { log: () => {}, warn: () => {}, error: () => {} },
    setTimeout,
    clearTimeout,
    setInterval,
    clearInterval
  };

  vm.createContext(sandbox);
  vm.runInContext(appScript, sandbox);

  return {
    sandbox,
    domElements,
    document: documentMock,
    getVar: (name) => {
      try {
        return vm.runInContext(name, sandbox);
      } catch (e) {
        return undefined;
      }
    },
    setVar: (name, val) => {
      sandbox._temp_setVar = val;
      try {
        vm.runInContext(`${name} = _temp_setVar; delete _temp_setVar;`, sandbox);
      } catch (e) {
        sandbox[name] = val;
        delete sandbox._temp_setVar;
      }
    },
    callFunc: (name, ...args) => {
      const fn = vm.runInContext(name, sandbox);
      if (typeof fn !== 'function') throw new Error(`${name} is not a function in index.html`);
      return fn(...args);
    }
  };
}

/**
 * Static HTML Inspection Utilities
 */
function parseHtmlDocument() {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  // Extract <select id="downloader-platform-select">...</select>
  const dlSelectMatch = html.match(/<select[^>]*id=["']downloader-platform-select["'][^>]*>([\s\S]*?)<\/select>/i);
  const dlSelectHtml = dlSelectMatch ? dlSelectMatch[1] : '';
  const dlOptions = [...dlSelectHtml.matchAll(/<option[^>]*value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi)].map(m => ({
    value: m[1],
    text: m[2].trim()
  }));

  // Extract <div id="downloader-quick-pills">...</div>
  const pillsMatch = html.match(/<div[^>]*id=["']downloader-quick-pills["'][^>]*>([\s\S]*?)<\/div>/i);
  const pillsHtml = pillsMatch ? pillsMatch[1] : '';
  const pills = [...pillsHtml.matchAll(/<button[^>]*onclick=(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/button>/gi)].map(m => ({
    onclick: m[1] || m[2] || '',
    text: m[3].trim()
  }));

  // Extract <select id="gr-platform-select">...</select>
  const grSelectMatch = html.match(/<select[^>]*id=["']gr-platform-select["'][^>]*>([\s\S]*?)<\/select>/i);
  const grSelectHtml = grSelectMatch ? grSelectMatch[1] : '';
  const grOptions = [...grSelectHtml.matchAll(/<option[^>]*value=["']([^"']*)["'][^>]*>([\s\S]*?)<\/option>/gi)].map(m => ({
    value: m[1],
    text: m[2].trim()
  }));

  return {
    html,
    dlOptions,
    pills,
    grOptions
  };
}

/**
 * File Checksum Verification
 */
function getFileChecksum(filePath, algorithm = 'md5') {
  if (!fs.existsSync(filePath)) return null;
  const buffer = fs.readFileSync(filePath);
  return crypto.createHash(algorithm).update(buffer).digest('hex');
}

/**
 * Live HTTP/HTTPS Byte-Range Probing
 */
function probeHttpByteRange(targetUrl, rangeHeader = 'bytes=0-63', maxRedirects = 5, retriesLeft = 2) {
  return new Promise((resolve) => {
    function request(currentUrl, redirectsLeft) {
      if (redirectsLeft < 0) {
        return resolve({ statusCode: 599, error: 'Too many redirects', headers: {} });
      }

      let parsed;
      try {
        parsed = new URL(currentUrl);
      } catch (err) {
        return resolve({ statusCode: 598, error: err.message, headers: {} });
      }

      const client = parsed.protocol === 'https:' ? https : http;
      const options = {
        hostname: parsed.hostname,
        port: parsed.port || (parsed.protocol === 'https:' ? 443 : 80),
        path: parsed.pathname + parsed.search,
        method: 'GET',
        headers: {
          'Range': rangeHeader,
          'User-Agent': 'Mozilla/5.0 LinuxGameLauncherE2E/1.0',
          'Connection': 'close'
        },
        timeout: 10000
      };

      let resolved = false;
      function finish(res, chunks) {
        if (resolved) return;
        resolved = true;
        const body = Buffer.concat(chunks);
        resolve({
          statusCode: res.statusCode,
          headers: res.headers,
          contentLength: res.headers['content-length'],
          contentRange: res.headers['content-range'],
          bytesReceived: body.length
        });
      }

      const req = client.request(options, (res) => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
          res.resume();
          const redirectUrl = new URL(res.headers.location, currentUrl).toString();
          return request(redirectUrl, redirectsLeft - 1);
        }

        if (res.statusCode >= 500 && retriesLeft > 0) {
          res.resume();
          setTimeout(() => {
            probeHttpByteRange(targetUrl, rangeHeader, maxRedirects, retriesLeft - 1).then(resolve);
          }, 800);
          return;
        }

        let expectedBytes = 64;
        const rangeMatch = (rangeHeader || '').match(/bytes=(\d+)-(\d+)/);
        if (rangeMatch) {
          expectedBytes = Math.max(1, parseInt(rangeMatch[2], 10) - parseInt(rangeMatch[1], 10) + 1);
        }

        const chunks = [];
        let total = 0;
        res.on('data', (c) => {
          chunks.push(c);
          total += c.length;
          if (total >= expectedBytes) {
            res.destroy();
            finish(res, chunks);
          }
        });
        res.on('end', () => finish(res, chunks));
      });

      req.on('timeout', () => {
        req.destroy();
        if (retriesLeft > 0) {
          setTimeout(() => {
            probeHttpByteRange(targetUrl, rangeHeader, maxRedirects, retriesLeft - 1).then(resolve);
          }, 800);
          return;
        }
        if (!resolved) {
          resolved = true;
          resolve({ statusCode: 504, error: 'Request timeout', headers: {} });
        }
      });

      req.on('error', (err) => {
        if (retriesLeft > 0) {
          setTimeout(() => {
            probeHttpByteRange(targetUrl, rangeHeader, maxRedirects, retriesLeft - 1).then(resolve);
          }, 800);
          return;
        }
        if (!resolved) {
          resolved = true;
          resolve({ statusCode: 597, error: err.message, headers: {} });
        }
      });

      req.end();
    }

    request(targetUrl, maxRedirects);
  });
}

/**
 * Assertion Utilities
 */
function assert(condition, message) {
  if (!condition) {
    const err = new Error(message || 'Assertion failed');
    err.name = 'AssertionError';
    throw err;
  }
}

assert.equal = function(actual, expected, message) {
  if (actual !== expected) {
    const err = new Error(message || `Expected: ${JSON.stringify(expected)}, Actual: ${JSON.stringify(actual)}`);
    err.name = 'AssertionError';
    throw err;
  }
};

assert.notEqual = function(actual, expected, message) {
  if (actual === expected) {
    const err = new Error(message || `Expected actual not to equal ${JSON.stringify(expected)}`);
    err.name = 'AssertionError';
    throw err;
  }
};

assert.deepEqual = function(actual, expected, message) {
  const actualStr = JSON.stringify(actual);
  const expectedStr = JSON.stringify(expected);
  if (actualStr !== expectedStr) {
    const err = new Error(message || `Deep equality mismatch:\nExpected: ${expectedStr}\nActual:   ${actualStr}`);
    err.name = 'AssertionError';
    throw err;
  }
};

assert.includes = function(haystack, needle, message) {
  if (!haystack || !haystack.includes(needle)) {
    const err = new Error(message || `Expected haystack to include ${JSON.stringify(needle)}`);
    err.name = 'AssertionError';
    throw err;
  }
};

assert.match = function(text, regex, message) {
  if (!regex.test(text)) {
    const err = new Error(message || `Text does not match pattern ${regex}: ${text}`);
    err.name = 'AssertionError';
    throw err;
  }
};

module.exports = {
  PROJECT_ROOT,
  MAIN_JS_PATH,
  INDEX_HTML_PATH,
  MockElement,
  createMainContext,
  createUiContext,
  parseHtmlDocument,
  getFileChecksum,
  probeHttpByteRange,
  assert
};
