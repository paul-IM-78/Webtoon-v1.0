export default function DailyWebtoonsLoading() {
  return (
    <main className="min-h-screen bg-background">
      <div className="border-b border-white/5 bg-surface/30 pt-24">
        <div className="mx-auto max-w-7xl px-4 pb-8 sm:px-6 lg:px-8">
          <div className="h-6 w-32 animate-pulse rounded-full bg-surface-light/60" />
          <div className="mt-4 h-10 w-64 animate-pulse rounded bg-surface-light/60" />
          <div className="mt-3 h-4 w-full max-w-xl animate-pulse rounded bg-surface-light/40" />
          <div className="mt-6 flex gap-2 overflow-hidden">
            {Array.from({ length: 7 }).map((_, index) => (
              <div
                key={index}
                className="h-[66px] min-w-[78px] animate-pulse rounded-xl bg-surface-light/50"
              />
            ))}
          </div>
        </div>
      </div>

      <section className="mx-auto max-w-7xl px-4 py-8 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6">
          {Array.from({ length: 12 }).map((_, index) => (
            <div key={index} className="w-[160px] sm:w-[180px]">
              <div className="aspect-[3/4] animate-pulse rounded-xl bg-surface-light/50" />
              <div className="mt-3 h-4 animate-pulse rounded bg-surface-light/40" />
              <div className="mt-2 h-3 w-2/3 animate-pulse rounded bg-surface-light/30" />
            </div>
          ))}
        </div>
      </section>
    </main>
  );
}
