import Link from "next/link";

export default function TeamNotFound() {
  return (
    <main className="wrap team-page">
      <header className="page-heading">
        <h1>Team not found</h1>
        <p>Search the directory for the name used in the archive.</p>
      </header>
      <Link className="primary" href="/teams">Browse teams</Link>
    </main>
  );
}
