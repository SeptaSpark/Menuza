import { useApi } from '../services/ApiProvider';

export function DemoBanner({ sampleActivity = false, short = false }: { sampleActivity?: boolean; short?: boolean }) {
  if (useApi().mode !== 'demo') return null;
  return (
    <p className="demo-banner" role="note">
      <strong>Demo</strong> {sampleActivity ? 'These figures include made-up sample activity.'  : short ? 'Sample menu, not a real restaurant.' : 'Sample data, saved only in this browser. Not a real restaurant.'}
    </p>
  );
}
