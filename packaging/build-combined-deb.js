#!/usr/bin/env node
/*
 * Build a single combined .deb = UniShield360 agent + Metricbeat (OSS).
 *
 * The metricbeat part is taken from a "base" unishield-metric-agent .deb
 * (already rebranded: service `unishield-metric-agent`, path /usr/share/metricbeat-oss).
 * For a non-native arch we swap only the metricbeat ELF binary with the real
 * binary from the matching official Elastic .deb, and we patch the control
 * `Architecture:` field. Everything else (config, unit files, modules.d) is
 * architecture independent and is reused as-is.
 *
 * Usage:
 *   node packaging/build-combined-deb.js \
 *     --agent <wazuh-agent_..._arm64.deb> \
 *     --mb-base <unishield-metric-agent_..._amd64.deb> \
 *     --mb-archdeb <metricbeat-oss-...-arm64.deb> \
 *     --control <unishield-agent-combined_..._amd64.deb> \
 *     --arch arm64 \
 *     --out <unishield-agent-combined_..._arm64.deb>
 *
 * XZ decoding: uses the pure-JS `xz-decompress` module if resolvable
 * (set XZ_MODULE_DIR=.../node_modules), otherwise falls back to the `xz`
 * command line tool.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const z = require('zlib');
const { execFileSync } = require('child_process');

function arg(name, def) {
  const i = process.argv.indexOf('--' + name);
  return i !== -1 && i + 1 < process.argv.length ? process.argv[i + 1] : def;
}

const AGENT = arg('agent');
const MB_BASE = arg('mb-base');
const MB_ARCHDEB = arg('mb-archdeb');
const CONTROL = arg('control');
const ARCH = arg('arch');
const OUT = arg('out');
if (!AGENT || !MB_BASE || !CONTROL || !ARCH || !OUT) {
  console.error('Missing args. See header for usage.');
  process.exit(2);
}

const MB_BIN_NAME = 'usr/share/metricbeat-oss/metricbeat';
// Candidate binary paths inside the official Elastic .deb.
const ARCH_BIN_CANDIDATES = [
  'usr/share/metricbeat/bin/metricbeat',
  'usr/share/metricbeat/metricbeat',
  'usr/bin/metricbeat'
];

/* ---------------- ar (DEB) ---------------- */
function arParse(buf) {
  const out = {};
  let i = 8;
  while (i + 60 <= buf.length) {
    const name = buf.toString('ascii', i, i + 16).trim().replace(/\/$/, '');
    const size = parseInt(buf.toString('ascii', i + 48, i + 58).trim(), 10);
    out[name] = buf.slice(i + 60, i + 60 + size);
    i += 60 + size + (size % 2);
  }
  return out;
}
function arBuild(entries) {
  const parts = [Buffer.from('!<arch>\n', 'ascii')];
  for (const e of entries) {
    const name = (e.name + ' ').padEnd(16, ' ').slice(0, 16);
    const hdr =
      name +
      '0'.padEnd(12, ' ') +
      '0'.padEnd(6, ' ') +
      '0'.padEnd(6, ' ') +
      '100644'.padEnd(8, ' ') +
      String(e.data.length).padEnd(10, ' ') +
      '`\n';
    parts.push(Buffer.from(hdr, 'ascii'));
    parts.push(e.data);
    if (e.data.length % 2) parts.push(Buffer.from('\n', 'ascii'));
  }
  return Buffer.concat(parts);
}

