// Packs the plan text into a URL fragment: deflated, then URL-safe base64.
// Browsers never send the fragment to a server.
import { upgrade } from '../plan/legacy.js';

const PREFIX = '#p=';
// Links made before the plan syntax changed. They are converted on opening.
const OLD_PREFIX = '#plan=';

async function pipe(bytes, stream) {
  const piped = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(piped).arrayBuffer());
}

export async function encodeLink(text) {
  const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  const binary = Array.from(packed, (byte) => String.fromCharCode(byte)).join('');
  return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

// Resolves to null when there is no plan in the link; throws if it is damaged.
export async function decodeLink(hash) {
  const prefix = [PREFIX, OLD_PREFIX].find((p) => hash.startsWith(p));
  if (!prefix) return null;
  const binary = atob(hash.slice(prefix.length).replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = await pipe(Uint8Array.from(binary, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
  const text = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  return prefix === OLD_PREFIX ? upgrade(text) : text;
}
