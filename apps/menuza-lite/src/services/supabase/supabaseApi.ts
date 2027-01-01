import { createClient, type User } from '@supabase/supabase-js';
import type { BusinessInput, CategoryInput, ComboInput, MenuItemInput, PackageInput, SessionUser } from '../../types';
import { imageExtension, prepareImage } from '../../utils/image';
import { ApiError, TOO_MANY_ADDRESSES, TOO_MANY_TICKETS, type MenuzaApi } from '../api';
import { reportProblem } from '../problems';
import type { Database } from './database.types';
import {
  businessColumns, categoryColumns, comboColumns, itemColumns, packageColumns, toAdminOverview, toAnalytics, toBusiness, toCategory, toCombo, toDirectory, toItem, toPackage, toPublicMenu, toTable, toTicket, toTicketState,
} from './mappers';

const BUCKET = 'menu-images';
const SESSION_ENDED = 'Your session has ended. Sign in again.';

interface ServiceError { message: string; name?: string; code?: string; status?: number }

/** Turns PostgreSQL, Auth and network failures into messages an owner can act on. */
function toApiError(error: ServiceError): ApiError {
  const make = (code: ApiError['code'], message: string) => new ApiError(code, message, { cause: error });
  if (/fetch|network|load failed/i.test(error.message)) {
    return make('network', 'Could not reach SeptaMenu. Check your internet connection and try again.');
  }
  if (error.name === 'AuthSessionMissingError') return make('auth', SESSION_ENDED);
  switch (error.code) {
    case '23505':
      if (/slug/.test(error.message)) return make('conflict', 'That web address is already taken. Try another one.');
      if (/owner_id/.test(error.message)) return make('conflict', 'This account already has a restaurant.');
      if (/restaurant_tables/.test(error.message)) return make('conflict', 'One of these tables already exists.');
      return make('conflict', 'This already exists.');
    case '23514': case '22023': case '22P02': case '23502':
      return make('validation', 'Some details were not accepted. Check the form and try again.');
    case '23503':
      return make('conflict', 'This changed in another window. Refresh the page and try again.');
    case 'MZ001':
      return make('conflict', 'The dishes in this category have just changed. Check the number and confirm again.');
    case 'MZ002':
      return make('conflict', TOO_MANY_ADDRESSES);
    case 'MZ003':
      return make('conflict', TOO_MANY_TICKETS);
    case '42501':
      return make('forbidden', 'You do not have access to this. Try signing in again.');
    case 'PGRST116': case 'P0002':
      return make('not_found', 'This no longer exists. Refresh the page.');
    case 'PGRST301': case 'PGRST303': case 'refresh_token_not_found': case 'refresh_token_already_used':
    case 'session_not_found': case 'session_expired': case 'no_authorization': case 'user_not_found':
      return make('auth', SESSION_ENDED);
    case 'email_address_invalid': case 'validation_failed':
      return make('validation', 'This email address was not accepted. Check it for mistakes.');
    case 'invalid_credentials':
      return make('auth', 'The email or password is not correct.');
    case 'email_not_confirmed':
      return make('auth', 'Confirm your email first. We sent you a link when you signed up.');
    case 'user_already_exists': case 'email_exists':
      return make('conflict', 'There is already an account with this email. Sign in instead.');
    case 'weak_password':
      return make('validation', 'Choose a stronger password.');
    case 'same_password':
      return make('validation', 'Choose a password you have not used before.');
    case 'mfa_verification_failed': case 'mfa_challenge_expired':
      return make('auth', 'That code is not right. Wait for the next one and check that your phone shows the correct time.');
    case 'insufficient_aal':
      return make('forbidden', 'This account needs its second step. Open the admin area, enter the code from your phone, then try again.');
    case 'over_email_send_rate_limit': case 'over_request_rate_limit':
      return make('unknown', 'Too many attempts. Wait a few minutes and try again.');
  }
  reportProblem('service', error);
  return make('unknown', 'Something went wrong. Please try again.');
}

function unwrap<T>(result: { data: T; error: ServiceError | null }): T {
  if (result.error) throw toApiError(result.error);
  return result.data;
}

