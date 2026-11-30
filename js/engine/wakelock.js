// The screen kept on while the game is being played. A phone dims and locks after half a minute untouched, and a
// PUÑETALITY, the loading of a fight, a play shown again or an ending are watched without touching it: it went dark
// in the middle of them, and locked.
//  - The Screen Wake Lock API where the browser has it (Chrome, Edge, Safari 16.4 and later).
//  - Where it has not, or refuses it, a tiny muted video playing in a loop, out of sight: a playing video keeps the
//    screen on (the way NoSleep.js does it; assets/ui/awake.*). On an iPhone or iPad both: before iOS 18.4 the API
//    said yes in a home-screen app and the screen went dark all the same.
// main.js says each frame whether it is wanted (set): while a fight, its loading or a PUÑETALITY is on, and in the
// menus until two minutes after the last touch, key or button (so a phone left on a menu still goes to sleep). The
// browser lets go of it when the page is hidden; it is taken again when the page comes back, and on the next touch
// where taking it needs one.
import { DEVICE } from './device.js';

const IDLE_MENU = 120; // seconds a menu keeps the screen on after the last input

export class ScreenAwake {
  constructor() {
    this.want = false; this.lock = null; this.asking = false; this.video = null; this.failed = false;
    this.lastInput = performance.now();
    const touched = () => { this.lastInput = performance.now(); if (this.want && !this.held()) this.sync(); };
    for (const ev of ['pointerdown', 'keydown', 'touchend']) addEventListener(ev, touched, { passive: true, capture: true });
    document.addEventListener('visibilitychange', () => this.sync());
  }
  // input that is not a touch or a key (a gamepad's buttons): it counts as activity too
  poke() { this.lastInput = performance.now(); }
  // playing: a fight (or its loading, a PUÑETALITY, a play shown again...) is on; otherwise the menus' grace time
  update(playing) {
    const on = playing || (performance.now() - this.lastInput) / 1000 < IDLE_MENU;
    if (on !== this.want) { this.want = on; this.sync(); }
  }
  hasLock() { return !!this.lock && !this.lock.released; }
  // what keeps it on: the API's lock, the video, or (an iPhone or iPad) both
  needVideo() { return DEVICE.ios || !('wakeLock' in navigator) || this.failed || !this.hasLock(); }
  held() {
    const lockOk = this.hasLock() || !('wakeLock' in navigator) || this.failed;
    return lockOk && (!this.needVideo() || (!!this.video && !this.video.paused));
  }
  async sync() {
    if (this.want && document.visibilityState === 'visible') await this.take();
    else this.drop();
  }
  async take() {
    if (this.asking) return;
    if ('wakeLock' in navigator && !this.failed && !this.hasLock()) {
      this.asking = true;
      try {
        const lock = await navigator.wakeLock.request('screen');
        this.lock = lock;
        // (the browser lets go of it when the page is hidden or the battery saver kicks in: taken again if still wanted)
        lock.addEventListener('release', () => { if (this.lock === lock) this.lock = null; });
      } catch (e) {
        // (refused: a touch needed first, the next one tries again; not there in this browser or app: the video only)
        if (e?.name !== 'NotAllowedError') this.failed = true;
      }
      this.asking = false;
      if (!this.want || document.visibilityState !== 'visible') { this.drop(); return; }
    }
    if (this.needVideo()) this.playVideo();
  }
  drop() {
    if (this.lock) { const l = this.lock; this.lock = null; l.release().catch(() => {}); }
    if (this.video && !this.video.paused) this.video.pause();
  }
  playVideo() {
    if (!this.video) {
      const v = document.createElement('video');
      v.muted = true; v.loop = true; v.playsInline = true; v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
      v.setAttribute('aria-hidden', 'true'); v.disablePictureInPicture = true;
      // (in the page but out of sight: a video that is not in the page, or has no size, may not keep the screen on)
      Object.assign(v.style, { position: 'fixed', left: '0', top: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', zIndex: '-1' });
      for (const [src, type] of [['assets/ui/awake.webm', 'video/webm'], ['assets/ui/awake.mp4', 'video/mp4']]) {
        const s = document.createElement('source'); s.src = src; s.type = type; v.appendChild(s);
      }
      document.body.appendChild(v);
      this.video = v;
    }
    // (a muted inline video may play without a touch; where it may not, the next touch plays it: touched)
    this.video.play().catch(() => {});
  }
}
