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
function elfMachine(buf) {
  if (buf.length < 20 || buf[0] !== 0x7f || buf[1] !== 0x45) return 'not-ELF';
  const machine = buf.readUInt16LE(18);
  return ({ 0x3e: 'x86_64', 0xb7: 'aarch64' })[machine] || ('0x' + machine.toString(16));
}

/* ---------------- main ---------------- */
(async function main() {
  // 1) Agent data records (xz/gz/zst aware)
  const agentAr = arParse(fs.readFileSync(AGENT));
  const agentDataName = findDataMember(agentAr);
  const agentData = await decompressMember(agentDataName, agentAr[agentDataName]);
  const agentRecs = splitTar(agentData);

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

  // 5b) postinst: the upstream Wazuh postinst only RESTARTS the agent on an
  //     upgrade and never enables it on a fresh install, so after
  //     `apt-get install ./pkg.deb` the wazuh-agent unit was left
  //     "disabled/inactive". Insert an enable+start block BEFORE the script's
  //     final `exit 0` (appending after it makes the block unreachable).
  const piIdx = ctlRecs.findIndex((r) => r.name === 'postinst');
  let postinstPatched = false;
  if (piIdx !== -1) {
    let pi = dataOf(ctlRecs[piIdx]).toString('utf8');
    if (!/systemctl enable wazuh-agent/.test(pi)) {
      const block = '\n# --- Unishield 360: enable + start the Wazuh agent on a fresh install ---\n' +
        'if [ "$1" = "configure" ]; then\n' +
        '    systemctl daemon-reload >/dev/null 2>&1 || true\n' +
        '    systemctl enable wazuh-agent >/dev/null 2>&1 || true\n' +
        '    systemctl start wazuh-agent >/dev/null 2>&1 || true\n' +
        'fi\n';
      const lastExit = pi.search(/\nexit 0\s*$/);
      if (lastExit !== -1) {
        pi = pi.slice(0, lastExit) + '\n' + block + pi.slice(lastExit + 1);
      } else {
        pi += block;
      }
      ctlRecs[piIdx] = Object.assign({}, ctlRecs[piIdx], { bytes: rebuildRecord(ctlRecs[piIdx], Buffer.from(pi, 'utf8')) });
      postinstPatched = true;
    }
  } else {
    console.warn('WARN: no postinst in control archive - wazuh-agent will not auto-enable');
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
  console.log('OUT:', OUT, 'size=' + deb.length);
  console.log('control Architecture:', (dataOf(ctl).toString('utf8').match(/^Architecture:.*$/m) || ['?'])[0]);
  console.log('data entries:', chkData.length, '(agent ' + agentRecs.length + ' + mb ' + mbRecs.length + ')');
  console.log('agent binary:', ossec ? ossec.name + ' (' + elfMachine(dataOf(ossec)) + ')' : 'MISSING');
  console.log('metricbeat binary:', mbBin ? mbBin.name + ' (' + elfMachine(dataOf(mbBin)) + ', ' + mbBin.size + ' bytes)' : 'MISSING');
  console.log('metric service unit:', !!unit);
  console.log('metricbeat.yml injected:', ymlInjected, '| output:', /output\.logstash/.test(mbYmlTxt) ? 'logstash' : (/output\.elasticsearch/.test(mbYmlTxt) ? 'ELASTICSEARCH(!)' : '?'), '| creds:', /password:/.test(mbYmlTxt) ? 'HARDCODED(!)' : 'none');
  console.log('postinst enables wazuh-agent:', postinstPatched || (chkPost && /systemctl enable wazuh-agent/.test(dataOf(chkPost).toString('utf8'))) ? 'yes' : 'NO(!)');
})().catch((e) => {
  console.error('ERROR:', e.message);
  process.exit(1);
});
