/**
 * Puts the garden into an element of the page and returns a function that
 * takes it away again. The scene itself arrives with the next issues.
 */
export function mountGarden(host: HTMLElement): () => void {
  const message = host.ownerDocument.createElement('p');
  message.textContent = 'Nothing has grown here yet.';
  host.append(message);
  return () => message.remove();
}