/** For calls that must return a row: none means it is gone or belongs to someone else. */
function unwrapRow<T>(result: { data: T | null; error: ServiceError | null }): T {
  const row = unwrap(result);
  if (row === null) throw new ApiError('not_found', 'This no longer exists. Refresh the page.');
  return row;
}

function toUser(user: User | null | undefined): SessionUser | null {
  if (!user) return null;
  const name: unknown = user.user_metadata.full_name;
  return { id: user.id, email: user.email ?? '', fullName: typeof name === 'string' ? name : '' };
}

export function createSupabaseApi(url: string, anonKey: string): MenuzaApi {
  const client = createClient<Database>(url, anonKey);
  const updateItem = async (id: string, patch: Partial<MenuItemInput>) =>
    toItem(unwrapRow(await client.from('menu_items').update(itemColumns(patch)).eq('id', id).select('*').single()));
  const updateCombo = async (id: string, patch: Partial<ComboInput>) =>
    toCombo(unwrapRow(await client.from('menu_combos').update(comboColumns(patch)).eq('id', id).select('*').single()));
  const updatePackage = async (id: string, patch: Partial<PackageInput>) =>
    toPackage(unwrapRow(await client.from('catering_packages').update(packageColumns(patch)).eq('id', id).select('*').single()));

  return {
    mode: 'live',

    auth: {
      // Reads the saved session. It only decides which page to show; the database checks the token itself.
      async getUser() {
        const { data, error } = await client.auth.getSession();
        if (error) throw toApiError(error);
        return toUser(data.session?.user);
      },
      onChange(callback) {
        const { data } = client.auth.onAuthStateChange((_event, session) => callback(toUser(session?.user)));
        return () => data.subscription.unsubscribe();
      },
      async signUp({ email, password, fullName }) {
        const { data, error } = await client.auth.signUp({
          email, password,
          options: { data: { full_name: fullName }, emailRedirectTo: `${window.location.origin}/onboarding` },
        });
        if (error) throw toApiError(error);
        return { needsEmailConfirmation: !data.session };
      },
      async resendConfirmation(email) {
        const { error } = await client.auth.resend({ type: 'signup', email, options: { emailRedirectTo: `${window.location.origin}/onboarding` } });
        if (error) throw toApiError(error);
      },
      async signIn(input) {
        const { error } = await client.auth.signInWithPassword(input);
        if (error) throw toApiError(error);
      },
      async signOut() {
        // Local: signing out at the counter does not sign out the owner's phone.
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) throw toApiError(error);
      },
      async sendPasswordReset(email) {
        const { error } = await client.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
        if (error) throw toApiError(error);
      },
      async updatePassword(password) {
        const { error } = await client.auth.updateUser({ password });
        if (error) throw toApiError(error);
      },
    },

    business: {
      async getMine() {
        // Row level security returns only the caller's restaurant.
        const row = unwrap(await client.from('businesses').select('*').maybeSingle());
        return row && toBusiness(row);
      },
      async create(input: BusinessInput) {
        const values = businessColumns(input) as Database['public']['Tables']['businesses']['Insert'];
        return toBusiness(unwrapRow(await client.from('businesses').insert(values).select('*').single()));
      },
      async update(id, patch) {
        return toBusiness(unwrapRow(await client.from('businesses').update(businessColumns(patch)).eq('id', id).select('*').single()));
      },
      async isSlugAvailable(slug) {
        return unwrap(await client.rpc('is_slug_available', { p_slug: slug })) === true;
      },
    },

    menu: {
      async listCategories(businessId) {
        const rows = unwrap(await client.from('menu_categories').select('*').eq('business_id', businessId).order('position').order('created_at'));
        return (rows ?? []).map(toCategory);
      },
      async createCategory(businessId, input: CategoryInput) {
        const values = { ...categoryColumns(input), business_id: businessId } as Database['public']['Tables']['menu_categories']['Insert'];
        return toCategory(unwrapRow(await client.from('menu_categories').insert(values).select('*').single()));
      },
      async updateCategory(id, patch) {
        return toCategory(unwrapRow(await client.from('menu_categories').update(categoryColumns(patch)).eq('id', id).select('*').single()));
      },
      async deleteCategory(id, dishes) {
        unwrap(await client.rpc('delete_category', { p_category_id: id, ...('moveTo' in dishes ? { p_move_to: dishes.moveTo } : { p_dish_count: dishes.deleteCount }) }));
      },
      async reorderCategories(ids) {
        unwrap(await client.rpc('reorder_categories', { p_ids: ids }));
      },
      async listItems(businessId) {
        const rows = unwrap(await client.from('menu_items').select('*').eq('business_id', businessId).order('position').order('created_at'));
        return (rows ?? []).map(toItem);
      },
      async createItem(businessId, input: MenuItemInput, id = crypto.randomUUID()) {
        const values = { ...itemColumns(input), id, business_id: businessId } as Database['public']['Tables']['menu_items']['Insert'];
        const result = await client.from('menu_items').insert(values).select('*').single();
        // The first try was saved although its answer never arrived.
        if (result.error?.code === '23505' && /menu_items_pkey/.test(result.error.message)) return updateItem(id, input);
        return toItem(unwrapRow(result));
      },
      updateItem,
      async deleteItem(id) {
        unwrap(await client.from('menu_items').delete().eq('id', id));
      },
      async reorderItems(ids) {
        unwrap(await client.rpc('reorder_items', { p_ids: ids }));
      },
      async listCombos(businessId) {
        const rows = unwrap(await client.from('menu_combos').select('*').eq('business_id', businessId).order('created_at').order('id'));
        return (rows ?? []).map(toCombo);
      },
      async createCombo(businessId, input: ComboInput, id = crypto.randomUUID()) {
        const values = { ...comboColumns(input), id, business_id: businessId } as Database['public']['Tables']['menu_combos']['Insert'];
        const result = await client.from('menu_combos').insert(values).select('*').single();
        if (result.error?.code === '23505') return updateCombo(id, input);
        return toCombo(unwrapRow(result));
      },
      updateCombo,
      async deleteCombo(id) {
        unwrap(await client.from('menu_combos').delete().eq('id', id));
      },
      async listPackages(businessId) {
        const rows = unwrap(await client.from('catering_packages').select('*').eq('business_id', businessId).order('created_at').order('id'));
        return (rows ?? []).map(toPackage);
      },
      async createPackage(businessId, input: PackageInput, id = crypto.randomUUID()) {
        const values = { ...packageColumns(input), id, business_id: businessId } as Database['public']['Tables']['catering_packages']['Insert'];
        const result = await client.from('catering_packages').insert(values).select('*').single();
        if (result.error?.code === '23505') return updatePackage(id, input);
        return toPackage(unwrapRow(result));
      },
      updatePackage,
      async deletePackage(id) {
        unwrap(await client.from('catering_packages').delete().eq('id', id));
      },
    },

    tables: {
      async list(businessId) {
        const rows = unwrap(await client.from('restaurant_tables').select('*').eq('business_id', businessId).order('code'));
        return (rows ?? []).map(toTable);
      },
      async create(businessId, codes) {
        const rows = unwrap(await client.from('restaurant_tables').insert(codes.map((code) => ({ business_id: businessId, code }))).select('*'));
        return (rows ?? []).map(toTable);
      },
      async remove(id) {
        unwrap(await client.from('restaurant_tables').delete().eq('id', id));
      },
    },

    images: {
      async upload(businessId, kind, file) {
        const blob = await prepareImage(file, kind);
        const path = `${businessId}/${kind}-${crypto.randomUUID()}.${imageExtension(blob.type)}`;
        // Names are never reused, so browsers may keep a picture for a year.
        const { error } = await client.storage.from(BUCKET).upload(path, blob, { contentType: blob.type, cacheControl: '31536000' });
        if (error) {
          const known = toApiError(error);
          throw known.code === 'network' ? known : new ApiError('unknown', 'The picture could not be uploaded. Please try again.', { cause: error });
        }
        return path;
      },
      async remove(path) {
        const { error } = await client.storage.from(BUCKET).remove([path]);
        if (error) console.warn('Could not delete an old picture', error.message);
      },
      url(path) {
        return path && client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
      },
      async download(path) {
        const { data, error } = await client.storage.from(BUCKET).download(path);
        if (error) throw new ApiError('not_found', 'The picture could not be downloaded.', { cause: error });
        return new Uint8Array(await data.arrayBuffer());
      },
    },

    publicMenu: {
      async get(slug) {
        const json = unwrap(await client.rpc('get_public_menu', { p_slug: slug }));
        return json && toPublicMenu(json);
      },
      async track(event) {
        const { error } = await client.rpc('track_event', {
          p_business_id: event.businessId, p_event_type: event.type, p_language: event.language,
          ...(event.type === 'item_view' && { p_item_id: event.itemId }),
          ...(event.tableCode && { p_table_code: event.tableCode }),
        });
        if (!error) return;
        console.warn('Menu activity was not recorded', error.message);
        reportProblem('service', error);
      },
    },

    directory: {
      async list() {
        return toDirectory(unwrap(await client.rpc('get_public_directory', {})) ?? []);
      },
    },

    support: {
      async list(businessId) {
        const rows = unwrap(await client.from('support_tickets').select('*').eq('business_id', businessId).order('created_at', { ascending: false }).order('id'));
        return (rows ?? []).map(toTicket);
      },
      async create(businessId, { subject, category, priority, message }, id = crypto.randomUUID()) {
        const result = await client.from('support_tickets').insert({ id, business_id: businessId, subject, category, priority, message }).select('*').single();
        // The first try was saved although its answer never arrived.
        if (result.error?.code === '23505') return toTicket(unwrapRow(await client.from('support_tickets').select('*').eq('id', id).single()));
        return toTicket(unwrapRow(result));
      },
    },

    analytics: {
      async summary(businessId, days) {
        return toAnalytics(unwrapRow(await client.rpc('get_analytics', { p_business_id: businessId, ...(days && { p_days: days }) })));
      },
    },

    problems: {
      async report({ kind, message, page }) {
        const { error } = await client.rpc('report_problem', { p_kind: kind, p_message: message, p_page: page });
        if (error) console.warn('The problem could not be reported', error.message);
      },
    },

    admin: {
      async isAdmin() {
        return unwrap(await client.rpc('is_platform_admin', {})) === true;
      },
      async secondStep() {
        const { data, error } = await client.auth.mfa.getAuthenticatorAssuranceLevel();
        if (error) throw toApiError(error);
        if (data.currentLevel === 'aal2') return 'done';
        // Asked from the server: the app may have been connected on another computer.
        const factors = await client.auth.mfa.listFactors();
        if (factors.error) throw toApiError(factors.error);
        return factors.data.totp.length ? 'code' : 'setup';
      },
      async startSecondStep() {
        const { data, error } = await client.auth.mfa.listFactors();
        if (error) throw toApiError(error);
        // Left over from an attempt that was not finished. Only a few are allowed.
        for (const { id, status } of data.all) if (status === 'unverified') await client.auth.mfa.unenroll({ factorId: id });
        const created = await client.auth.mfa.enroll({ factorType: 'totp', issuer: 'SeptaMenu', friendlyName: `SeptaMenu ${new Date().toISOString()}` });
        if (created.error) throw toApiError(created.error);
        return { id: created.data.id, key: created.data.totp.secret, uri: created.data.totp.uri };
      },
      async confirmSecondStep(code, id) {
        const { data, error } = await client.auth.mfa.listFactors();
        if (error) throw toApiError(error);
        const factorId = id ?? data.totp[0]?.id;
        if (!factorId) throw new ApiError('conflict', 'No authenticator app is connected any more. Reload the page.');
        const result = await client.auth.mfa.challengeAndVerify({ factorId, code });
        if (result.error) throw toApiError(result.error);
      },
      async overview() {
        return toAdminOverview(unwrapRow(await client.rpc('admin_overview', {})));
      },
      async setSuspended(businessId, suspended) {
        unwrap(await client.rpc('admin_set_suspended', { p_business_id: businessId, p_suspended: suspended }));
      },
      async setTemplates(businessId, templates) {
        unwrap(await client.rpc('admin_set_templates', { p_business_id: businessId, p_templates: templates }));
      },
      async clearProblem(id) {
        unwrap(await client.rpc('admin_clear_problem', { p_id: id }));
      },
      async updateTicket(id, { status, adminReply }) {
        return toTicketState(unwrapRow(await client.rpc('admin_update_ticket', {
          p_ticket_id: id, ...(status !== undefined && { p_status: status }), ...(adminReply !== undefined && { p_admin_reply: adminReply }),
        })));
      },
    },
  };
}
