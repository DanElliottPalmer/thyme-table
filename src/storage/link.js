const PREFIX = '#p=';

async function transform(bytes, stream) {
  const transformed = new Blob([bytes]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(transformed).arrayBuffer());
}

// Plain base64 uses +, / and =, which some apps mangle or cut off in links.
function toUrlSafe(base64) {
  return base64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function fromUrlSafe(text) {
  return text.replace(/-/g, '+').replace(/_/g, '/');
}

export async function encodeLink(text) {
  const packed = await transform(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
  const binary = Array.from(packed, (byte) => String.fromCharCode(byte)).join('');
  return PREFIX + toUrlSafe(btoa(binary));
}

export async function decodeLink(hash) {
  if (!hash.startsWith(PREFIX)) return null;
  const binary = atob(fromUrlSafe(hash.slice(PREFIX.length)));
  const packed = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const bytes = await transform(packed, new DecompressionStream('deflate-raw'));
  // Without `fatal`, a damaged link would open as a garbled plan.
  return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
}
