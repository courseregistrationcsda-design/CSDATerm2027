import { CourseCard } from "@/components/course-card";
import { courses } from "@/lib/data";

export default function CoursesPage() {
  return (
    <div className="mx-auto max-w-5xl px-4 py-10">
      <h1 className="text-2xl font-semibold tracking-tight text-zinc-900">
        2027 Term courses
      </h1>
      <p className="mt-2 text-zinc-600">
        Select a course to view its description and available sections.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        {courses.map((course) => (
          <CourseCard key={course.id} course={course} />
        ))}
      </div>
    </div>
  );
}
