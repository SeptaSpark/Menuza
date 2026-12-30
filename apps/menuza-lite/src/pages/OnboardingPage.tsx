import { useCallback, useState } from 'react';
import { Navigate, useNavigate } from 'react-router';
import { Brand } from '../components/Brand';
import { Button } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { newBusinessDraft } from '../components/owner/businessDraft';
import { BusinessForm, type BusinessImages } from '../components/owner/BusinessForm';
import { AFTER_SAVE } from '../components/owner/LeaveGuard';
import { saveWithImages } from '../components/owner/saveWithImages';
import { ErrorState, PageLoader } from '../components/States';
import { useToast } from '../components/Toast';
import { useLoad } from '../hooks/useLoad';
import { usePageTitle } from '../hooks/usePageTitle';
import { useApi } from '../services/ApiProvider';
import '../styles/owner.css';
import '../styles/owner-pages.css';
import type { Business } from '../types';
import { NO_CATERING } from '../utils/catering';
import type { BusinessDraft } from '../validation';

export default function OnboardingPage() {
  usePageTitle('Set up your restaurant');
  const api = useApi();
  const notify = useToast();
  const navigate = useNavigate();
  const { data: existing, error, reload } = useLoad(useCallback(() => api.business.getMine(), [api]));
  const [initial] = useState(newBusinessDraft);

  const create = async (draft: BusinessDraft, images: BusinessImages) => {
    let business: Business;
    try {
      business = await api.business.create({ ...draft, ...NO_CATERING, logoPath: null, coverPath: null, status: 'draft' });
    } catch (cause) {
      // An earlier attempt may have been saved although its answer never arrived.
      const earlier = await api.business.getMine().catch(() => null);
      if (!earlier) throw cause;
      notify('Your restaurant was already saved. Check its details in Settings.');
      navigate('/dashboard', { replace: true, state: AFTER_SAVE });
      return true;
    }
    const { id } = business;
    let picturesSaved = true;
    if (images.logo || images.cover) {
      try {
        await saveWithImages(api, id, async (put) =>
          api.business.update(id, { logoPath: (await put('logo', images.logo, null)) ?? null, coverPath: (await put('cover', images.cover, null)) ?? null }));
      } catch {
        picturesSaved = false;
      }
    }
    if (picturesSaved) notify('Your restaurant is saved. Next, add your menu.');
    else notify('Your restaurant is saved, but the picture could not be added. You can add it in Settings.', 'error');
    navigate('/dashboard', { replace: true, state: AFTER_SAVE });
    return true;
  };

  if (error) return <main className="page-center"><ErrorState message={error} onRetry={reload} /></main>;
  if (existing === undefined) return <PageLoader />;
  if (existing) return <Navigate to="/dashboard" replace />;
  return (
    <div className="onboarding">
      <DemoBanner />
      <header className="onboarding-top"><Brand /><Button variant="quiet" onClick={() => navigate('/sign-out', { state: { signOut: true } })}>Sign out</Button></header>
      <main className="onboarding-main">
        <div>
          <h1>Set up your restaurant</h1>
          <p className="muted">Customers will not see anything until you publish. You can change all of this later.</p>
        </div>
        <BusinessForm isNew initial={initial} submitLabel="Save and continue" onSubmit={create} />
      </main>
    </div>
  );
}
