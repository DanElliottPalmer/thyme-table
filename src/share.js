// Packs the plan text into a URL fragment: deflated, then URL-safe base64.
// Browsers never send the fragment to a server.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.Share = api;
})(typeof self !== 'undefined' ? self : this, function () {
  const PREFIX = '#plan=';

  async function pipe(bytes, stream) {
    const piped = new Blob([bytes]).stream().pipeThrough(stream);
    return new Uint8Array(await new Response(piped).arrayBuffer());
  }

  async function encode(text) {
    const packed = await pipe(new TextEncoder().encode(text), new CompressionStream('deflate-raw'));
    const binary = Array.from(packed, (byte) => String.fromCharCode(byte)).join('');
    return PREFIX + btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  // Resolves to null when there is no plan in the link; throws if it is damaged.
  async function decode(hash) {
    if (!hash.startsWith(PREFIX)) return null;
    const binary = atob(hash.slice(PREFIX.length).replace(/-/g, '+').replace(/_/g, '/'));
    const bytes = await pipe(Uint8Array.from(binary, (c) => c.charCodeAt(0)), new DecompressionStream('deflate-raw'));
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes);
  }

  return { encode, decode };
});