/* ---------------- compression ---------------- */
// Node < 22.15 has no zlib zstd support, so fall back to the `zstd` CLI.
// (This build host runs Node 22.14; the previous script silently required a
// newer Node / crashed with "zstandard decompression is not implemented".)
let zstdCli;
function findZstdCli() {
  if (zstdCli !== undefined) return zstdCli;
  const candidates = ['zstd', 'C:\\msys64\\ucrt64\\bin\\zstd.exe', '/usr/bin/zstd'];
  for (const c of candidates) {
    try {
      execFileSync(c, ['--version'], { stdio: 'ignore' });
      zstdCli = c;
      return zstdCli;
    } catch (_) { /* try next */ }
  }
  zstdCli = null;
  return zstdCli;
}
function zstdRun(args, buf) {
  // File-to-file (no stdout pipe): piping ~30-60 MB through a Windows pipe
  // fails with "zstd: Write error: No space left on device".
  const cli = findZstdCli();
  if (!cli) throw new Error('zstd CLI not found (needed: Node < 22.15 has no zlib zstd)');
  const base = path.join(require('os').tmpdir(), 'u360-zstd-' + process.pid + '-' + Date.now());
  const tmpIn = base + '.in.zst';
  const tmpOut = base + '.out';
  fs.writeFileSync(tmpIn, buf);
  try {
    execFileSync(cli, [...args, tmpIn, '-o', tmpOut, '-q', '-f'], { maxBuffer: 64 * 1024 * 1024 });
    return fs.readFileSync(tmpOut);
  } finally {
    try { fs.unlinkSync(tmpIn); } catch (_) {}
    try { fs.unlinkSync(tmpOut); } catch (_) {}
  }
}
function zstdDecompress(buf) {
  if (typeof z.zstdDecompressSync === 'function') return z.zstdDecompressSync(buf);
  return zstdRun(['-d'], buf);
}
function zstdCompress(buf) {
  if (typeof z.zstdCompressSync === 'function') return z.zstdCompressSync(buf);
  return zstdRun(['-3'], buf);
}

let xzModule = null;
function getXz() {
  if (xzModule) return xzModule;
  const dir = process.env.XZ_MODULE_DIR;
  if (dir) xzModule = require(path.join(dir, 'xz-decompress'));
  else xzModule = require('xz-decompress');
  return xzModule;
}
async function decompressMember(name, buf) {
  if (/\.zst$/.test(name)) return zstdDecompress(buf);
  if (/\.gz$/.test(name) && /\.tar\.gz$/.test(name)) return z.gunzipSync(buf);
  if (/\.xz$/.test(name)) {
    try {
      const { XzReadableStream } = getXz();
      const stream = new XzReadableStream(new Blob([buf]).stream());
      const ab = await new Response(stream).arrayBuffer();
      return Buffer.from(ab);
    } catch (e) {
      // Fallback to the xz CLI if the module is not installed.
      const tmpIn = path.join(require('os').tmpdir(), 'u360-in-' + process.pid + '.xz');
      fs.writeFileSync(tmpIn, buf);
      const out = execFileSync('xz', ['-dc', tmpIn], { maxBuffer: 1024 * 1024 * 1024 });
      fs.unlinkSync(tmpIn);
      return out;
    }
  }
  return buf;
}
function compressLike(name, buf) {
  if (/\.zst$/.test(name)) return zstdCompress(buf);
  if (/\.gz$/.test(name)) return z.gzipSync(buf, { level: 9 });
  throw new Error('Unsupported control compression: ' + name);
}
function findDataMember(A) {
  return Object.keys(A).find((k) => /^data\.tar(\.(zst|gz|xz))?$/.test(k)) || 'data.tar.zst';
}
function findControlMember(A) {
  return Object.keys(A).find((k) => /^control\.tar(\.(zst|gz|xz))?$/.test(k)) || 'control.tar.zst';
}

