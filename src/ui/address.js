// What the page's address says about how to open it, such as ?share=… or
// ?preview. Changes replace the address rather than adding to the history.

export function readAddress() {
  return `${location.pathname}${location.search}`;
}

export function readQuery(name) {
  return new URLSearchParams(location.search).get(name);
}

export function writeQuery(name, value) {
  const params = new URLSearchParams(location.search);
  if (value === null) params.delete(name);
  else params.set(name, value);
  // Shown as ?preview rather than ?preview= when there is no value.
  const query = params.toString().replace(/=(?=&|$)/g, '');
  const address = query ? `${location.pathname}?${query}` : location.pathname;
  if (address !== readAddress()) history.replaceState(null, '', address);
}
