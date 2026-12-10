import { test } from "node:test";
import assert from "node:assert/strict";
import { getBlockedChapterId } from "../src/lib/chapter-sequencing.ts";
import { getBlockedLessonId } from "../src/lib/lesson-sequencing.ts";

function client(tables) {
  return {
    from(name) {
      let rows = tables[name] ?? [];
      const query = {
        select() { return query; },
        eq(key, value) { rows = rows.filter((row) => row[key] === value); return query; },
        in(key, values) { rows = rows.filter((row) => values.includes(row[key])); return query; },
        order(key) { rows = [...rows].sort((a, b) => a[key] - b[key]); return query; },
        then(resolve, reject) { return Promise.resolve({ data: rows, error: null }).then(resolve, reject); },
      };
      return query;
    },
  };
}

const chapters = [
  { id: "c1", sort_order: 1, course_version_id: "v1", is_published: true },
  { id: "c2", sort_order: 2, course_version_id: "v1", is_published: true },
];
const lessons = [
  { id: "l1", sort_order: 1, chapter_id: "c1", is_published: true },
  { id: "l2", sort_order: 2, chapter_id: "c1", is_published: true },
  { id: "l3", sort_order: 1, chapter_id: "c2", is_published: true },
];
const progress = (ids) => ids.map((lesson_id) => ({ user_id: "u1", lesson_id, completed_at: "2026-01-01" }));

test("chapter access requires all earlier published lessons", async () => {
  assert.equal(await getBlockedChapterId(client({ chapters, lessons, user_lesson_progress: progress(["l1"]) }), "u1", "v1", "c2"), "c1");
  assert.equal(await getBlockedChapterId(client({ chapters, lessons, user_lesson_progress: progress(["l1", "l2"]) }), "u1", "v1", "c2"), null);
  await assert.rejects(getBlockedChapterId(client({ chapters }), "u1", "v1", "unknown"), /unavailable/);
});

test("lesson access requires prior completion and a published target", async () => {
  assert.equal(await getBlockedLessonId(client({ lessons, user_lesson_progress: [] }), "u1", "c1", "l2"), "l1");
  assert.equal(await getBlockedLessonId(client({ lessons, user_lesson_progress: progress(["l1"]) }), "u1", "c1", "l2"), null);
  await assert.rejects(getBlockedLessonId(client({ lessons }), "u1", "c1", "unknown"), /unavailable/);
});
