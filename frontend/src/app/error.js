'use client';

export default function ErrorPage({ error, reset }) {
  return (
    <div className="flex min-h-[70vh] items-center justify-center px-4">
      <div className="max-w-lg rounded-3xl border border-sand-line bg-white p-8 shadow-soft">
        <p className="text-sm font-semibold uppercase tracking-[0.24em] text-brand-600">Application error</p>
        <h1 className="mt-3 font-display text-2xl font-semibold text-ink">Something went wrong</h1>
        <p className="mt-3 text-sm leading-6 text-ink-soft">{error.message}</p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-xl bg-brand-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-brand-700"
        >
          Try again
        </button>
      </div>
    </div>
  );
}
