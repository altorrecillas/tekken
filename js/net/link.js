// The connection between two phones: WebRTC data channels, straight from one
// browser to the other over the WiFi (or a phone's hotspot). Two channels: 'rel'
// (reliable and in order: menus, results, game events) and 'fast' (unordered, never
// resent: the game's state 60 times a second and the controls, where only the newest
// counts).

// with internet: STUN finds the public address, and a TURN relay is what connects two
// phones when the networks do not let a direct connection through: often even two
// phones on the same WiFi (the browser hides each phone's address on the WiFi behind a
// random name the other may not resolve, and many routers do not let a connection go
// out and back in through their public address). refreshIce() swaps these for
// Cloudflare's STUN and TURN (short-lived credentials from the game's server, /turn)
// when the server has a TURN key; if not, or with no answer, only STUN. (PeerJS's
// public relay used to be here: it no longer answers, checked 08/12/2026)
export const ICE_ONLINE = [
  { urls: ['stun:stun.cloudflare.com:3478', 'stun:stun.l.google.com:19302'] },
];
let iceAt = -Infinity;
// (the credentials last 4 hours: asked again after one)
export async function refreshIce(url, timeout = 3000) {
  if (performance.now() - iceAt < 3600e3) return;
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctl.signal, cache: 'no-store' });
    const j = await r.json();
    if (j && j.turn && Array.isArray(j.iceServers) && j.iceServers.length) {
      ICE_ONLINE.splice(0, ICE_ONLINE.length, ...j.iceServers); // in place: the array is shared
      iceAt = performance.now();
    }
  } catch (e) { /* no answer: the ones above */ }
  clearTimeout(t);
}

export class Link {
  // offerer: the side that creates the offer (and the channels)
  constructor(offerer, iceServers = []) {
    this.offerer = offerer;
    this.pc = new RTCPeerConnection({ iceServers });
    this.rel = null;
    this.fast = null;
    this.isOpen = false;
    this.closed = false;
    this.onopen = null; this.onclose = null; this.onmessage = null; this.onfast = null; this.oncandidate = null;
    this._pending = []; // candidates that came before the remote description
    if (offerer) {
      this._channel(this.pc.createDataChannel('rel', { ordered: true }));
      this._channel(this.pc.createDataChannel('fast', { ordered: false, maxRetransmits: 0 }));
    } else this.pc.ondatachannel = (e) => this._channel(e.channel);
    this.pc.onicecandidate = (e) => { if (e.candidate && e.candidate.candidate && this.oncandidate) this.oncandidate(e.candidate.toJSON()); };
    this.pc.onconnectionstatechange = () => {
      const s = this.pc.connectionState;
      if (s === 'failed' || s === 'closed') this._lost('connection ' + s);
    };
  }

  _channel(ch) {
    ch.binaryType = 'arraybuffer';
    if (ch.label === 'rel') this.rel = ch; else if (ch.label === 'fast') this.fast = ch; else return;
    ch.onopen = () => {
      if (this.isOpen || !this.rel || !this.fast || this.rel.readyState !== 'open' || this.fast.readyState !== 'open') return;
      this.isOpen = true;
      if (this.onopen) this.onopen();
    };
    ch.onclose = () => this._lost(`channel ${ch.label} closed`);
    // a channel's own errors (Safari reports a send that a closing channel could not
    // finish): the close that follows is what counts
    ch.onerror = () => {};
    ch.onmessage = (e) => {
      if (ch === this.rel) {
        let m;
        try { m = JSON.parse(e.data); } catch (err) { return; }
        if (this.onmessage) this.onmessage(m);
      } else if (this.onfast) this.onfast(e.data);
    };
  }

  // waitAll: wait until every network candidate is in the description (no trickle:
  // the QR carries everything in one go)
  async offer(waitAll = false) {
    await this.pc.setLocalDescription(await this.pc.createOffer());
    if (waitAll) await this._gathered();
    return this.pc.localDescription.toJSON();
  }
  async answer(remote, waitAll = false) {
    await this._remote(remote);
    await this.pc.setLocalDescription(await this.pc.createAnswer());
    if (waitAll) await this._gathered();
    return this.pc.localDescription.toJSON();
  }
  accept(remote) { return this._remote(remote); }
  async _remote(desc) {
    await this.pc.setRemoteDescription(desc);
    for (const c of this._pending.splice(0)) this.pc.addIceCandidate(c).catch(() => {});
  }
  addCandidate(c) {
    if (!c) return;
    if (!this.pc.remoteDescription) { this._pending.push(c); return; }
    this.pc.addIceCandidate(c).catch(() => {});
  }
  _gathered(timeout = 5000) {
    return new Promise((resolve) => {
      if (this.pc.iceGatheringState === 'complete') { resolve(); return; }
      const t = setTimeout(done, timeout);
      function done() { clearTimeout(t); resolve(); }
      this.pc.addEventListener('icegatheringstatechange', () => { if (this.pc.iceGatheringState === 'complete') done(); });
    });
  }

  // (nothing once the link is going: Safari complains about a send it could not finish
  // even when the error is caught. Right after the connection is closed its channels
  // still say 'open' for a moment, in Chrome and in Safari: the connection's own state
  // says it at once)
  _can(ch) { return !this.closed && !this.quiet && ch && ch.readyState === 'open' && this.pc.signalingState !== 'closed'; }
  send(m) { if (this._can(this.rel)) { try { this.rel.send(JSON.stringify(m)); } catch (e) { /* closing */ } } }
  // the newest state is all that matters: skip a packet rather than queue them up
  sendFast(buf) { if (this._can(this.fast) && this.fast.bufferedAmount < 64000) { try { this.fast.send(buf); } catch (e) { /* closing */ } } }
  // the last word said (a goodbye): from now on this side only listens until it closes
  hush() { this.quiet = true; }

  _lost(why = '') {
    if (this.closed) return;
    this.closed = true;
    if (this.isOpen && why) console.warn('[net] link lost:', why); // (what a phone can tell when a game drops)
    const was = this.isOpen;
    this.isOpen = false;
    try { this.pc.close(); } catch (e) { /* already */ }
    if (this.onclose) this.onclose(was);
  }
  close() {
    this.onclose = null;
    this._lost();
  }
}
