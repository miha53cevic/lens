/// <reference types="bun" />
// The viewer page and the pull request CLI (`prCli`): Settings → Experimental picks it, and a PR's
// title shows in the header when it said one. The harness is test/fixtures/viewerPage.ts.

import assert from 'node:assert/strict';
import { payload, settle, $, $$, pageTest, usePage } from './fixtures/viewerPage.ts';

usePage();

pageTest("Settings' Pull requests menu picks git alone, or a CLI by its name", async (page) => {
  const menu = $('#pr-cli') as HTMLSelectElement;
  assert.deepEqual(
    [...menu.options].map((option) => [option.value, option.textContent]),
    [
      ['', 'git only'],
      ['gh', 'GitHub CLI'],
    ],
  );
  assert.equal(menu.value, '');
  menu.value = 'gh';
  menu.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
  menu.value = '';
  menu.dispatchEvent(new Event('change', { bubbles: true }));
  await settle();
  assert.deepEqual(
    page.requests.filter((request) => request.path === '/api/settings').map((request) => request.body),
    [{ prCli: 'gh' }, { prCli: null }],
  );
});

pageTest(
  "a PR's header: its number, and its title when the CLI said it",
  async () => {
    assert.equal($('#pr-label').textContent, 'acme/storefront#482 · Fix the checkout total');
    assert.equal($$('#pr-label [data-part="pr-title"]').length, 1);
  },
  undefined,
  undefined,
  () => ({ ...payload, label: 'acme/storefront#482', prTitle: 'Fix the checkout total' }),
);

pageTest(
  'with git alone, the header has the number only',
  async () => {
    assert.equal($('#pr-label').textContent, 'acme/storefront#482');
  },
  undefined,
  undefined,
  () => ({ ...payload, label: 'acme/storefront#482', prTitle: null }),
);