/* ---------------- tar ---------------- */
function parseOctal(b) {
  return parseInt(b.toString('ascii').replace(/\0/g, '').trim() || '0', 8);
}
function splitTar(buf) {
  const recs = [];
  let off = 0;
  let pending = [];
  while (off + 512 <= buf.length) {
    const hdr = buf.slice(off, off + 512);
    if (hdr.every((b) => b === 0)) break;
    const size = parseOctal(hdr.slice(124, 136));
    const total = 512 + Math.ceil(size / 512) * 512;
    const recBuf = buf.slice(off, off + total);
    off += total;
    const tf = String.fromCharCode(hdr[156]);
    if (tf === 'L' || tf === 'K' || tf === 'x' || tf === 'g') {
      pending.push({ buf: recBuf, hdr, tf, size });
      continue;
    }
    let name = hdr.toString('ascii', 0, 100).replace(/\0.*$/, '');
    const longRec = pending.find((p) => p.tf === 'L');
    if (longRec) name = longRec.buf.slice(512, 512 + longRec.size).toString('utf8').replace(/\0.*$/, '');
    const extLen = pending.reduce((a, p) => a + p.buf.length, 0);
    recs.push({
      name: name.replace(/^\.\//, ''),
      bytes: Buffer.concat([...pending.map((p) => p.buf), recBuf]),
      extLen,
      hdr,
      size,
      type: tf
    });
    pending = [];
  }
  return recs;
}
function dataOf(rec) {
  const start = rec.extLen + 512;
  return rec.bytes.slice(start, start + rec.size);
}
function rebuildRecord(rec, newData) {
  const hdr = Buffer.from(rec.hdr);
  const sizeStr = newData.length.toString(8).padStart(11, '0');
  Buffer.from(sizeStr, 'ascii').copy(hdr, 124);
  hdr[135] = 0x20;
  for (let i = 148; i < 156; i++) hdr[i] = 0x20;
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += hdr[i];
  const cks = sum.toString(8).padStart(6, '0');
  Buffer.from(cks, 'ascii').copy(hdr, 148);
  hdr[154] = 0x00;
  hdr[155] = 0x20;
  const pad = (512 - (newData.length % 512)) % 512;
  return Buffer.concat([rec.bytes.slice(0, rec.extLen), hdr, newData, Buffer.alloc(pad)]);
}
// Rebuild a record with new contents AND update `size`, so a later dataOf()
// on the same in-memory record does not read a stale header length and
// truncate the text (e.g. a record patched twice: rebrand + postinst block).
function withData(rec, newData) {
  return Object.assign({}, rec, { bytes: rebuildRecord(rec, newData), size: newData.length });
}
function elfMachine(buf) {
  if (buf.length < 20 || buf[0] !== 0x7f || buf[1] !== 0x45) return 'not-ELF';
  const machine = buf.readUInt16LE(18);
  return ({ 0x3e: 'x86_64', 0xb7: 'aarch64' })[machine] || ('0x' + machine.toString(16));
}

/* ---------------- systemd unit rebrand: wazuh-agent -> unishield-agent ---------------- */
// Upstream units/init scripts dropped from the package. A leftover SysV init
// script would make systemd's sysv-generator recreate wazuh-agent.service.
const LEGACY_AGENT_UNIT_PATHS = new Set([
  'etc/systemd/system/wazuh-agent.service',
  'usr/lib/systemd/system/wazuh-agent.service',
  'etc/init.d/wazuh-agent',
  'etc/rc.d/init.d/wazuh-agent'
]);
const AGENT_UNIT_NAME = 'usr/lib/systemd/system/unishield-agent.service';

function octalField(n, len) {
  return n.toString(8).padStart(len - 1, '0') + '\0';
}
// Build a fresh ustar record (regular file, root:root) for the injected unit,
// which does not come from any source archive.
function makeTarRecord(name, data, mode) {
  if (Buffer.byteLength(name, 'utf8') >= 100) throw new Error('tar name too long: ' + name);
  const hdr = Buffer.alloc(512);
  hdr.write(name, 0, 100, 'ascii');
  hdr.write(octalField(mode || 0o644, 8), 100, 'ascii');
  hdr.write(octalField(0, 8), 108, 'ascii');
  hdr.write(octalField(0, 8), 116, 'ascii');
  hdr.write(octalField(data.length, 12), 124, 'ascii');
  hdr.write(octalField(Math.floor(Date.now() / 1000), 12), 136, 'ascii');
  hdr.fill(0x20, 148, 156);
  hdr[156] = 0x30; // '0' = regular file
  hdr.write('ustar\0', 257, 'ascii');
  hdr.write('00', 263, 'ascii');
  hdr.write('root', 265, 'ascii');
  hdr.write('root', 297, 'ascii');
  hdr.write(octalField(0, 8), 329, 'ascii');
  hdr.write(octalField(0, 8), 337, 'ascii');
  let sum = 0;
  for (let i = 0; i < 512; i++) sum += hdr[i];
  hdr.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 'ascii');
  const pad = (512 - (data.length % 512)) % 512;
  return { name, bytes: Buffer.concat([hdr, data, Buffer.alloc(pad)]), extLen: 0, hdr, size: data.length, type: '0' };
}
// Rebrand `wazuh-agent` systemd service references in a control script
// (postinst/preinst/prerm/postrm). Paths such as /var/ossec/bin/wazuh-agentd,
// /etc/init.d/wazuh-agent and the wazuh.restart marker are left untouched.
function rebrandAgentService(text) {
  return text.split('\n').map((ln) => {
    if (ln.includes('wazuh-agent.service') || /\bsystemctl\b/.test(ln) || /\bservice\s/.test(ln)) {
      return ln
        .replace(/\bwazuh-agent\.service\b/g, 'unishield-agent.service')
        .replace(/\bwazuh-agent\b/g, 'unishield-agent');
    }
    return ln;
  }).join('\n');
}

