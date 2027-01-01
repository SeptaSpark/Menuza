import { useState } from 'react';
import { Button } from '../components/Button';
import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { useToast } from '../components/Toast';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import { errorMessage } from '../services/api';
import { useApi } from '../services/ApiProvider';
import '../styles/owner-pages.css';
import { dateAndTime } from '../utils/dates';

export default function AdminProblemsPage() {
  usePageTitle('Problems');
  const api = useApi();
  const notify = useToast();
  const { overview: { problems }, removeProblem } = useAdmin();
  const [busy, setBusy] = useState<string | null>(null);

  const clear = async (id: string) => {
    setBusy(id);
    try {
      await api.admin.clearProblem(id);
      removeProblem(id);
      notify('Removed. It comes back if it happens again.');
    } catch (cause) {
      notify(errorMessage(cause), 'error');
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeader title="Problems">Faults that customers or owners ran into. A lost internet connection is not listed. Entries go after 30 quiet days.</PageHeader>
      {problems.length ? (
        <ul className="row-list">
          {problems.map((problem) => (
            <li key={problem.id} className="admin-row problem-row">
              <div className="admin-name">
                <strong>{problem.kind === 'service' ? 'The database gave an unexpected answer' : 'A page stopped working'}</strong>
                <p className="muted">{problem.page && <>On {problem.page}. </>}{problem.count === 1 ? 'Once' : `${problem.count} times`}, last on {dateAndTime(problem.lastSeen)}</p>
                <code>{problem.message}</code>
              </div>
              <Button busy={busy === problem.id} onClick={() => void clear(problem.id)}>Mark as fixed</Button>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="No problems reported">Nothing has gone wrong that SeptaMenu noticed.</EmptyState>}
    </>
  );
}
