import { term } from "@/lib/data";

export default function RegisterPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        Register for the 2027 term
      </h1>

      <div className="mt-6 rounded-lg border border-zinc-200 bg-white p-6">
        <h2 className="font-semibold text-zinc-900">Registration</h2>
        <p className="mt-2 text-zinc-600">
          The registration flow opens once the 2027 term inputs are
          confirmed. In the meantime, you can review the course offerings
          and section schedules to plan your enrollment.
        </p>
        <p className="mt-3 text-sm text-zinc-500">
          Term window: {term.startDate} to {term.endDate}.
        </p>
      </div>

      <div className="mt-6 rounded-lg border border-dashed border-zinc-300 bg-zinc-50 p-6">
        <h2 className="font-semibold text-zinc-900">Coming up</h2>
        <ul className="mt-2 space-y-1 text-sm text-zinc-600">
          <li>• Step-by-step registration instructions</li>
          <li>• Section selection and seat availability</li>
          <li>• Registration confirmation summary</li>
        </ul>
        <p className="mt-3 text-xs text-zinc-500">
          This section will be filled in once the registration inputs are
          provided.
        </p>
      </div>
    </div>
  );
}
