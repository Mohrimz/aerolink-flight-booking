'use client';

export default function GlobalError({ error, reset }) {
  return (
    <html lang="en">
      <body className="flex min-h-screen items-center justify-center bg-slate-50 px-4 text-slate-900">
        <div className="max-w-lg rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
          <p className="text-sm font-semibold uppercase tracking-[0.24em] text-sky-700">Application error</p>
          <h1 className="mt-3 text-2xl font-semibold text-slate-950">Something went wrong</h1>
          <p className="mt-3 text-sm leading-6 text-slate-600">{error.message}</p>
          <button
            type="button"
            onClick={reset}
            className="mt-6 rounded-xl bg-sky-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-sky-500"
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}