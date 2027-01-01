import { screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ApiError, MAX_OPEN_TICKETS, type MenuzaApi } from '../../src/services/api';
import { createTestApi, renderApp, signIn } from '../support/renderApp';

const MARINA = 'demo-marina';
let api: MenuzaApi;
beforeEach(() => { api = createTestApi(); });

describe('support page', () => {
  beforeEach(() => signIn(api));
  const openForm = async () => {
    const view = renderApp('/dashboard/support', api);
    await view.user.click(await screen.findByRole('button', { name: 'Raise a ticket' }));
    return { ...view, form: screen.getByRole('dialog', { name: 'Raise a ticket' }) };
  };

  it('shows the owner’s own tickets with the team’s reply', async () => {
    renderApp('/dashboard/support', api);
    const list = await screen.findByRole('list', { name: 'Your tickets' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(2);
    expect(within(list).getByText(/The Tamil description of that dish is empty/)).toBeVisible();
    expect(within(list).getByText('No reply yet.')).toBeVisible();
    expect(screen.queryByText('Orders go to my old number')).not.toBeInTheDocument();
  });

  it('checks the form, sends the ticket and shows it first', async () => {
    const { user, form } = await openForm();
    await user.click(within(form).getByRole('button', { name: 'Send ticket' }));
    expect(within(form).getByLabelText('Subject')).toHaveFocus();
    expect(within(form).getByLabelText('Message')).toHaveAccessibleDescription(/Describe it in a sentence/);
    await user.type(within(form).getByLabelText('Subject'), 'Wrong total');
    await user.selectOptions(within(form).getByLabelText('What is it about?'), 'Orders on WhatsApp');
    await user.selectOptions(within(form).getByLabelText('Priority'), 'High');
    await user.type(within(form).getByLabelText('Message'), 'The total of table 4 was wrong.');
    await user.click(within(form).getByRole('button', { name: 'Send ticket' }));
    expect(await screen.findByText('Your ticket is sent.')).toBeVisible();
    const [first] = within(screen.getByRole('list', { name: 'Your tickets' })).getAllByRole('listitem');
    expect(first).toHaveTextContent(/Open.*High priority.*Wrong total/);
    expect((await api.support.list(MARINA))[0]).toMatchObject({ subject: 'Wrong total', category: 'orders', priority: 'high', status: 'open', adminReply: '' });
  });

  it('keeps what was typed after a failure and never sends it twice', async () => {
    const create = api.support.create;
    // Saved, but the answer is lost.
    vi.spyOn(api.support, 'create').mockImplementationOnce(async (...args) => {
      await create(...args);
      throw new ApiError('network', 'Could not reach SeptaMenu.');
    });
    const { user, form } = await openForm();
    await user.type(within(form).getByLabelText('Subject'), 'Sent twice?');
    await user.type(within(form).getByLabelText('Message'), 'The connection is slow here.');
    await user.click(within(form).getByRole('button', { name: 'Send ticket' }));
    expect(await within(form).findByRole('alert')).toHaveTextContent('Could not reach SeptaMenu.');
    expect(within(form).getByLabelText('Subject')).toHaveValue('Sent twice?');
    await user.click(within(form).getByRole('button', { name: 'Send ticket' }));
    expect(await screen.findByText('Your ticket is sent.')).toBeVisible();
    expect((await api.support.list(MARINA)).filter(({ subject }) => subject === 'Sent twice?')).toHaveLength(1);
  });

  it('asks before throwing away what was typed', async () => {
    const { user, form } = await openForm();
    await user.type(within(form).getByLabelText('Subject'), 'Half');
    await user.click(within(form).getByRole('button', { name: 'Cancel' }));
    await user.click(await screen.findByRole('button', { name: 'Discard ticket' }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(await api.support.list(MARINA)).toHaveLength(2);
  });

  it('stops at the limit and explains it', async () => {
    const input = { subject: 'Question', category: 'other', priority: 'normal', message: 'One of many questions.' } as const;
    for (let open = 1; open < MAX_OPEN_TICKETS; open++) await api.support.create(MARINA, input);
    await expect(api.support.create(MARINA, input)).rejects.toMatchObject({ code: 'conflict' });
    renderApp('/dashboard/support', api);
    expect(await screen.findByText(/You have 5 tickets that are not finished yet/)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Raise a ticket' })).not.toBeInTheDocument();
  });

  it('has an empty state and an error state', async () => {
    const list = vi.spyOn(api.support, 'list').mockRejectedValueOnce(new ApiError('network', 'Could not reach SeptaMenu.')).mockResolvedValue([]);
    const { user } = renderApp('/dashboard/support', api);
    await user.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await screen.findByText('No tickets yet')).toBeVisible();
    expect(list).toHaveBeenCalledTimes(2);
  });

  it('is offered to an owner whose menu is paused', async () => {
    await signIn(api, 'priya@demo.menuza');
    await api.admin.setSuspended(MARINA, true);
    await signIn(api);
    const { user } = renderApp('/dashboard', api);
    await user.click(await screen.findByRole('link', { name: 'ask the SeptaMenu team' }));
    expect(await screen.findByRole('button', { name: 'Raise a ticket' })).toBeVisible();
  });
});

describe('ticket queue', () => {
  beforeEach(() => signIn(api, 'priya@demo.menuza'));

  it('answers and resolves a ticket, which the owner then sees', async () => {
    const { user } = renderApp('/admin', api);
    await user.click(await screen.findByRole('link', { name: /Tickets\s*1/ })); // one is open, one in progress
    expect(await screen.findByRole('heading', { level: 1, name: 'Tickets' })).toBeVisible();
    // The urgent one first, the finished one last.
    expect(screen.getAllByRole('button', { name: /^Open ticket/ }).map((button) => button.getAttribute('aria-label'))).toEqual([
      'Open ticket: Orders go to my old number', 'Open ticket: Can the sticker be printed on metal?', 'Open ticket: Tamil name shows English',
    ]);
    await user.click(screen.getByRole('button', { name: 'Open ticket: Can the sticker be printed on metal?' }));
    const form = screen.getByRole('dialog', { name: 'Can the sticker be printed on metal?' });
    expect(within(form).getByRole('link', { name: 'arun@demo.menuza' })).toHaveAttribute('href', 'mailto:arun@demo.menuza');
    expect(within(form).getByRole('link', { name: '+91 90000 00000' })).toHaveAttribute('href', 'tel:+919000000000');
    await user.type(within(form).getByLabelText(/Reply to the owner/), 'Yes, use the print shop file.');
    await user.selectOptions(within(form).getByLabelText('Status'), 'Resolved');
    await user.click(within(form).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(form).not.toBeInTheDocument());
    expect(screen.getByRole('link', { name: 'Tickets' })).toBeVisible(); // nothing is waiting any more
    await signIn(api);
    expect((await api.support.list(MARINA))[0]).toMatchObject({ status: 'resolved', adminReply: 'Yes, use the print shop file.', resolvedAt: expect.any(String) });
  });

  it('sends only what was changed, and keeps the form after a failure', async () => {
    const update = vi.spyOn(api.admin, 'updateTicket').mockRejectedValueOnce(new ApiError('network', 'Could not reach SeptaMenu.'));
    const { user } = renderApp('/admin/tickets', api);
    await user.click(await screen.findByRole('button', { name: 'Open ticket: Orders go to my old number' }));
    await user.type(screen.getByLabelText(/Reply to the owner/), 'We are looking at it.');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Could not reach SeptaMenu.');
    expect(screen.getByLabelText(/Reply to the owner/)).toHaveValue('We are looking at it.');
    expect(update).toHaveBeenCalledWith('demo-mylapore-ticket1', { adminReply: 'We are looking at it.' });
    await user.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(await screen.findByText('Close without saving?')).toBeVisible();
  });

  it('filters by status', async () => {
    const { user } = renderApp('/admin/tickets', api);
    await user.selectOptions(await screen.findByLabelText('Show'), 'In progress (1)');
    expect(screen.getAllByRole('button', { name: /^Open ticket/ })).toHaveLength(1);
    await user.selectOptions(screen.getByLabelText('Show'), 'Closed (0)');
    expect(screen.getByText('Nothing found')).toBeVisible();
  });

  it('is closed to an owner', async () => {
    await signIn(api);
    await expect(api.admin.updateTicket('demo-marina-ticket2', { status: 'resolved' })).rejects.toMatchObject({ code: 'forbidden' });
    const { router } = renderApp('/admin/tickets', api);
    expect(await screen.findByRole('heading', { name: 'Overview' })).toBeVisible();
    expect(router.state.location.pathname).toBe('/dashboard');
  });
});
