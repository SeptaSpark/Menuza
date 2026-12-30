import { PageHeader } from '../components/PageHeader';
import { EmptyState } from '../components/States';
import { Thumb } from '../components/Thumb';
import { usePageTitle } from '../hooks/usePageTitle';
import { useAdmin } from '../layouts/AdminLayout';
import '../styles/owner-pages.css';
import { shortDate } from '../utils/dates';

export default function AdminAccountsPage() {
  usePageTitle('New accounts');
  const { waiting } = useAdmin().overview;
  return (
    <>
      <PageHeader title="New accounts">People who signed up but have not added a restaurant yet. A call may help them start.</PageHeader>
      {waiting.length ? (
        <ul className="row-list">
          {waiting.map((account) => (
            <li key={account.id} className="admin-row">
              <Thumb name={account.name || account.email} />
              <div className="admin-name">
                <strong>{account.name || 'No name given'}</strong>
                <p className="muted"><a href={`mailto:${account.email}`}>{account.email}</a>, signed up {shortDate(account.createdAt)}</p>
              </div>
            </li>
          ))}
        </ul>
      ) : <EmptyState title="Nobody is waiting">Everyone who signed up has added a restaurant.</EmptyState>}
    </>
  );
}
