export default function PublicPageLoading() {
  return (
    <section className="container-shell section-pad" aria-busy="true" aria-label="Loading page">
      <div className="animate-pulse">
        <div className="h-3 w-28 rounded bg-sand" />
        <div className="mt-4 h-10 max-w-xl rounded bg-sand sm:h-12" />
        <div className="mt-5 h-4 max-w-2xl rounded bg-sand" />
        <div className="mt-2 h-4 max-w-xl rounded bg-sand" />
        <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((item) => (
            <div key={item} className="overflow-hidden rounded-3xl border border-line bg-white">
              <div className="aspect-[4/3] bg-sand" />
              <div className="space-y-3 p-6">
                <div className="h-3 w-1/3 rounded bg-sand" />
                <div className="h-6 w-4/5 rounded bg-sand" />
                <div className="h-4 w-1/2 rounded bg-sand" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
