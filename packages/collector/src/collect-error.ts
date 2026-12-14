/** The garden could not be collected. The message is written for people and safe to print. */
export class CollectError extends Error {
  override readonly name = 'CollectError';
}
