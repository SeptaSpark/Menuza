import type {
  AdminOverview, AnalyticsDays, AnalyticsEvent, AnalyticsSummary, Business, BusinessInput, CateringPackage, Category, CategoryInput, Combo, ComboInput, DirectoryEntry, PackageInput,
  MenuItem, MenuItemInput, Problem, PublicMenu, RestaurantTable, SecondStepSetup, SessionUser, Ticket, TicketAnswer, TicketInput,
} from '../types';
import { reportProblem } from './problems';

export type ApiErrorCode = 'network' | 'auth' | 'conflict' | 'validation' | 'forbidden' | 'not_found' | 'unknown';

/** Every service failure. `message` is written for the restaurant owner and safe to display. */
export class ApiError extends Error {
  constructor(readonly code: ApiErrorCode, message: string, options?: ErrorOptions) {
    super(message, options);
    this.name = 'ApiError';
  }
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  reportProblem('crash', error);
  return 'Something went wrong. Please try again.';
}

export type ImageKind = 'logo' | 'cover' | 'item';

/** Old addresses stay reserved for printed codes, so their number is limited. */
export const MAX_OLD_ADDRESSES = 10;
export const TOO_MANY_ADDRESSES = `You have already changed your web address ${MAX_OLD_ADDRESSES} times. Choose one you used before, or contact SeptaMenu.`;

/** The database counts too. Finished tickets are not limited. */
export const MAX_OPEN_TICKETS = 5;
export const TOO_MANY_TICKETS = `You have ${MAX_OPEN_TICKETS} tickets that are not finished yet. Wait for an answer to one of them before you send another.`;

export type TicketState = Pick<Ticket, 'status' | 'adminReply' | 'resolvedAt' | 'updatedAt'>;

export interface MenuzaApi {
  readonly mode: 'live' | 'demo';

  auth: {
    getUser(): Promise<SessionUser | null>;
    /** Calls back on every sign-in and sign-out, including in another tab. Returns an unsubscribe function. */
    onChange(callback: (user: SessionUser | null) => void): () => void;
    signUp(input: { email: string; password: string; fullName: string }): Promise<{ needsEmailConfirmation: boolean }>;
    /** Sends the sign-up link again. Never says whether the address has an account. */
    resendConfirmation(email: string): Promise<void>;
    signIn(input: { email: string; password: string }): Promise<void>;
    signOut(): Promise<void>;
    sendPasswordReset(email: string): Promise<void>;
    updatePassword(password: string): Promise<void>;
  };

  business: {
    /** The signed-in owner's restaurant, or null before onboarding. */
    getMine(): Promise<Business | null>;
    create(input: BusinessInput): Promise<Business>;
    update(id: string, patch: Partial<BusinessInput>): Promise<Business>;
    /** The caller's own address, and those they used before, count as available. */
    isSlugAvailable(slug: string): Promise<boolean>;
  };

  menu: {
    listCategories(businessId: string): Promise<Category[]>;
    createCategory(businessId: string, input: CategoryInput): Promise<Category>;
    updateCategory(id: string, patch: Partial<CategoryInput>): Promise<Category>;
    /**
     * Moves the category's dishes, or deletes exactly as many as the owner was told about.
     * Rejects with "conflict" if that number is no longer right.
     */
    deleteCategory(id: string, dishes: { moveTo: string } | { deleteCount: number }): Promise<void>;
    reorderCategories(idsInOrder: string[]): Promise<void>;
    listItems(businessId: string): Promise<MenuItem[]>;
    /** Give the same `id` when trying again after a lost connection: it never adds the dish twice. */
    createItem(businessId: string, input: MenuItemInput, id?: string): Promise<MenuItem>;
    updateItem(id: string, patch: Partial<MenuItemInput>): Promise<MenuItem>;
    deleteItem(id: string): Promise<void>;
    reorderItems(idsInOrder: string[]): Promise<void>;
    listCombos(businessId: string): Promise<Combo[]>;
    /** The same `id` makes trying again safe, as for a dish. */
    createCombo(businessId: string, input: ComboInput, id?: string): Promise<Combo>;
    updateCombo(id: string, patch: Partial<ComboInput>): Promise<Combo>;
    deleteCombo(id: string): Promise<void>;
    listPackages(businessId: string): Promise<CateringPackage[]>;
    /** Give the same `id` when trying again, as for a dish. */
    createPackage(businessId: string, input: PackageInput, id?: string): Promise<CateringPackage>;
    updatePackage(id: string, patch: Partial<PackageInput>): Promise<CateringPackage>;
    deletePackage(id: string): Promise<void>;
  };

  tables: {
    list(businessId: string): Promise<RestaurantTable[]>;
    create(businessId: string, codes: string[]): Promise<RestaurantTable[]>;
    remove(id: string): Promise<void>;
  };

  images: {
    /** Validates, shrinks and stores a picture. Returns the path to save on the record. */
    upload(businessId: string, kind: ImageKind, file: File): Promise<string>;
    /** Best effort: a leftover file never blocks the owner. */
    remove(path: string): Promise<void>;
    url(path: string | null): string | null;
    /** The picture itself, for the owner's backup. */
    download(path: string): Promise<Uint8Array<ArrayBuffer>>;
  };

  publicMenu: {
    /** null when there is no published restaurant at this address. Owners also get their own draft. */
    /** An address the restaurant used before works too: printed QR codes may still hold it. */
    get(slug: string): Promise<PublicMenu | null>;
    /** Never rejects: counting must not break a customer's menu. */
    track(event: AnalyticsEvent): Promise<void>;
  };

  directory: {
    /** Every published restaurant that is not paused and whose owner has not switched it off, by name. For anyone. */
    list(): Promise<DirectoryEntry[]>;
  };

  /** Questions from owners to the SeptaMenu team. An owner can send and read them, never change them. */
  support: {
    /** Newest first. */
    list(businessId: string): Promise<Ticket[]>;
    /** Give the same `id` when trying again after a lost connection: it never sends the ticket twice. */
    create(businessId: string, input: TicketInput, id?: string): Promise<Ticket>;
  };

  analytics: {
    summary(businessId: string, days: AnalyticsDays): Promise<AnalyticsSummary>;
  };

  problems: {
    /** Never rejects: telling us about a fault must not cause another. */
    report(problem: Problem): Promise<void>;
  };

  /** For the SeptaMenu team. Everyone else gets "forbidden" from the database, whatever the page shows. */
  admin: {
    /** Whether this account is on the team. The calls below also need the second step. */
    isAdmin(): Promise<boolean>;
    /** "setup": no authenticator app yet. "code": this sign-in still needs one. The demo has no passwords and is always "done". */
    secondStep(): Promise<'done' | 'code' | 'setup'>;
    startSecondStep(): Promise<SecondStepSetup>;
    /** `id` is the app being connected; without it, the one already in use. */
    confirmSecondStep(code: string, id?: string): Promise<void>;
    overview(): Promise<AdminOverview>;
    setSuspended(businessId: string, suspended: boolean): Promise<void>;
    /** Which menu templates the restaurant may use. One taken away while in use leaves the plain design. */
    setTemplates(businessId: string, templates: string[]): Promise<void>;
    /** Takes a problem off the list. It returns if it happens again. */
    clearProblem(id: string): Promise<void>;
    /** Only what is in `answer` changes. Returns the ticket's state afterwards. */
    updateTicket(id: string, answer: Partial<TicketAnswer>): Promise<TicketState>;
  };
}
