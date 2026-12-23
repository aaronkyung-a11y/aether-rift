import {inField} from './field.js';
// Optional low-latency movement only. The room API also carries poses, and
// remains the sole transport for damage, health, time and result messages.
const REQUIRED = ['n','x','y','z','yaw'];
const FLAGS = ['f','b','c','d','e','g','h','i','j','k'];
const CHANNEL = 'rift-pose-v1';
const LIMIT = 512;

function validPose(p) {
  if (!p || typeof p !== 'object' || Array.isArray(p) ||
      !REQUIRED.every(k => Object.hasOwn(p,k) && Number.isFinite(p[k]))) return false;
  if (!Number.isInteger(p.n) || p.n < 1 || p.n > 1e6 ||
      !inField(p.x,p.z) || p.y < 0 || p.y > 8.5 ||
      Math.abs(p.yaw) > 3.142) return false;
  for (const k of Object.keys(p)) {
    if (REQUIRED.includes(k)) continue;
    const v = p[k];
    if (!Number.isInteger(v)) return false;
    if (k === 'a' ? Math.abs(v) > 100 : !FLAGS.includes(k) || v < 0 || v > 1e6) return false;
  }
  return true;
}

function dataOnly(sdp) {
  if (typeof sdp !== 'string' || sdp.length > 10000 || !sdp.startsWith('v=0')) return false;
  const media = sdp.split(/[\r\n]+/).filter(line => line.startsWith('m='));
  return media.length === 1 && media[0].startsWith('m=application ');
}

export function peer(slot,onPose) {
  let pc, channel, local = null, timer, accepted = false, closed = false;
  let latest = 0, allowance = 12, last = 0;
  const host = slot === 0;

  function close() {
    if (closed) return;
    closed = true;
    clearTimeout(timer);
    local = null;
    if (channel) {
      channel.onmessage = channel.onclose = channel.onerror = null;
      try { channel.close(); } catch {}
    }
    if (pc) {
      pc.ondatachannel = pc.onconnectionstatechange = pc.onicegatheringstatechange = null;
      try { pc.close(); } catch {}
    }
  }

  function bind(dc) {
    if (closed || channel || dc.label !== CHANNEL) { dc.close(); return; }
    channel = dc;
    dc.onclose = dc.onerror = close;
    dc.onmessage = ({data}) => {
      if (closed) return;
      const now = performance.now();
      allowance = Math.min(12, allowance + Math.max(0,now-last)*.03);
      last = now;
      if (allowance < 1) return;
      allowance--;
      if (typeof data !== 'string' || data.length > LIMIT) return;
      let p;
      try { p = JSON.parse(data); } catch { return; }
      if (!validPose(p) || p.n <= latest) return;
      latest = p.n;
      onPose(p);
    };
  }

  // Single offer/answer pair, including gathered host candidates. If local
  // discovery is unavailable the game simply continues over the room API.
  async function describe(description) {
    if (closed) return;
    await pc.setLocalDescription(description);
    if (closed) return;
    const publish = () => {
      if (closed || local) return;
      const sdp = pc.localDescription?.sdp;
      if (!dataOnly(sdp)) { close(); return; }
      local = sdp;
      pc.onicegatheringstatechange = null;
      clearTimeout(timer);
    };
    pc.onicegatheringstatechange = () => {
      if (pc.iceGatheringState === 'complete') publish();
    };
    timer = setTimeout(publish,2500);
    pc.onicegatheringstatechange();
  }

  async function accept(sdp) {
    if (closed || accepted || (host && !local) || !dataOnly(sdp)) return;
    accepted = true;
    try {
      await pc.setRemoteDescription({type:host?'answer':'offer',sdp});
      if (!host && !closed) await describe(await pc.createAnswer());
    } catch { close(); }
  }

  try {
    pc = new RTCPeerConnection({iceServers:[]});
    pc.onconnectionstatechange = () => {
      if (['failed','closed'].includes(pc.connectionState)) close();
    };
    if (host) {
      bind(pc.createDataChannel(CHANNEL,{ordered:false,maxRetransmits:0}));
      pc.createOffer().then(describe).catch(close);
    } else pc.ondatachannel = e => bind(e.channel);
  } catch { close(); }

  function send(p) {
    if (closed || channel?.readyState !== 'open' || channel.bufferedAmount > LIMIT*2) return false;
    try {
      if (!validPose(p)) return false;
      const data = JSON.stringify(p);
      if (data.length > LIMIT) return false;
      channel.send(data);
      return true;
    } catch { close(); return false; }
  }
  return {get signal(){return local;}, accept, send, close};
}
