import Link from "next/link";

export default function MatchNotFound() {
  return (
    <main className="wrap hub-page">
      <header className="page-heading">
        <h1>Match not found</h1>
        <p>Find results and fixtures in the match archive.</p>
      </header>
      <Link className="primary" href="/matches">Browse match results</Link>
    </main>
  );
}
