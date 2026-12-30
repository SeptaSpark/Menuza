import { LinkButton } from '../components/Button';
import { DemoBanner } from '../components/DemoBanner';
import { usePageTitle } from '../hooks/usePageTitle';

export default function NotFoundPage() {
  usePageTitle('Page not found');
  return (
    <><DemoBanner />
    <main className="page-center">
      <div className="empty-state"><h1>Page not found</h1><p>The address may be mistyped, or the page has moved.</p><LinkButton to="/">Go to the home page</LinkButton></div>
    </main></>
  );
}
