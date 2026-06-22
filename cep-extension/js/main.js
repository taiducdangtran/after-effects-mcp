/**
 * After Effects MCP CEP Panel — main.js
 */

let csInterface;
let pollInterval = null;
let isRunning = false;
let processedCount = 0;

// ---- UI helpers ----

function log(message, cls) {
  const container = document.getElementById('log');
  if (!container) return;
  const entry = document.createElement('div');
  entry.className = 'log-entry' + (cls ? ' ' + cls : '');
  const ts = new Date().toLocaleTimeString();
  entry.textContent = '[' + ts + '] ' + message;
  container.appendChild(entry);
  container.scrollTop = container.scrollHeight;
  while (container.children.length > 120) container.removeChild(container.firstChild);
}

function clearLog() {
  const container = document.getElementById('log');
  if (container) container.innerHTML = '';
}

function setBridgeDot(cls) {
  const dot = document.getElementById('bridgeDot');
  if (dot) dot.className = 'status-dot ' + cls;
}

function setAeDot(cls, text) {
  const dot = document.getElementById('aeDot');
  if (dot) dot.className = 'status-dot ' + cls;
  const el = document.getElementById('aeText');
  if (el && text) el.textContent = text;
}

// ---- License ----

var licFs   = (typeof require === 'function') ? require('fs')   : null;
var licOs   = (typeof require === 'function') ? require('os')   : null;
var licPath = (typeof require === 'function') ? require('path') : null;

function licenseDir()     { return licPath.join(licOs.homedir(), '.ae-mcp'); }
function licenseKeyPath() { return licPath.join(licenseDir(), 'license.key'); }

function maskKey(k) {
  if (!k) return '';
  return k.length <= 8 ? k : k.slice(0, 4) + '…' + k.slice(-4);
}

function setLicenseState(text, color) {
  var el = document.getElementById('licenseState');
  if (!el) return;
  el.textContent = text;
  el.style.color = color || '';
}

var licenseActive = false;

function setActivateBtn(active) {
  var btn = document.getElementById('btnActivate');
  if (!btn) return;
  if (active) {
    btn.textContent = 'Deactivate License';
    btn.className = 'danger';
  } else {
    btn.textContent = 'Activate License';
    btn.className = 'primary';
  }
}

function refreshLicenseState() {
  if (!licFs) { setLicenseState('File access unavailable'); return; }
  try {
    var p = licenseKeyPath();
    if (licFs.existsSync(p)) {
      var key = licFs.readFileSync(p, 'utf-8').trim();
      if (key) {
        setLicenseState('Active · ' + maskKey(key), '#61e8a6');
        licenseActive = true;
        setActivateBtn(true);
        var input = document.getElementById('licenseKey');
        if (input) { if (!input.value) input.value = key; input.disabled = true; }
        return;
      }
    }
    setLicenseState('Not activated', '#ffd76b');
    licenseActive = false;
    setActivateBtn(false);
  } catch (e) {
    setLicenseState('Unknown');
    licenseActive = false;
    setActivateBtn(false);
  }
}

function saveKeyFile(key) {
  var dir = licenseDir();
  if (!licFs.existsSync(dir)) licFs.mkdirSync(dir, { recursive: true, mode: 0o700 });
  licFs.writeFileSync(licenseKeyPath(), key + '\n', { mode: 0o600 });
}

function activateLicense() {
  var input = document.getElementById('licenseKey');
  if (licenseActive) {
    try {
      if (licFs.existsSync(licenseKeyPath())) licFs.unlinkSync(licenseKeyPath());
    } catch (e) {}
    licenseActive = false;
    setLicenseState('Not activated', '#ffd76b');
    setActivateBtn(false);
    if (input) { input.value = ''; input.disabled = false; }
    log('License deactivated', 'ok');
    return;
  }
  var key = input ? input.value.trim() : '';
  if (!key) { log('Enter a license key first', 'err'); return; }
  if (!licFs) { log('File access unavailable — cannot save key', 'err'); return; }
  try {
    saveKeyFile(key);
    licenseActive = true;
    setActivateBtn(true);
    if (input) input.disabled = true;
    log('License key saved to ' + licenseKeyPath(), 'ok');
    log('Restart After Effects + the MCP client to apply.', 'ok');
    refreshLicenseState();
  } catch (e) {
    log('Could not save license key: ' + e, 'err');
  }
}

