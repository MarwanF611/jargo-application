"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { api, useApi } from "@/lib/client";
import { LessonIcon } from "@/components/lesson-icon";
import { Button, Card, ErrorNote, Skeleton, cx } from "@/components/ui";

export type StandardCourse = {
  key: string;
  title: string;
  description: string;
  icon: string;
  sample: string[];
  wordCount: number;
  lessonId: string | null;
  status: "available" | "online" | "offline";
};

/** On/off switch that shows "Online" or "Offline". */
export function PublishSwitch({
  published,
  busy,
  onChange,
  label,
}: {
  published: boolean;
  busy?: boolean;
  onChange: (published: boolean) => void;
  label: string;
}) {
  return (
    <button
      type="button"
      role="switch"
      aria-checked={published}
      aria-label={label}
      disabled={busy}
      onClick={() => onChange(!published)}
      className="press inline-flex items-center gap-2 rounded-full text-sm font-semibold disabled:opacity-60"
    >
      <span
        className={cx(
          "relative inline-block h-6 w-11 rounded-full transition-colors",
          published ? "bg-green-600" : "bg-[#cdd7de]",
        )}
      >
        <span
          className={cx(
            "absolute top-0.5 left-0.5 size-5 rounded-full bg-white shadow transition-transform",
            published && "translate-x-5",
          )}
        />
      </span>
      <span className={published ? "text-green-700" : "text-muted"}>{published ? "Online" : "Offline"}</span>
    </button>
  );
}

/** The ready-made courses: add one, or put it online / take it offline. */
export function StandardCourses({ onChange }: { onChange?: () => void }) {
  const { data, setData } = useApi<{ courses: StandardCourse[] }>("/api/company/standard-courses");
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function set(key: string, published: boolean) {
    setBusy(key);
    setError(null);
    try {
      const result = await api<{ courses: StandardCourse[] }>("/api/company/standard-courses", {
        method: "PATCH",
        json: { key, published },
      });
      setData(result);
      onChange?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Opslaan is mislukt.");
    } finally {
      setBusy(null);
    }
  }

  return (
    <section className="mt-10">
      <h2 className="text-xl font-extrabold text-navy-900">Standaardcursussen</h2>
      <p className="mt-1 text-sm text-muted">
        Kant-en-klare cursussen per sector. Zet ze online voor je medewerkers of haal ze offline. Offline cursussen en
        voortgang blijven bewaard.
      </p>
      <div className="mt-3">
        <ErrorNote>{error}</ErrorNote>
      </div>
      {!data ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 3 }, (_, i) => (
            <Skeleton key={i} className="h-28" />
          ))}
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {data.courses.map((c) => (
            <li key={c.key}>
              <Card className="flex h-full flex-col p-4">
                <div className="flex items-start gap-3">
                  <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-green-50 text-green-600">
                    <LessonIcon name={c.icon} className="size-5" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {c.lessonId ? (
                      <Link href={`/dashboard/lessons/${c.lessonId}`} className="font-bold hover:text-green-700">
                        {c.title}
                      </Link>
                    ) : (
                      <p className="font-bold">{c.title}</p>
                    )}
                    <p className="text-[13px] text-muted">
                      {c.wordCount} woorden · {c.sample.join(", ")}
                    </p>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  {c.status === "available" ? (
                    <Button
                      size="sm"
                      variant="secondary"
                      icon={<Plus className="size-4" />}
                      loading={busy === c.key}
                      onClick={() => set(c.key, true)}
                    >
                      Online zetten
                    </Button>
                  ) : (
                    <PublishSwitch
                      published={c.status === "online"}
                      busy={busy === c.key}
                      label={`${c.title} online`}
                      onChange={(published) => set(c.key, published)}
                    />
                  )}
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
