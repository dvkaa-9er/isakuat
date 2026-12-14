// Build-time constant, not computed at request time: Next.js's Cache Components
// mode rejects `new Date()` during static prerendering of pages like /_not-found.
const BUILD_YEAR = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="border-t border-border py-8 text-sm text-muted">
      <div className="mx-auto max-w-7xl px-4 sm:px-6">
        <p>&copy; {BUILD_YEAR} IsakuAT. All titles are original or licensed content.</p>
      </div>
    </footer>
  );
}
