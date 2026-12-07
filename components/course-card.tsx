import type { Course } from "@/lib/types";
import Link from "next/link";

export function CourseCard({ course }: { course: Course }) {
  return (
    <Link
      href={`/courses/${course.id}`}
      className="block rounded-lg border border-zinc-200 bg-white p-5 transition-colors hover:border-zinc-400 hover:bg-zinc-50"
    >
      <div className="flex items-baseline justify-between gap-4">
        <h3 className="font-semibold text-zinc-900">{course.title}</h3>
        <span className="shrink-0 font-mono text-sm text-zinc-500">
          {course.code}
        </span>
      </div>
      <p className="mt-2 line-clamp-2 text-sm text-zinc-600">
        {course.description}
      </p>
      <p className="mt-3 text-xs text-zinc-500">
        {course.credits} credits · {course.sections.length} section
        {course.sections.length === 1 ? "" : "s"} available
      </p>
    </Link>
  );
}
