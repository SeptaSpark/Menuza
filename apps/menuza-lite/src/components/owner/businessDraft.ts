import type { Business } from '../../types';
import { everyDay } from '../../utils/hours';
import { formatWhatsApp } from '../../utils/phone';
import type { BusinessDraft } from '../../validation';

export function newBusinessDraft(): BusinessDraft {
  return {
    name: '', slug: '', description: '', descriptionTa: '', address: '', phone: '', whatsapp: '',
    openingHours: everyDay({ open: '08:00', close: '22:00' }), defaultLanguage: 'en', theme: 'burgundy', brandColor: null, template: null, googleReviewUrl: '',
  };
}

export function toBusinessDraft(business: Business): BusinessDraft {
  const { name, slug, description, descriptionTa, address, phone, whatsapp, openingHours, defaultLanguage, theme, brandColor, template, googleReviewUrl } = business;
  return { name, slug, description, descriptionTa, address, phone, whatsapp: formatWhatsApp(whatsapp), openingHours, defaultLanguage, theme, brandColor, template, googleReviewUrl };
}
