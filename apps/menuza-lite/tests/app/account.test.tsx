import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { ApiError } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

it.each(['/dashboard', '/dashboard/menu', '/dashboard/categories', '/dashboard/qr', '/dashboard/settings', '/dashboard/analytics', '/onboarding'])(
  '%s asks a visitor to sign in',
  async (path) => {
    renderApp(path);
    expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  },
);

it('signs in, returns to the page that was asked for, and signs out', async () => {
  const { user } = renderApp('/dashboard/qr');
  await user.type(await screen.findByLabelText('Email'), 'arun@demo.menuza');
  await user.type(screen.getByLabelText('Password'), 'anything');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('heading', { name: 'QR stickers' })).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Sign out' }));
  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeInTheDocument();
  expect(screen.queryByText('Marina Spice Kitchen')).not.toBeInTheDocument();
});

it('explains mistakes and failures when signing in', async () => {
  const { user, api } = renderApp('/login');
  await user.click(await screen.findByRole('button', { name: 'Sign in' }));
  expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/email address/);
  vi.spyOn(api.auth, 'signIn').mockRejectedValue(new ApiError('auth', 'The email or password is not correct.'));
  await user.type(screen.getByLabelText('Email'), 'a@b.co');
  await user.type(screen.getByLabelText('Password'), 'wrong');
  await user.click(screen.getByRole('button', { name: 'Sign in' }));
  expect(await screen.findByRole('alert')).toHaveTextContent('not correct');
});

it('sends a new owner from sign-up to onboarding, not to someone’s dashboard', async () => {
  const { user } = renderApp('/signup');
  await user.type(await screen.findByLabelText('Your name'), 'Kavya');
  await user.type(screen.getByLabelText('Email'), 'kavya@example.com');
  await user.type(screen.getByLabelText('Password'), 'short');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(screen.getByLabelText('Password')).toHaveAccessibleDescription(/at least 8/i);
  await user.type(screen.getByLabelText('Password'), 'er-no-more');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('heading', { name: 'Set up your restaurant' })).toBeVisible();
  expect(screen.queryByText('Marina Spice Kitchen')).not.toBeInTheDocument();
});

it('tells the owner to check their email when confirmation is on', async () => {
  const api = createTestApi();
  vi.spyOn(api.auth, 'signUp').mockResolvedValue({ needsEmailConfirmation: true });
  const { user } = renderApp('/signup', api);
  await user.type(await screen.findByLabelText('Your name'), 'Kavya');
  await user.type(screen.getByLabelText('Email'), 'kavya@example.com');
  await user.type(screen.getByLabelText('Password'), 'long-enough');
  await user.click(screen.getByRole('button', { name: 'Create account' }));
  expect(await screen.findByRole('heading', { name: 'Check your email' })).toBeInTheDocument();
  // Supabase does not say when the address already has an account, so neither may we claim a link was sent.
  expect(screen.getByText(/is new to SeptaMenu/)).toBeVisible();
  expect(screen.getByRole('link', { name: 'reset your password' })).toBeVisible();
  const resend = vi.spyOn(api.auth, 'resendConfirmation').mockResolvedValue();
  await user.click(screen.getByRole('button', { name: 'Send the link again' }));
  expect(await screen.findByText(/a new link is on its way/)).toBeVisible();
  expect(resend).toHaveBeenCalledWith('kavya@example.com');
});

it('offers a retry when the restaurant cannot be loaded', async () => {
  const api = createTestApi();
  await signIn(api);
  vi.spyOn(api.business, 'getMine').mockRejectedValueOnce(new ApiError('network', 'Could not reach SeptaMenu.'));
  const { user } = renderApp('/dashboard/qr', api);
  expect(await screen.findByText('Could not reach SeptaMenu.')).toBeInTheDocument();
  await user.click(screen.getByRole('button', { name: 'Try again' }));
  expect(await screen.findByRole('heading', { name: 'QR stickers' })).toBeInTheDocument();
});

it('shows a not-found page for unknown addresses', async () => {
  renderApp('/nowhere');
  expect(await screen.findByRole('heading', { name: 'Page not found' })).toBeInTheDocument();
});
