// What changes from one game to another: the rest of js/net/ (but rollback.js and simstate.js, which are this
// game's) is the same for every game. Two games with the same APP_ID would find each other's rooms on the PeerJS
// cloud, so each has its own.
import { STYLES } from '../fight/styles.js';
import { GAME_VERSION } from '../version.js';

// The game's own server (servidor-multijugador, on Cloudflare): it introduces the two phones (a stand-in for the
// PeerJS cloud server, same protocol, at /peerjs) and hands out Cloudflare's TURN relay for players at home behind
// routers that do not let a direct connection through (/turn). The fight itself still goes phone to phone.
export const SERVER = 'multijugador.servidor-multijugador.workers.dev';
// the ids of this game on the PeerJS cloud start with this: letters and digits, words joined by a single '-'
export const APP_ID = 'punos-de-barrio';
// Both phones simulate the whole fight, so they must run exactly the same game: a phone with another version is
// turned away with a message instead of playing a fight that slowly turns into another one. The version is the
// game's (js/version.js, raised with every change) and a fingerprint of every fighter's moves and stats, so that a
// phone with an older copy cached is caught even if the version was not raised. The numbers go into it rounded to a
// millionth: a table worked out with sines and cosines differs in its last digit between Chrome and Safari, and an
// Android and an iPhone with the same game told each other they had different versions (0.98, Olsi's guitar grips;
// those are rounded at the source now, tools/fptest.mjs checks both engines).
const NET_RELEASE = GAME_VERSION;
function fingerprint(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36).slice(0, 5);
}
const printed = (k, v) => (typeof v === 'function' ? String(v) : typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 1e6) / 1e6 : v);
export const VERSION = `${NET_RELEASE}-${fingerprint(JSON.stringify(STYLES, printed))}`;
// the version as people read it (the fingerprint is for the phones)
export const VERSION_SHOWN = NET_RELEASE;
// a QR code's text starts with this (and the format number): another game's QR is turned down (no '|' in it)
export const QR_TAG = 'PDB';
// a fight is two players: the host (player 1, the left fighter) and one guest
export const MAX_PLAYERS = 2;
