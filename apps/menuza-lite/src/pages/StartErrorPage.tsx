import { Button } from '../components/Button';

/** Shown when the app itself could not be downloaded. Customers may see it, so it speaks both languages. */
export function StartErrorPage() {
  return (
    <main className="page-center">
      <div className="empty-state">
        <h1>This page did not load</h1>
        <p>Check your internet connection and try again.</p>
        <p lang="ta">இன்டர்நெட் இருக்கிறதா என்று பார்த்து மீண்டும் முயலுங்கள்.</p>
        <Button variant="primary" onClick={() => window.location.reload()}>Try again · <span lang="ta">மீண்டும் முயலுங்கள்</span></Button>
      </div>
    </main>
  );
}
