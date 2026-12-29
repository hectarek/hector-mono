import { Button } from "@repo/ui/components/button";
import { useEffect, useState } from "react";
import type { LessonView } from "../lab/api";
import { LessonPage } from "./components/lesson-page";
import { useProgress } from "./use-progress";

const lessonInAddress = () => window.location.hash.slice(1);

export function App() {
  const [lessons, setLessons] = useState<LessonView[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [lessonId, setLessonId] = useState(lessonInAddress);
  const { isDone, markDone } = useProgress();

  useEffect(() => {
    const load = async () => {
      const response = await fetch("/lab/lessons");
      if (!response.ok) throw new Error("The lab didn't answer");
      setLessons(await response.json());
    };
    load().catch(() => setFailed(true));
    const follow = () => {
      setLessonId(lessonInAddress());
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", follow);
    return () => window.removeEventListener("hashchange", follow);
  }, []);

  if (failed) {
    return (
      <p className="p-10">
        The demo servers aren&apos;t answering. Start them with{" "}
        <code>bun run dev --filter=auth-lab</code>, then reload.
      </p>
    );
  }
  if (!lessons) return null;
  const index = Math.max(
    0,
    lessons.findIndex(({ id }) => id === lessonId),
  );
  const lesson = lessons[index];
  if (!lesson) return null;

  return (
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-8 lg:grid-cols-5">
      <nav aria-label="Lessons" className="flex flex-col gap-1 lg:col-span-1">
        <p className="px-2.5 pb-2 font-heading text-lg font-semibold">
          Auth lab
        </p>
        {lessons.map(({ id, title, flows }, position) => {
          const done = flows.filter((flow) => isDone(id, flow.id)).length;
          return (
            <Button
              key={id}
              variant={id === lesson.id ? "secondary" : "ghost"}
              className="h-auto justify-between whitespace-normal"
              nativeButton={false}
              render={
                <a
                  href={`#${id}`}
                  aria-current={id === lesson.id ? "page" : undefined}
                >
                  <span className="py-1.5 pr-2 text-left">
                    {position + 1}. {title}
                  </span>
                  <span className="text-xs text-muted-foreground">
                    {done}/{flows.length}
                  </span>
                </a>
              }
            />
          );
        })}
      </nav>
      <main className="min-w-0 lg:col-span-4">
        <LessonPage
          key={lesson.id}
          lesson={lesson}
          number={index + 1}
          next={lessons[index + 1]}
          isDone={(flowId) => isDone(lesson.id, flowId)}
          onDone={(flowId) => markDone(lesson.id, flowId)}
        />
      </main>
    </div>
  );
}
