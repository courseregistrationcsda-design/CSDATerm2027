import { infoBlocks, term } from "@/lib/data";

export default function InfoPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        Everything you need to know
      </h1>
      <p className="mt-2 text-zinc-600">
        Key information for the {term.name} — term dates, registration,
        policies, and who to contact.
      </p>

      <div className="mt-8 space-y-6">
        {infoBlocks.map((block) => (
          <section
            key={block.id}
            className="rounded-lg border border-zinc-200 bg-white p-6"
          >
            <h2 className="font-semibold text-zinc-900">{block.title}</h2>
            <div className="mt-2 space-y-2">
              {block.paragraphs.map((paragraph, index) => (
                <p key={index} className="text-sm text-zinc-700">
                  {paragraph}
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
