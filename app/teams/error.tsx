"use client";

export default function TeamError({ reset }: { reset: () => void }) {
  return (
    <main className="wrap team-page">
      <header className="page-heading">
        <h1>Team records are unavailable</h1>
        <p>The archive couldn’t load these records.</p>
      </header>
      <button type="button" className="primary" onClick={reset}>Try again</button>
    </main>
  );
}