/* ---------------- main ---------------- */
(async function main() {
  // 1) Agent data records (xz/gz/zst aware)
  const agentAr = arParse(fs.readFileSync(AGENT));
  const agentDataName = findDataMember(agentAr);
  const agentData = await decompressMember(agentDataName, agentAr[agentDataName]);
  const parsedAgentRecs = splitTar(agentData);

  // 1b) Rebrand the agent systemd unit: wazuh-agent.service -> unishield-agent.service.
  //     - drop the stock unit files + SysV init script
  //     - rename Wazuh's internal installer template(s) under packages_files
  //     - rebuild scripts under packages_files that reference the old unit name
  //     - inject packaging/agent/unishield-agent.service at /usr/lib/systemd/system/
  const agentUnitTpl = path.join(__dirname, 'agent', 'unishield-agent.service');
  if (!fs.existsSync(agentUnitTpl)) throw new Error('missing unit template: ' + agentUnitTpl);
  const agentRecs = [];
  let rebrandedTpl = 0;
  let rebrandedScripts = 0;
  for (const r of parsedAgentRecs) {
    if (LEGACY_AGENT_UNIT_PATHS.has(r.name)) continue;
    if (r.name === AGENT_UNIT_NAME) continue;
    if (/^var\/ossec\/packages_files\/.*\/wazuh-agent\.service$/.test(r.name)) {
      const tplTxt = dataOf(r).toString('utf8').replace(/^Description=.*$/m, 'Description=UniShield360 Agent');
      agentRecs.push(makeTarRecord(r.name.replace(/wazuh-agent\.service$/, 'unishield-agent.service'), Buffer.from(tplTxt, 'utf8')));
      rebrandedTpl++;
      continue;
    }
    if (/^var\/ossec\/packages_files\/.+\.(sh|py)$/.test(r.name) && r.size > 0 && r.size < 4 * 1024 * 1024) {
      const txt = dataOf(r).toString('utf8');
      if (txt.includes('wazuh-agent.service')) {
        const patched = txt.replace(/wazuh-agent\.service/g, 'unishield-agent.service');
        agentRecs.push(withData(r, Buffer.from(patched, 'utf8')));
        rebrandedScripts++;
        continue;
      }
    }
    agentRecs.push(r);
  }
  agentRecs.push(makeTarRecord(AGENT_UNIT_NAME, fs.readFileSync(agentUnitTpl), 0o644));

  // 2) Metricbeat base data records
  const mbAr = arParse(fs.readFileSync(MB_BASE));
  const mbDataName = findDataMember(mbAr);
  const mbData = await decompressMember(mbDataName, mbAr[mbDataName]);
  let mbRecs = splitTar(mbData);

  // 3) Swap the metricbeat ELF binary with the real one for the target arch
  let swappedArch = null;
  if (MB_ARCHDEB) {
    const ad = arParse(fs.readFileSync(MB_ARCHDEB));
    const adName = findDataMember(ad);
    const adTar = await decompressMember(adName, ad[adName]);
    const adRecs = splitTar(adTar);
    let bin = null;
    for (const cand of ARCH_BIN_CANDIDATES) {
      bin = adRecs.find((r) => r.name === cand);
      if (bin) break;
    }
    if (!bin) {
      // Fallback: largest entry whose basename is exactly `metricbeat`.
      const cands = adRecs.filter((r) => /(^|\/)metricbeat$/.test(r.name)).sort((a, b) => b.size - a.size);
      bin = cands[0];
    }
    if (!bin) throw new Error('metricbeat binary not found inside ' + MB_ARCHDEB);
    const binData = dataOf(bin);
    swappedArch = elfMachine(binData);
    const idx = mbRecs.findIndex((r) => r.name === MB_BIN_NAME);
    if (idx === -1) throw new Error('base metricbeat deb has no ' + MB_BIN_NAME);
    mbRecs[idx] = Object.assign({}, mbRecs[idx], { bytes: rebuildRecord(mbRecs[idx], binData) });
    console.log('Swapped metricbeat binary from', bin.name, '(' + swappedArch + ', ' + binData.length + ' bytes)');
  }

  // 3b) Replace the Metricbeat config with the repo template (Logstash output,
  //     no credentials). The old metric-agent .deb shipped an
  //     `output.elasticsearch` block with a hardcoded admin password, so a
  //     plain install pointed Metricbeat at the wrong service and leaked a
  //     secret. The template is architecture independent.
  const ymlTpl = path.join(__dirname, 'metricbeat', 'metricbeat.yml');
  let ymlInjected = false;
  if (fs.existsSync(ymlTpl)) {
    const yml = fs.readFileSync(ymlTpl);
    const ymlIdx = mbRecs.findIndex((r) => r.name === 'etc/metricbeat/metricbeat.yml');
    if (ymlIdx === -1) throw new Error('base metricbeat deb has no etc/metricbeat/metricbeat.yml');
    mbRecs[ymlIdx] = Object.assign({}, mbRecs[ymlIdx], { bytes: rebuildRecord(mbRecs[ymlIdx], yml) });
    ymlInjected = true;
  } else {
    console.warn('WARN: template not found:', ymlTpl, '- Metricbeat config left as shipped');
  }

  // 4) Combined data.tar
  const combinedData = Buffer.concat([
    ...agentRecs.map((r) => r.bytes),
    ...mbRecs.map((r) => r.bytes),
    Buffer.alloc(1024)
  ]);

  // 5) Control from the reference combined deb, patch Architecture
  const ctlAr = arParse(fs.readFileSync(CONTROL));
  const ctlName = findControlMember(ctlAr);
  const ctlTar = await decompressMember(ctlName, ctlAr[ctlName]);
  const ctlRecs = splitTar(ctlTar);
  const ctlRec = ctlRecs.find((r) => r.name === 'control');
  if (!ctlRec) throw new Error('control file not found in ' + CONTROL);
  let controlTxt = dataOf(ctlRec).toString('utf8');
  controlTxt = controlTxt.replace(/^Architecture:.*$/m, 'Architecture: ' + ARCH);
  const newCtlRec = rebuildRecord(ctlRec, Buffer.from(controlTxt, 'utf8'));

  // 5a) Rebrand the agent service name in all maintainer scripts
  //     (wazuh-agent -> unishield-agent).
  const MAINTAINER_SCRIPTS = new Set(['postinst', 'preinst', 'prerm', 'postrm']);
  for (let i = 0; i < ctlRecs.length; i++) {
    const r = ctlRecs[i];
    if (r === ctlRec || !MAINTAINER_SCRIPTS.has(r.name)) continue;
    const txt = dataOf(r).toString('utf8');
    const patched = rebrandAgentService(txt);
    if (patched !== txt) {
      ctlRecs[i] = withData(r, Buffer.from(patched, 'utf8'));
    }
  }

  // 5b) postinst: the upstream Wazuh postinst only RESTARTS the agent on an
  //     upgrade and never enables it on a fresh install, so after
  //     `apt-get install ./pkg.deb` the unit was left "disabled/inactive".
  //     Insert an enable+start block BEFORE the script's final `exit 0`
  //     (appending after it makes the block unreachable).
  const piIdx = ctlRecs.findIndex((r) => r.name === 'postinst');
  let postinstPatched = false;
  if (piIdx !== -1) {
    let pi = dataOf(ctlRecs[piIdx]).toString('utf8');
    if (!/systemctl enable unishield-agent/.test(pi)) {
      const block = '\n# --- Unishield 360: enable + start the UniShield agent on a fresh install ---\n' +
        'if [ "$1" = "configure" ]; then\n' +
        '    systemctl daemon-reload >/dev/null 2>&1 || true\n' +
        '    # migrate from a legacy wazuh-agent unit (older combined package)\n' +
        '    if [ -f /etc/systemd/system/multi-user.target.wants/wazuh-agent.service ]; then\n' +
        '        systemctl disable wazuh-agent >/dev/null 2>&1 || true\n' +
        '        rm -f /etc/systemd/system/multi-user.target.wants/wazuh-agent.service\n' +
        '    fi\n' +
        '    systemctl stop wazuh-agent >/dev/null 2>&1 || true\n' +
        '    systemctl enable unishield-agent >/dev/null 2>&1 || true\n' +
        '    systemctl start unishield-agent >/dev/null 2>&1 || true\n' +
        'fi\n';
      const lastExit = pi.search(/\nexit 0\s*$/);
      if (lastExit !== -1) {
        pi = pi.slice(0, lastExit) + '\n' + block + pi.slice(lastExit + 1);
      } else {
        pi += block;
      }
      ctlRecs[piIdx] = withData(ctlRecs[piIdx], Buffer.from(pi, 'utf8'));
      postinstPatched = true;
    }
  } else {
    console.warn('WARN: no postinst in control archive - unishield-agent will not auto-enable');
  }

  const controlData = Buffer.concat([
    ...ctlRecs.map((r) => (r === ctlRec ? newCtlRec : r.bytes)),
    Buffer.alloc(1024)
  ]);

  // 6) Assemble + write
  const deb = arBuild([
    { name: 'debian-binary', data: Buffer.from('2.0\n', 'ascii') },
    { name: 'control.tar.zst', data: zstdCompress(controlData) },
    { name: 'data.tar.zst', data: zstdCompress(combinedData) }
  ]);
  fs.mkdirSync(path.dirname(path.resolve(OUT)), { recursive: true });
  fs.writeFileSync(OUT, deb);

  // 7) Self-verify
  const chk = arParse(fs.readFileSync(OUT));
  const chkData = splitTar(zstdDecompress(chk['data.tar.zst']));
  const chkCtl = splitTar(zstdDecompress(chk['control.tar.zst']));
  const ctl = chkCtl.find((r) => r.name === 'control');
  const mbBin = chkData.find((r) => r.name === MB_BIN_NAME);
  const ossec = chkData.find((r) => r.name === 'var/ossec/bin/wazuh-agentd') ||
    chkData.find((r) => /^var\/ossec\/bin\/[^/]+$/.test(r.name) && r.size > 0);
  const unit = chkData.find((r) => r.name === 'etc/systemd/system/unishield-metric-agent.service');
  const mbYml = chkData.find((r) => r.name === 'etc/metricbeat/metricbeat.yml');
  const mbYmlTxt = mbYml ? dataOf(mbYml).toString('utf8') : '';
  const chkPost = chkCtl.find((r) => r.name === 'postinst');
  const chkAgentUnit = chkData.find((r) => r.name === AGENT_UNIT_NAME);
  const legacyUnits = chkData.filter((r) => LEGACY_AGENT_UNIT_PATHS.has(r.name)).map((r) => r.name);
  const chkPostTxt = chkPost ? dataOf(chkPost).toString('utf8') : '';
  console.log('OUT:', OUT, 'size=' + deb.length);
  console.log('control Architecture:', (dataOf(ctl).toString('utf8').match(/^Architecture:.*$/m) || ['?'])[0]);
  console.log('data entries:', chkData.length, '(agent ' + agentRecs.length + ' + mb ' + mbRecs.length + ')');
  console.log('agent binary:', ossec ? ossec.name + ' (' + elfMachine(dataOf(ossec)) + ')' : 'MISSING');
  console.log('metricbeat binary:', mbBin ? mbBin.name + ' (' + elfMachine(dataOf(mbBin)) + ', ' + mbBin.size + ' bytes)' : 'MISSING');
  console.log('agent service unit:', chkAgentUnit ? chkAgentUnit.name : 'MISSING(!)', '| legacy unit files:', legacyUnits.length ? legacyUnits.join(',') : 'none', '| rebranded template:', rebrandedTpl, '| scripts:', rebrandedScripts);
  console.log('metric service unit:', !!unit);
  console.log('metricbeat.yml injected:', ymlInjected, '| output:', /output\.logstash/.test(mbYmlTxt) ? 'logstash' : (/output\.elasticsearch/.test(mbYmlTxt) ? 'ELASTICSEARCH(!)' : '?'), '| creds:', /password:/.test(mbYmlTxt) ? 'HARDCODED(!)' : 'none');
  console.log('postinst enables unishield-agent:', postinstPatched || /systemctl enable unishield-agent/.test(chkPostTxt) ? 'yes' : 'NO(!)');
})().catch((e) => {
  console.error('ERROR:', e.message);
  process.exit(1);
});
