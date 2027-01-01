import type { Language } from '../types';

const en = {
  title: 'Restaurants on SeptaMenu',
  intro: 'Look through the menus of restaurants and caterers. You need no account.',
  language: 'Page language',
  search: 'Restaurant name or area',
  filters: 'Show only',
  openNow: 'Open now',
  catering: 'Offers catering',
  loading: 'Loading the restaurants',
  found: (count: number) => (count === 1 ? '1 restaurant' : `${count} restaurants`),
  emptyTitle: 'No restaurants here yet',
  emptyBody: 'A restaurant appears here when its owner chooses to be listed.',
  noMatches: 'No restaurant matches',
  noMatchesBody: 'Try another name or area, or see all of them.',
  showAll: 'Show all restaurants',
  failed: 'The list did not load',
  viewMenu: 'View menu',
  viewMenuOf: (name: string) => `View menu of ${name}`,
  viewCatering: 'Catering menu',
  viewCateringOf: (name: string) => `Catering menu of ${name}`,
  forOwners: 'Do you run a restaurant?',
  createMenu: 'Create your menu',
};
export type DirectoryStrings = typeof en;

const ta: DirectoryStrings = {
  title: 'SeptaMenu உணவகங்கள்',
  intro: 'உணவகங்கள், கேட்டரிங் செய்பவர்களின் மெனுவை இங்கே பாருங்கள். கணக்கு தேவையில்லை.',
  language: 'பக்கத்தின் மொழி',
  search: 'பெயர் அல்லது பகுதி',
  filters: 'இவற்றை மட்டும் காட்டு',
  openNow: 'இப்போது திறந்திருப்பவை',
  catering: 'கேட்டரிங் செய்பவை',
  loading: 'உணவகங்களின் பட்டியல் வருகிறது',
  found: (count) => (count === 1 ? '1 உணவகம்' : `${count} உணவகங்கள்`),
  emptyTitle: 'இங்கே இன்னும் உணவகங்கள் இல்லை',
  emptyBody: 'உரிமையாளர் விரும்பிச் சேர்த்த உணவகங்கள் இங்கே வரும்.',
  noMatches: 'அப்படி ஒரு உணவகம் இல்லை',
  noMatchesBody: 'வேறு பெயர் அல்லது பகுதியைத் தேடுங்கள், அல்லது எல்லாவற்றையும் பாருங்கள்.',
  showAll: 'எல்லா உணவகங்களையும் காட்டு',
  failed: 'பட்டியல் திறக்கவில்லை',
  viewMenu: 'மெனுவைப் பார்',
  viewMenuOf: (name) => `${name}: மெனுவைப் பார்`,
  viewCatering: 'கேட்டரிங் மெனு',
  viewCateringOf: (name) => `${name}: கேட்டரிங் மெனு`,
  forOwners: 'உணவகம் நடத்துகிறீர்களா?',
  createMenu: 'உங்கள் மெனுவை உருவாக்குங்கள்',
};

export const DIRECTORY_STRINGS: Record<Language, DirectoryStrings> = { en, ta };
