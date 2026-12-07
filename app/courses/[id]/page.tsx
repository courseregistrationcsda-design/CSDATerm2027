import { getCourseById, courses } from "@/lib/data";
import Link from "next/link";
import { notFound } from "next/navigation";

/** Prerender each known course detail page at build time. */
export function generateStaticParams() {
  return courses.map((course) => ({ id: course.id }));
}

export default async function CourseDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const course = getCourseById(id);

  if (!course) {
    notFound();
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <Link
        href="/courses"
        className="text-sm font-medium text-zinc-600 hover:text-zinc-900"
      >
        ← Back to courses
      </Link>

      <div className="mt-4 flex items-baseline gap-3">
        <span className="font-mono text-sm text-zinc-500">
          {course.code}
        </span>
        <span className="text-sm text-zinc-500">
          {course.credits} credits
        </span>
      </div>
      <h1 className="mt-1 text-3xl font-semibold tracking-tight text-zinc-900">
        {course.title}
      </h1>
      <p className="mt-4 max-w-3xl text-zinc-700">{course.description}</p>

      <h2 className="mt-10 text-xl font-semibold text-zinc-900">
        Available sections
      </h2>
      <div className="mt-4 space-y-4">
        {course.sections.map((section) => (
          <section
            key={section.id}
            className="rounded-lg border border-zinc-200 bg-white p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-semibold text-zinc-900">
                {section.label}
              </h3>
              <p className="text-sm text-zinc-500">
                Instructor: {section.instructor}
              </p>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-zinc-200 text-left text-zinc-500">
                    <th className="py-2 pr-4 font-medium">Day</th>
                    <th className="py-2 pr-4 font-medium">Time</th>
                    <th className="py-2 font-medium">Room</th>
                  </tr>
                </thead>
                <tbody>
                  {section.schedule.map((meeting, index) => (
                    <tr
                      key={index}
                      className="border-b border-zinc-100 last:border-0"
                    >
                      <td className="py-2 pr-4 font-medium text-zinc-900">
                        {meeting.weekday}
                      </td>
                      <td className="py-2 pr-4 text-zinc-600">
                        {meeting.startTime}–{meeting.endTime}
                      </td>
                      <td className="py-2 text-zinc-600">
                        {meeting.room}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <p className="mt-4 text-sm text-zinc-500">
              Capacity: {section.enrolled} / {section.capacity} enrolled
            </p>
          </section>
        ))}
      </div>
    </div>
  );
}
