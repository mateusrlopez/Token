import { expect, test } from '@playwright/test';

test('the license notices of the word lists go with the build', async ({ request }) => {
    const portuguese = await request.get('./licenses/fserb-pt-br.txt');
    expect(portuguese.ok()).toBe(true);
    expect(await portuguese.text()).toContain('Copyright 2021 Fernando Serboncini');

    const english = await request.get('./licenses/scowl.txt');
    expect(english.ok()).toBe(true);
    expect(await english.text()).toContain('Copyright 2000-2018 by Kevin Atkinson');
});
