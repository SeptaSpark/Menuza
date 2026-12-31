import type { AnalyticsDays, AnalyticsSummary, Business, Language, SessionUser, Ticket } from '../../types';
import { imageExtension, prepareImage } from '../../utils/image';
import { byTableCode, normalizeTableCode } from '../../utils/links';
import { ApiError, MAX_OLD_ADDRESSES, MAX_OPEN_TICKETS, TOO_MANY_ADDRESSES, TOO_MANY_TICKETS, type MenuzaApi } from '../api';
import { samplePhotoUrl } from './demoArt';
import { createDemoDb, type DemoDb, type StoredEvent } from './demoData';

const DB_KEY = 'menuza.demo.v15.db';
const SESSION_KEY = 'menuza.demo.v15.session';
const DAY = 86_400_000;
const IST = 330 * 60_000;

export type DemoStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

/** Clears every change made in the demo. */
export function resetDemo(storage: DemoStorage): void {
  storage.removeItem(DB_KEY);
  storage.removeItem(SESSION_KEY);
}

/**
 * The whole service, kept in this browser, for demonstrations and tests.
 * It applies the same ownership rules as the database so both behave alike,
 * but it is not a security boundary and never holds real customer data.
 */
export function createDemoApi(storage: DemoStorage, now: () => number = Date.now): MenuzaApi {
  // Pictures stay in memory: they are too large for browser storage and vanish on reload.
  const pictures = new Map<string, { url: string; blob: Blob }>();
  const listeners = new Set<(user: SessionUser | null) => void>();

  const read = (): DemoDb => {
    const saved = storage.getItem(DB_KEY);
    if (saved) return JSON.parse(saved) as DemoDb;
    const fresh = createDemoDb(now());
    storage.setItem(DB_KEY, JSON.stringify(fresh));
    return fresh;
  };
  /** Runs a change against the latest saved copy, so two tabs do not undo each other. */
  const write = <T>(change: (db: DemoDb) => T): T => {
    const db = read();
    const result = change(db);
    try {
      storage.setItem(DB_KEY, JSON.stringify(db));
    } catch (cause) {
      throw new ApiError('unknown', 'The demo has run out of browser storage. Reset the demo to continue.', { cause });
    }
    return result;
  };

  const currentUser = (): SessionUser | null => {
    const id = storage.getItem(SESSION_KEY);
    return (id && read().accounts.find((account) => account.id === id)) || null;
  };
  const setSession = (user: SessionUser | null) => {
    if (user) storage.setItem(SESSION_KEY, user.id);
    else storage.removeItem(SESSION_KEY);
    listeners.forEach((listener) => listener(user));
  };
  const requireUser = (): SessionUser => {
    const user = currentUser();
    if (!user) throw new ApiError('auth', 'Your session has ended. Sign in again.');
    return user;
  };
  const gone = () => new ApiError('not_found', 'This no longer exists. Refresh the page.');
  const mine = (db: DemoDb): Business | undefined => {
    const user = requireUser();
    return db.businesses.find((business) => business.ownerId === user.id);
  };
  const requireAMenu = ({ onMenu, guestPrice }: { onMenu: boolean; guestPrice: number | null }) => {
    if (!onMenu && guestPrice === null) throw new ApiError('validation', 'A dish that is only for catering needs a price per person.');
  };
  const requireAdmin = (db: DemoDb) => {
    const { id } = requireUser();
    if (!db.accounts.find((account) => account.id === id)?.admin) throw new ApiError('forbidden', 'You do not have access to this. Try signing in again.');
  };
  const requireMine = (db: DemoDb, businessId: string): Business => {
    const business = mine(db);
    if (!business || business.id !== businessId) throw new ApiError('forbidden', 'You do not have access to this. Try signing in again.');
    return business;
  };
  /** Another restaurant's record is reported as missing, exactly as the database does. */
  const findMine = <T extends { id: string; businessId: string }>(db: DemoDb, rows: T[], id: string): T => {
    const row = rows.find((candidate) => candidate.id === id && candidate.businessId === mine(db)?.id);
    if (!row) throw gone();
    return row;
  };
  const byPosition = (a: { position: number }, b: { position: number }) => a.position - b.position;
  const nextPosition = (rows: { businessId: string; position: number }[], businessId: string) =>
    Math.max(-1, ...rows.filter((row) => row.businessId === businessId).map((row) => row.position)) + 1;
  const reorder = (rows: { id: string; businessId: string; position: number }[], businessId: string | undefined, ids: string[]) => {
    for (const row of rows) {
      const index = ids.indexOf(row.id);
      if (index >= 0 && row.businessId === businessId) row.position = index;
    }
  };
  /** By its present address, or one it used before. */
  const findBySlug = (db: DemoDb, slug: string) =>
    db.businesses.find((row) => row.slug === slug) ?? db.businesses.find((row) => row.id === db.oldSlugs.find((old) => old.slug === slug)?.businessId);
  const slugIsFree = (db: DemoDb, slug: string, ownerId: string) => (findBySlug(db, slug)?.ownerId ?? ownerId) === ownerId;
  const requireFreeSlug = (db: DemoDb, slug: string, ownerId: string) => {
    if (!slugIsFree(db, slug, ownerId)) {
      throw new ApiError('conflict', 'That web address is already taken. Try another one.');
    }
  };

  const api: MenuzaApi = {
    mode: 'demo',

    auth: {
      getUser: async () => currentUser(),
      onChange(callback) {
        listeners.add(callback);
        return () => listeners.delete(callback);
      },
      // The password is neither checked nor kept: demo accounts protect nothing, and the pages say so.
      async signUp({ email, fullName }) {
        const user = write((db) => {
          if (db.accounts.some((account) => account.email === email.toLowerCase())) {
            throw new ApiError('conflict', 'There is already an account with this email. Sign in instead.');
          }
          const account = { id: crypto.randomUUID(), email: email.toLowerCase(), fullName, createdAt: new Date(now()).toISOString() };
          db.accounts.push(account);
          return account;
        });
        setSession(user);
        return { needsEmailConfirmation: false };
      },
      async resendConfirmation() {
        throw new ApiError('validation', 'The demo does not send email.');
      },
      async signIn({ email }) {
        const user = read().accounts.find((account) => account.email === email.toLowerCase());
        if (!user) throw new ApiError('auth', 'There is no demo account with this email. Use the demo button, or sign up.');
        setSession(user);
      },
      signOut: async () => setSession(null),
      async sendPasswordReset() {
        throw new ApiError('validation', 'The demo does not send email. Any password works here.');
      },
      async updatePassword() {
        throw new ApiError('validation', 'The demo does not keep passwords.');
      },
    },

    business: {
      getMine: async () => mine(read()) ?? null,
      create: async (input) =>
        write((db) => {
          const user = requireUser();
          if (mine(db)) throw new ApiError('conflict', 'This account already has a restaurant.');
          requireFreeSlug(db, input.slug, user.id);
          const business = { listed: false, ...input, id: crypto.randomUUID(), ownerId: user.id, suspended: false, allowedTemplates: [], createdAt: new Date(now()).toISOString() };
          db.businesses.push(business);
          return business;
        }),
      update: async (id, patch) =>
        write((db) => {
          const business = requireMine(db, id);
          if (patch.slug && patch.slug !== business.slug) {
            requireFreeSlug(db, patch.slug, business.ownerId);
            const kept = db.oldSlugs.filter((old) => old.slug !== patch.slug);
            if (kept.filter((old) => old.businessId === id).length >= MAX_OLD_ADDRESSES) throw new ApiError('conflict', TOO_MANY_ADDRESSES);
            db.oldSlugs = [...kept, { slug: business.slug, businessId: id }];
          }
          if (patch.template && !business.allowedTemplates.includes(patch.template)) throw new ApiError('validation', 'Some details were not accepted. Check the form and try again.');
          return Object.assign(business, patch);
        }),
      isSlugAvailable: async (slug) => {
        const user = requireUser();
        return slugIsFree(read(), slug, user.id);
      },
    },

    menu: {
      listCategories: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.categories.filter((row) => row.businessId === businessId).sort(byPosition);
      },
      createCategory: async (businessId, input) =>
        write((db) => {
          requireMine(db, businessId);
          const category = { ...input, id: crypto.randomUUID(), businessId, position: nextPosition(db.categories, businessId) };
          db.categories.push(category);
          return category;
        }),
      updateCategory: async (id, patch) => write((db) => Object.assign(findMine(db, db.categories, id), patch)),
      deleteCategory: async (id, dishes) =>
        write((db) => {
          findMine(db, db.categories, id);
          const moveTo = 'moveTo' in dishes ? dishes.moveTo : null;
          if (moveTo === id) throw new ApiError('validation', 'Choose a different category for the dishes.');
          if (moveTo) {
            findMine(db, db.categories, moveTo);
            for (const item of db.items) if (item.categoryId === id) item.categoryId = moveTo;
          } else {
            if ('deleteCount' in dishes && db.items.filter((item) => item.categoryId === id).length !== dishes.deleteCount) {
              throw new ApiError('conflict', 'The dishes in this category have just changed. Check the number and confirm again.');
            }
            db.items = db.items.filter((item) => item.categoryId !== id);
          }
          db.categories = db.categories.filter((category) => category.id !== id);
        }),
      reorderCategories: async (ids) => write((db) => reorder(db.categories, mine(db)?.id, ids)),
      listItems: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.items.filter((row) => row.businessId === businessId).sort(byPosition);
      },
      createItem: async (businessId, input, id = crypto.randomUUID()) =>
        write((db) => {
          requireMine(db, businessId);
          findMine(db, db.categories, input.categoryId);
          requireAMenu(input);
          if (db.items.some((item) => item.id === id)) return Object.assign(findMine(db, db.items, id), input);
          const item = { ...input, id, businessId, position: nextPosition(db.items, businessId) };
          db.items.push(item);
          return item;
        }),
      updateItem: async (id, patch) =>
        write((db) => {
          if (patch.categoryId) findMine(db, db.categories, patch.categoryId);
          const item = findMine(db, db.items, id);
          requireAMenu({ ...item, ...patch });
          return Object.assign(item, patch);
        }),
      deleteItem: async (id) =>
        write((db) => {
          findMine(db, db.items, id);
          db.items = db.items.filter((item) => item.id !== id);
        }),
      reorderItems: async (ids) => write((db) => reorder(db.items, mine(db)?.id, ids)),
      listCombos: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.combos.filter((row) => row.businessId === businessId);
      },
      createCombo: async (businessId, input, id = crypto.randomUUID()) =>
        write((db) => {
          requireMine(db, businessId);
          if (db.combos.some((combo) => combo.id === id)) return Object.assign(findMine(db, db.combos, id), input);
          const combo = { ...input, id, businessId };
          db.combos.push(combo);
          return combo;
        }),
      updateCombo: async (id, patch) => write((db) => Object.assign(findMine(db, db.combos, id), patch)),
      deleteCombo: async (id) =>
        write((db) => {
          findMine(db, db.combos, id);
          db.combos = db.combos.filter((combo) => combo.id !== id);
        }),
      listPackages: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.packages.filter((row) => row.businessId === businessId);
      },
      createPackage: async (businessId, input, id = crypto.randomUUID()) =>
        write((db) => {
          requireMine(db, businessId);
          if (db.packages.some((row) => row.id === id)) return Object.assign(findMine(db, db.packages, id), input);
          const row = { ...input, id, businessId };
          db.packages.push(row);
          return row;
        }),
      updatePackage: async (id, patch) => write((db) => Object.assign(findMine(db, db.packages, id), patch)),
      deletePackage: async (id) =>
        write((db) => {
          findMine(db, db.packages, id);
          db.packages = db.packages.filter((row) => row.id !== id);
        }),
    },

    tables: {
      list: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.tables.filter((row) => row.businessId === businessId).sort((a, b) => (a.code < b.code ? -1 : 1));
      },
      create: async (businessId, codes) =>
        write((db) => {
          requireMine(db, businessId);
          if (db.tables.some((table) => table.businessId === businessId && codes.includes(table.code))) {
            throw new ApiError('conflict', 'One of these tables already exists.');
          }
          const added = codes.map((code) => ({ id: crypto.randomUUID(), businessId, code }));
          db.tables.push(...added);
          return added;
        }),
      remove: async (id) =>
        write((db) => {
          findMine(db, db.tables, id);
          db.tables = db.tables.filter((table) => table.id !== id);
        }),
    },

    images: {
      async upload(businessId, kind, file) {
        requireMine(read(), businessId);
        const blob = await prepareImage(file, kind);
        const path = `${businessId}/${kind}-${crypto.randomUUID()}.${imageExtension(blob.type)}`;
        pictures.set(path, { url: URL.createObjectURL(blob), blob });
        return path;
      },
      async remove(path) {
        const url = pictures.get(path)?.url;
        if (url) URL.revokeObjectURL(url);
        pictures.delete(path);
      },
      url: (path) => (path && (pictures.get(path)?.url ?? samplePhotoUrl(path))) || null,
      async download(path) {
        const picture = pictures.get(path);
        const sample = samplePhotoUrl(path);
        if (sample) return new Uint8Array(await (await fetch(sample)).arrayBuffer());
        if (!picture) throw new ApiError('not_found', 'The picture could not be downloaded.');
        return new Uint8Array(await picture.blob.arrayBuffer());
      },
    },

    publicMenu: {
      async get(slug) {
        const db = read();
        const business = findBySlug(db, slug);
        if (!business || ((business.status !== 'published' || business.suspended) && business.ownerId !== currentUser()?.id)) return null;
        const { ownerId: _owner, createdAt: _since, allowedTemplates: _allowed, listed: _listed, suspended, ...publicBusiness } = business;
        const categories = db.categories.filter((row) => row.businessId === business.id && row.enabled).sort(byPosition);
        const visible = new Set(categories.map((category) => category.id));
        const items = db.items.filter((item) => visible.has(item.categoryId) && (item.onMenu || business.catering !== 'off')).sort(byPosition)
          .map((item) => ({ ...item, guestPrice: business.catering === 'also' ? item.guestPrice : null }));
        const catered = new Set(items.filter((item) => (business.catering === 'only' ? item.available : item.guestPrice !== null)).map((item) => item.id));
        const onMenu = new Set(items.filter((item) => item.onMenu).map((item) => item.id));
        return {
          business: { ...publicBusiness, status: suspended ? 'draft' : business.status },
          categories,
          items,
          combos: db.combos
            .filter((combo) => combo.businessId === business.id && combo.enabled && combo.itemIds.every((id) => onMenu.has(id)))
            .map(({ id, nameEn, nameTa, price, itemIds }) => ({ id, nameEn, nameTa, price, itemIds })),
          packages: db.packages
            .filter((pack) => pack.businessId === business.id && pack.enabled && pack.itemIds.every((id) => catered.has(id)))
            .map(({ businessId: _business, enabled: _enabled, ...pack }) => pack),
        };
      },
      async track(event) {
        try {
          write((db) => {
            const business = db.businesses.find((row) => row.id === event.businessId && row.status === 'published' && !row.suspended);
            if (!business || business.ownerId === currentUser()?.id) return;
            const code = normalizeTableCode(event.tableCode);
            const known = db.tables.some((table) => table.businessId === business.id && table.code === code);
            db.events.push({ ...event, tableCode: known ? code : null, at: now() });
          });
        } catch (error) {
          console.warn('Menu activity was not recorded', error);
        }
      },
    },

    directory: {
      list: async () =>
        read().businesses
          .filter((row) => row.status === 'published' && !row.suspended && row.listed)
          .map(({ slug, name, description, descriptionTa, address, openingHours, logoPath, coverPath, theme, brandColor, catering }) =>
            ({ slug, name, description, descriptionTa, address, openingHours, logoPath, coverPath, theme, brandColor, catering }))
          .sort((a, b) => a.name.toLowerCase().localeCompare(b.name.toLowerCase())),
    },

    support: {
      list: async (businessId) => {
        const db = read();
        requireMine(db, businessId);
        return db.tickets.filter((row) => row.businessId === businessId).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      },
      create: async (businessId, { subject, category, priority, message }, id = crypto.randomUUID()) =>
        write((db) => {
          requireMine(db, businessId);
          const saved = db.tickets.find((row) => row.id === id && row.businessId === businessId);
          if (saved) return saved;
          if (db.tickets.filter((row) => row.businessId === businessId && row.resolvedAt === null).length >= MAX_OPEN_TICKETS) throw new ApiError('conflict', TOO_MANY_TICKETS);
          const at = new Date(now()).toISOString();
          const ticket: Ticket = { id, businessId, subject, category, priority, message, status: 'open', adminReply: '', resolvedAt: null, createdAt: at, updatedAt: at };
          db.tickets.push(ticket);
          return ticket;
        }),
    },

    analytics: {
      async summary(businessId, days) {
        const db = read();
        requireMine(db, businessId);
        return summarize(db, businessId, days, now());
      },
    },

    problems: {
      report: async (problem) => {
        try {
          write((db) => {
            const known = db.problems.find((row) => row.kind === problem.kind && row.message === problem.message && row.page === problem.page);
            const lastSeen = new Date(now()).toISOString();
            if (known) Object.assign(known, { count: known.count + 1, lastSeen });
            else db.problems.push({ ...problem, id: crypto.randomUUID(), count: 1, lastSeen });
          });
        } catch (error) {
          console.warn('The problem could not be reported', error);
        }
      },
    },

    admin: {
      isAdmin: async () => {
        const id = currentUser()?.id;
        return read().accounts.some((account) => account.id === id && account.admin);
      },
      // The demo has no passwords, so there is nothing for a second step to protect.
      secondStep: async () => 'done',
      startSecondStep: async () => { throw new ApiError('conflict', 'The demo has no second step.'); },
      confirmSecondStep: async () => { throw new ApiError('conflict', 'The demo has no second step.'); },
      overview: async () => {
        const db = read();
        requireAdmin(db);
        const newest = (a: { createdAt: string }, b: { createdAt: string }) => b.createdAt.localeCompare(a.createdAt);
        const recent = db.events.filter((event) => event.at > now() - 30 * DAY);
        const count = (businessId: string, type: StoredEvent['type']) => recent.filter((event) => event.businessId === businessId && event.type === type).length;
        return {
          businesses: db.businesses.map(({ id, slug, name, phone, status, suspended, template, allowedTemplates, logoPath, theme, brandColor, createdAt, ownerId }) => {
            const owner = db.accounts.find((account) => account.id === ownerId);
            return {
              id, slug, name, phone, status, suspended, template, allowedTemplates, logoPath, theme, brandColor, createdAt, tables: db.tables.filter((table) => table.businessId === id).map((table) => table.code).sort(byTableCode), ownerName: owner?.fullName ?? '', ownerEmail: owner?.email ?? '',
              dishes: db.items.filter((item) => item.businessId === id).length,
              menuOpens: count(id, 'menu_open'), whatsappClicks: count(id, 'whatsapp_click'),
            };
          }).sort(newest),
          waiting: db.accounts
            .filter((account) => !account.admin && !db.businesses.some((business) => business.ownerId === account.id))
            .map(({ id, fullName, email, createdAt }) => ({ id, name: fullName, email, createdAt }))
            .sort(newest),
          problems: [...db.problems].sort((a, b) => b.lastSeen.localeCompare(a.lastSeen)),
          tickets: db.tickets.map((ticket) => {
            const business = db.businesses.find((row) => row.id === ticket.businessId);
            const owner = db.accounts.find((account) => account.id === business?.ownerId);
            return { ...ticket, businessName: business?.name ?? '', phone: business?.phone ?? '', ownerName: owner?.fullName ?? '', ownerEmail: owner?.email ?? '' };
          }).sort(newest),
        };
      },
      setSuspended: async (businessId, suspended) =>
        write((db) => {
          requireAdmin(db);
          const business = db.businesses.find((row) => row.id === businessId);
          if (!business) throw gone();
          business.suspended = suspended;
        }),
      setTemplates: async (businessId, templates) =>
        write((db) => {
          requireAdmin(db);
          const business = db.businesses.find((row) => row.id === businessId);
          if (!business) throw gone();
          business.allowedTemplates = templates;
          if (business.template && !templates.includes(business.template)) business.template = null;
        }),
      clearProblem: async (id) =>
        write((db) => {
          requireAdmin(db);
          db.problems = db.problems.filter((row) => row.id !== id);
        }),
      updateTicket: async (id, answer) =>
        write((db) => {
          requireAdmin(db);
          const ticket = db.tickets.find((row) => row.id === id);
          if (!ticket) throw gone();
          const at = new Date(now()).toISOString();
          const status = answer.status ?? ticket.status;
          const adminReply = answer.adminReply ?? ticket.adminReply;
          const resolvedAt = status === 'resolved' || status === 'closed' ? (ticket.resolvedAt ?? at) : null;
          Object.assign(ticket, { status, adminReply, resolvedAt, updatedAt: at });
          return { status, adminReply, resolvedAt, updatedAt: at };
        }),
    },
  };
  return api;
}

