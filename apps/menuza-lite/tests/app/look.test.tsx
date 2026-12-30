import { screen, within } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

let api: MenuzaApi;
beforeEach(() => { api = createTestApi(); });

it('lets the demo be entered with an email and no password', async () => {
  const { user } = renderApp('/login', api);
  await user.type(await screen.findByLabelText('Email'), 'priya@demo.menuza');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('link', { name: 'Restaurants' })).toBeVisible();
});

it('shows the most viewed dishes on the overview, and none before the first visit', async () => {
  await signIn(api);
  const view = renderApp('/dashboard', api);
  const popular = await screen.findByRole('region', { name: 'Dishes customers look at most' });
  const top = (await api.analytics.summary('demo-marina', null)).topItems.slice(0, 4).map((item) => item.nameEn);
  expect(within(popular).getAllByRole('listitem').map((row) => row.querySelector('.bar-label')?.textContent)).toEqual(top);
  view.unmount();
  const none = await api.analytics.summary('demo-marina', null);
  vi.spyOn(api.analytics, 'summary').mockResolvedValue({ ...none, topItems: [] });
  renderApp('/dashboard', api);
  expect(await screen.findByRole('region', { name: 'Your menu' })).toBeVisible();
  expect(screen.queryByRole('region', { name: 'Dishes customers look at most' })).not.toBeInTheDocument();
});

it('keeps the analytics figures when the dish pictures cannot be loaded', async () => {
  await signIn(api);
  vi.spyOn(api.menu, 'listItems').mockRejectedValue(new ApiError('network', 'No connection.'));
  renderApp('/dashboard/analytics', api);
  expect(await screen.findByRole('heading', { name: 'Most viewed dishes' })).toBeVisible();
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
});
