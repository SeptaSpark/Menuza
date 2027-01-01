export function ConfigErrorPage({ problems }: { problems: string[] }) {
  return (
    <main className="page-center">
      <div className="stack" style={{ maxWidth: 560 }}>
        <h1>SeptaMenu is not connected to its database</h1>
        <p>This site was published without the settings it needs:</p>
        <ul>{problems.map((problem) => <li key={problem}>{problem}</li>)}</ul>
        <p>Set them in your hosting provider’s environment variables and publish again. To show sample data instead, set <code>VITE_DEMO_MODE=true</code>. The steps are in <code>docs/DEPLOYMENT.md</code>.</p>
      </div>
    </main>
  );
}