// ---- MCP bridge ----

function evalScript(script, callback) {
  csInterface.evalScript(script, callback || function() {});
}

function updateStatus() {
  evalScript('getMCPStatus()', function(result) {
    try {
      var data = JSON.parse(result);
      var aeVer = data.aeVersion || '—';
      setAeDot('connected', 'v' + aeVer);
      if (data.processedCount !== undefined) {
        processedCount = data.processedCount;
        var c = document.getElementById('cmdCount');
        if (c) c.textContent = String(processedCount);
      }
    } catch (e) {
      setAeDot('error', 'Error');
    }
  });
}

function startPolling() {
  if (pollInterval) return;
  isRunning = true;
  setBridgeDot('connected');
  document.getElementById('bridgeText').textContent = 'Running';

  pollInterval = setInterval(function() {
    evalScript('processCommands()', function(result) {
      try {
        var data = JSON.parse(result);
        if (data.processed > 0) {
          processedCount += data.processed;
          var c = document.getElementById('cmdCount');
          if (c) c.textContent = String(processedCount);
          log('Processed ' + data.processed + ' command(s)', 'cmd');
        }
      } catch (e) {}
    });
  }, 100);

  log('Bridge started — polling for commands', 'ok');
  updateStatus();
}

function stopPolling() {
  if (pollInterval) { clearInterval(pollInterval); pollInterval = null; }
  isRunning = false;
  setBridgeDot('waiting');
  document.getElementById('bridgeText').textContent = 'Stopped';
  log('Bridge stopped');
}

function startMCP() {
  if (isRunning) return;
  evalScript('initMCP()', function(result) {
    try {
      var data = JSON.parse(result);
      if (data.success) {
        startPolling();
      } else {
        log('Failed to initialize MCP', 'err');
        setBridgeDot('error');
        document.getElementById('bridgeText').textContent = 'Init failed';
      }
    } catch (e) {
      log('Error starting MCP: ' + e, 'err');
    }
  });
}

function stopMCP() {
  if (!isRunning) return;
  stopPolling();
  evalScript('stopMCP()', function() { updateStatus(); });
}

function cleanup() {
  evalScript('cleanupProcessedFiles()', function(result) {
    try {
      var data = JSON.parse(result);
      log('Cleaned up ' + data.cleaned + ' old file(s)', 'ok');
    } catch (e) {
      log('Error during cleanup: ' + e, 'err');
    }
  });
}

// ---- Init ----

function readPluginVersion() {
  try {
    var fs = require('fs');
    var xml = fs.readFileSync(__dirname + '/../CSXS/manifest.xml', 'utf8');
    var m = xml.match(/ExtensionBundleVersion="([^"]+)"/);
    if (m) document.getElementById('pluginVersion').textContent = m[1];
  } catch (e) {}
}

function init() {
  csInterface = new CSInterface();
  readPluginVersion();

  document.getElementById('btnActivate').addEventListener('click', activateLicense);
  document.getElementById('btnRestart').addEventListener('click', function() {
    stopMCP();
    setTimeout(startMCP, 300);
  });
  document.getElementById('btnClear').addEventListener('click', clearLog);

  refreshLicenseState();

  // Probe AE version immediately
  evalScript('getMCPStatus()', function(result) {
    try {
      var data = JSON.parse(result);
      if (data.aeVersion) setAeDot('connected', 'v' + data.aeVersion);
    } catch (e) {}
  });

  setInterval(updateStatus, 5000);
  log('AE MCP Panel loaded');
}

document.addEventListener('DOMContentLoaded', function() {
  init();
  setTimeout(function() {
    if (!isRunning) startMCP();
  }, 1000);
});

window.addEventListener('beforeunload', function() {
  stopPolling();
});
