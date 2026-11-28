// A repository's page on GitHub, for the PR panel's links. The main process builds it from the
// tab's own `lens info` (the remote's owner and name), never from an address a page sends.

// GitHub's own rules for the two names: anything else builds no address at all
const OWNER = /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,38})$/;
const NAME = /^[A-Za-z0-9._-]{1,100}$/;

/** `https://github.com/<owner>/<repo>`; null when either name isn't one GitHub allows. */
export function repositoryUrl({ owner, repo }: { owner: string; repo: string }): string | null {
  return OWNER.test(owner) && NAME.test(repo) && repo !== '.' && repo !== '..'
    ? `https://github.com/${owner}/${repo}`
    : null;
}
