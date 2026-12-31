import { screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(() => {
  api = createTestApi();
  window.sessionStorage.clear();
});
afterEach(() => vi.useRealTimers());
const cards = () => screen.queryAllByRole('listitem').map((card) => within(card).getByRole('heading').textContent);

describe('directory', () => {
  it('shows every restaurant to a visitor, with the right links', async () => {
    renderApp('/explore', api);
    expect(await screen.findByRole('heading', { level: 1, name: 'Restaurants on Menuza' })).toBeVisible();
    expect(await screen.findByText('3 restaurants')).toBeVisible();
    expect(cards()).toEqual(['Kaveri Catering', 'Marina Spice Kitchen', 'Mylapore Coffee House']);
    expect(screen.getByRole('link', { name: 'View menu of Marina Spice Kitchen' })).toHaveAttribute('href', '/m/marina-spice');
    expect(screen.getByRole('link', { name: 'Catering menu of Marina Spice Kitchen' })).toHaveAttribute('href', '/m/marina-spice/catering');
    expect(screen.queryByRole('link', { name: 'Catering menu of Mylapore Coffee House' })).not.toBeInTheDocument();
    // A caterer has only one menu.
    expect(screen.queryByRole('link', { name: 'View menu of Kaveri Catering' })).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Catering menu of Kaveri Catering' })).toHaveAttribute('href', '/m/kaveri-catering');
    expect(document.body.textContent).not.toMatch(/90000|demo\.menuza|Arun Kumar/);
  });

  it('searches and filters, keeps that in the address, and offers the way back', async () => {
    vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-31T20:30:00+05:30') });
    const { user, router } = renderApp('/explore', api);
    const search = await screen.findByRole('searchbox', { name: 'Restaurant name or area' });
    await user.type(search, 'chennai spice');
    expect(cards()).toEqual(['Marina Spice Kitchen']);
    await user.clear(search);
    await user.click(screen.getByRole('button', { name: 'Offers catering' }));
    expect(cards()).toEqual(['Kaveri Catering', 'Marina Spice Kitchen']);
    await user.click(screen.getByRole('button', { name: 'Open now' }));
    expect(screen.getByRole('button', { name: 'Open now' })).toHaveAttribute('aria-pressed', 'true');
    expect(cards()).toEqual(['Marina Spice Kitchen']); // the caterer closes at eight
    expect(router.state.location.search).toBe('?open=1&catering=1');
    await user.type(search, 'mylapore');
    expect(await screen.findByText('No restaurant matches')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Show all restaurants' }));
    expect(cards()).toHaveLength(3);
    expect(router.state.location.search).toBe('');
  });

  it('opens with the filters in the address', async () => {
    renderApp('/explore?q=coffee', api);
    expect(await screen.findByText('1 restaurant')).toBeVisible();
    expect(screen.getByRole('searchbox')).toHaveValue('coffee');
  });

  it('switches to Tamil and remembers it', async () => {
    const { user, unmount } = renderApp('/explore', api);
    await user.click(await screen.findByRole('button', { name: 'தமிழ்' }));
    expect(screen.getByRole('heading', { level: 1, name: 'Menuza உணவகங்கள்' })).toBeVisible();
    expect(await screen.findByText(/சீரக சம்பா பிரியாணி/)).toHaveAttribute('lang', 'ta');
    expect(screen.getByRole('link', { name: 'Marina Spice Kitchen: மெனுவைப் பார்' })).toBeVisible();
    unmount();
    renderApp('/explore', api);
    expect(await screen.findByText('3 உணவகங்கள்')).toBeVisible();
  });

  it('leaves out drafts, paused and switched-off restaurants, and says so plainly when none is left', async () => {
    await signIn(api);
    await api.business.update(MARINA, { listed: false });
    await signIn(api, 'meena@demo.menuza');
    await api.business.update('demo-mylapore', { status: 'draft' });
    await signIn(api, 'priya@demo.menuza');
    await api.admin.setSuspended('demo-kaveri', true);
    renderApp('/explore', api);
    expect(await screen.findByText('No restaurants here yet')).toBeVisible();
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
  });

  it('explains a failure and tries again', async () => {
    vi.spyOn(api.directory, 'list').mockRejectedValueOnce(new ApiError('network', 'offline'));
    const { user } = renderApp('/explore', api);
    expect(await screen.findByRole('alert')).toHaveTextContent('The list did not load');
    await user.click(screen.getByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('3 restaurants')).toBeVisible();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('is linked from the home page and from every menu', async () => {
    for (const path of ['/', '/m/marina-spice', '/m/kaveri-catering']) {
      const { unmount } = renderApp(path, api);
      const links = await screen.findAllByRole('link', { name: /^(Browse restaurants|Restaurants)$/ });
      for (const link of links) expect(link).toHaveAttribute('href', '/explore');
      unmount();
    }
  });
});

describe('the owner’s switch', () => {
  beforeEach(() => signIn(api));

  it('takes the restaurant off the list and puts it back', async () => {
    const { user } = renderApp('/dashboard/settings', api);
    const toggle = await screen.findByRole('switch', { name: 'Show my restaurant' });
    expect(toggle).toBeChecked();
    await user.click(toggle);
    expect(await screen.findByText('Your restaurant is not in the public list any more.')).toBeVisible();
    expect((await api.directory.list()).map(({ slug }) => slug)).not.toContain('marina-spice');
    expect(await api.publicMenu.get('marina-spice')).not.toBeNull();
    await user.click(toggle);
    await waitFor(async () => expect((await api.directory.list()).map(({ slug }) => slug)).toContain('marina-spice'));
  });

  it('says what the list shows before the owner joins it', async () => {
    await api.business.update(MARINA, { listed: false });
    const { user } = renderApp('/dashboard/settings', api);
    const toggle = await screen.findByRole('switch', { name: 'Show my restaurant' });
    expect(toggle).not.toBeChecked();
    expect(screen.getByText(/The list shows your name, description, address, hours and pictures/)).toBeVisible();
    await user.click(toggle);
    expect(await screen.findByText('Your restaurant is in the public list.')).toBeVisible();
    expect(toggle).toBeChecked();
  });

  it('stays where it was when saving fails', async () => {
    vi.spyOn(api.business, 'update').mockRejectedValueOnce(new ApiError('network', 'Could not reach Menuza.'));
    const { user } = renderApp('/dashboard/settings', api);
    await user.click(await screen.findByRole('switch', { name: 'Show my restaurant' }));
    expect(await screen.findByText('Could not reach Menuza.')).toBeVisible();
    expect(screen.getByRole('switch', { name: 'Show my restaurant' })).toBeChecked();
  });

  it('is announced where the owner publishes, unless it is off', async () => {
    await api.business.update(MARINA, { status: 'draft' });
    const { user } = renderApp('/dashboard/settings', api);
    expect(await screen.findByText(/Publishing also puts your restaurant in Menuza’s public restaurant list/)).toBeVisible();
    await user.click(screen.getByRole('switch', { name: 'Show my restaurant' }));
    await waitFor(() => expect(screen.queryByText(/Publishing also puts/)).not.toBeInTheDocument());
  });
});
