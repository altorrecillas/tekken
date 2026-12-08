// The link through the game's server, for when two phones cannot reach each other
// straight (WebRTC): two phones on a WiFi that hides their addresses from each other
// and does not let a connection go out and back in, a mobile network that lets nothing
// in, no TURN relay to fall back on. Both ends knock on the same relay room on the
// game's server (wss://…/rele/<id>, the id of their connection attempt) and the server
// passes each message to the other end as it is: the reliable ones as text (JSON), the
// fast ones as binary. Same face as Link (link.js), so the rest of the game does not
// know which one it has: a little more delay (the server is on the way), nothing else.

export class RelayLink {
  constructor(url) {
    this.relay = true;
    this.isOpen = false;
    this.closed = false;
    this.quiet = false;
    this.onopen = null; this.onclose = null; this.onmessage = null; this.onfast = null; this.oncandidate = null;
    // (what the rest of the game looks at on a Link: its channels' state and its connection's)
    this.rel = { readyState: 'connecting' };
    this.fast = this.rel;
    const self = this;
    this.pc = { get iceConnectionState() { return self.isOpen ? 'connected' : 'disconnected'; }, close: () => this._lost('closed') };
    let ws;
    try { ws = new WebSocket(url); } catch (e) { setTimeout(() => this._lost('relay: ' + e.message), 0); return; }
    this.ws = ws;
    ws.binaryType = 'arraybuffer';
    ws.onmessage = (e) => {
      const d = e.data;
      if (typeof d !== 'string') { if (this.isOpen && this.onfast) this.onfast(d); return; }
      if (d === '@listo') {
        if (this.isOpen || this.closed) return;
        this.isOpen = true;
        this.rel.readyState = 'open';
        if (this.onopen) this.onopen();
        return;
      }
      if (d[0] !== '{') return; // (@fuera, @lleno: the close that follows is what counts)
      let m;
      try { m = JSON.parse(d); } catch (err) { return; }
      if (this.onmessage) this.onmessage(m);
    };
    ws.onerror = () => {};
    ws.onclose = (e) => this._lost(`relay closed (${e.code})`);
  }

  // (a Link's pairing: nothing to do here, the relay room is the pairing)
  async offer() { return null; }
  async answer() { return null; }
  async accept() {}
  addCandidate() {}

  _can() { return !this.closed && !this.quiet && this.isOpen && this.ws && this.ws.readyState === 1; }
  send(m) { if (this._can()) { try { this.ws.send(JSON.stringify(m)); } catch (e) { /* closing */ } } }
  // the newest state is all that matters: skip a packet rather than queue them up
  sendFast(buf) { if (this._can() && this.ws.bufferedAmount < 64000) { try { this.ws.send(buf); } catch (e) { /* closing */ } } }
  hush() { this.quiet = true; }

  _lost(why = '') {
    if (this.closed) return;
    this.closed = true;
    if (this.isOpen && why) console.warn('[net] relay lost:', why);
    const was = this.isOpen;
    this.isOpen = false;
    this.rel.readyState = 'closed';
    const ws = this.ws;
    if (ws) { ws.onmessage = ws.onclose = ws.onerror = null; try { ws.close(); } catch (e) { /* already */ } }
    if (this.onclose) this.onclose(was);
  }
  close() {
    this.onclose = null;
    this._lost();
  }
}