/** The same figures get_analytics() computes in SQL. */
function summarize(db: DemoDb, businessId: string, days: AnalyticsDays, now: number): AnalyticsSummary {
  const today = Math.floor((now + IST) / DAY) * DAY - IST;
  const from = days ? today - (days - 1) * DAY : -Infinity;
  const events = db.events.filter((event) => event.businessId === businessId && event.at >= from);
  const opens = events.filter((event) => event.type === 'menu_open');
  const clicks = events.filter((event) => event.type === 'whatsapp_click');
  const inLanguage = (rows: { language: Language }[]) => ({
    en: rows.filter((row) => row.language === 'en').length,
    ta: rows.filter((row) => row.language === 'ta').length,
  });

  const step = days === 1 ? DAY / 24 : DAY;
  const series = Array.from({ length: days === 1 ? 24 : (days ?? 0) }, (_, index) => {
    const start = from + index * step;
    const local = new Date(start + IST).toISOString();
    return {
      bucket: days === 1 ? local.slice(11, 16) : local.slice(0, 10),
      opens: opens.filter((event) => event.at >= start && event.at < start + step).length,
    };
  });

  const views = new Map<string, number>();
  for (const event of events) if (event.type === 'item_view') views.set(event.itemId, (views.get(event.itemId) ?? 0) + 1);
  const topItems = db.items
    .filter((item) => views.has(item.id))
    .map((item) => ({ itemId: item.id, nameEn: item.nameEn, views: views.get(item.id) ?? 0 }))
    .sort((a, b) => b.views - a.views || a.nameEn.localeCompare(b.nameEn))
    .slice(0, 10);

  const codes = [...new Set(events.flatMap((event) => event.tableCode ?? []))];
  const tables = codes
    .map((code) => ({
      code,
      opens: opens.filter((event) => event.tableCode === code).length,
      whatsappClicks: clicks.filter((event) => event.tableCode === code).length,
    }))
    .sort((a, b) => b.opens - a.opens || a.code.localeCompare(b.code));

  return {
    menuOpens: opens.length,
    itemViews: events.filter((event) => event.type === 'item_view').length,
    whatsappClicks: clicks.length,
    openedIn: inLanguage(opens),
    switchedTo: inLanguage(events.filter((event) => event.type === 'language_select')),
    series, topItems, tables,
  };
}
