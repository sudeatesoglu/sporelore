/** GitHub's limit for the length of a username. */
const MAX_LENGTH = 39;

/**
 * Tells whether a text can be a GitHub username. The name comes from a person
 * or a workflow and ends up in requests and links, so it is checked first.
 *
 * This is looser than GitHub's rule for new accounts: some old ones end with a
 * hyphen or have two in a row, and company accounts contain an underscore.
 */
export function isGitHubLogin(text: string): boolean {
  return text.length <= MAX_LENGTH && /^[a-z\d][a-z\d_-]*$/i.test(text);
}
