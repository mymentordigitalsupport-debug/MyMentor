import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";

const id = (n) => `00000000-0000-0000-0000-${String(n).padStart(12, "0")}`;

test("sequence and publication migrations enforce access on an isolated PostgreSQL schema", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create role anon nologin;
      create role authenticated nologin;
      create schema auth;
      create function auth.uid() returns uuid language sql stable as $$
        select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
      $$;
      grant usage on schema auth to authenticated, anon;
      create table public.profiles (user_id uuid primary key, role text, status text);
      create table public.courses (id uuid primary key, slug text, is_published boolean);
      create table public.course_versions (id uuid primary key, course_id uuid, status text);
      create table public.chapters (id uuid primary key, course_version_id uuid, sort_order integer, is_published boolean);
      create table public.lessons (id uuid primary key, chapter_id uuid, sort_order integer, is_published boolean);
      create table public.user_lesson_progress (user_id uuid, lesson_id uuid, status text, completed_at timestamptz, primary key(user_id, lesson_id));
      create table public.course_entitlements (user_id uuid, course_version_id uuid, chapter_id uuid, access_level text, active boolean);
      create table public.lesson_content_blocks (id uuid primary key, lesson_id uuid);
      create table public.reflection_prompts (id uuid primary key, lesson_id uuid);
      create table public.pause_reflect_cards (id uuid primary key, lesson_id uuid);
      create table public.quizzes (id uuid primary key, lesson_id uuid);
      create table public.quiz_questions (id uuid primary key, quiz_id uuid);
      create table public.resources (title text, file_url text, status text, is_published boolean);
      create table public.mentor_media (id uuid primary key, media_url text not null);
      grant usage on schema public to authenticated, anon;
      grant select on public.courses, public.course_versions, public.chapters, public.lessons, public.course_entitlements to authenticated;
      grant select, insert, update on public.user_lesson_progress to authenticated;
      grant select on public.lesson_content_blocks, public.quizzes to authenticated;
      grant select on public.mentor_media to public, anon;
      alter table public.lesson_content_blocks enable row level security;
      create policy member_blocks on public.lesson_content_blocks for select to authenticated using (true);
      insert into public.profiles values ('${id(1)}','user','active'), ('${id(2)}','admin','active');
      insert into public.courses values ('${id(10)}','uprooting-drug-abuse',true), ('${id(11)}','from-addicts-to-leaders',true), ('${id(12)}','protecting-the-next-generation',true);
      insert into public.course_versions values ('${id(20)}','${id(10)}','published'), ('${id(21)}','${id(11)}','published'), ('${id(22)}','${id(12)}','published');
      insert into public.chapters values ('${id(30)}','${id(20)}',1,true), ('${id(31)}','${id(20)}',2,true), ('${id(32)}','${id(20)}',3,false);
      insert into public.lessons values ('${id(40)}','${id(30)}',1,true), ('${id(41)}','${id(30)}',2,true), ('${id(42)}','${id(31)}',1,true), ('${id(43)}','${id(32)}',1,true);
      insert into public.course_entitlements values ('${id(1)}','${id(20)}',null,'full_course',true);
      insert into public.lesson_content_blocks values ('${id(50)}','${id(40)}'), ('${id(51)}','${id(41)}'), ('${id(52)}','${id(42)}');
      insert into public.resources values ('Support Options',null,'published',true), ('Trigger Map Worksheet','existing.pdf','published',true);
    `);

    for (const migration of [
      "20261208000000_enforce_chapter_sequence.sql",
      "20261208000001_unpublish_sample_courses.sql",
      "20261208000002_unpublish_empty_resources.sql",
      "20261208000003_restrict_sequential_lesson_content.sql",
      "20261208000004_restrict_anonymous_media_metadata.sql",
    ]) await db.exec(await readFile(new URL(`../supabase/migrations/${migration}`, import.meta.url), "utf8"));

    const samples = await db.query("select is_published from public.courses where slug <> 'uprooting-drug-abuse'");
    assert.ok(samples.rows.every((row) => row.is_published === false));
    const resources = await db.query("select title,is_published from public.resources order by title");
    assert.deepEqual(resources.rows.map((row) => row.is_published), [false, true]);
    const privileges = await db.query("select has_table_privilege('anon', 'public.mentor_media', 'select') as allowed");
    assert.equal(privileges.rows[0].allowed, false);

    await db.exec(`select set_config('request.jwt.claim.sub', '${id(1)}', false); set role authenticated;`);
    assert.equal((await db.query("select count(*)::int as count from public.lesson_content_blocks")).rows[0].count, 1);
    await assert.rejects(db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(42)}','in_progress',null)`), /Complete previous lessons/);
    await assert.rejects(db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(43)}','in_progress',null)`), /Lesson is unavailable/);
    await db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(40)}','completed',now())`);
    assert.equal((await db.query("select count(*)::int as count from public.lesson_content_blocks")).rows[0].count, 2);
    await assert.rejects(db.exec(`update public.user_lesson_progress set lesson_id = '${id(42)}' where lesson_id = '${id(40)}'`), /Complete previous lessons/);
    await assert.rejects(db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(42)}','in_progress',null)`), /Complete previous lessons/);
    await db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(41)}','completed',now())`);
    await db.exec(`insert into public.user_lesson_progress values ('${id(1)}','${id(42)}','in_progress',null)`);
    assert.equal((await db.query("select count(*)::int as count from public.lesson_content_blocks")).rows[0].count, 3);
    await db.exec(`select set_config('request.jwt.claim.sub', '${id(2)}', false);`);
    assert.equal((await db.query("select count(*)::int as count from public.lesson_content_blocks")).rows[0].count, 3);
  } finally {
    await db.close();
  }
});

test("Christian audio attachment preserves existing transcript and alignment", async () => {
  const db = new PGlite();
  try {
    await db.exec(`
      create table public.courses (id uuid primary key, slug text);
      create table public.course_versions (id uuid primary key, course_id uuid, guidance_path text);
      create table public.chapters (id uuid primary key, course_version_id uuid, title text, sort_order integer);
      create table public.lessons (id uuid primary key, chapter_id uuid, title text, sort_order integer);
      create table public.audio_tracks (title text, url text);
      create table public.lesson_content_blocks (lesson_id uuid, block_type text, content jsonb, updated_at timestamptz);
      insert into public.courses values ('${id(10)}','uprooting-drug-abuse');
      insert into public.course_versions values ('${id(20)}','${id(10)}','christian');
      insert into public.chapters values ('${id(30)}','${id(20)}','Chapter',1);
      insert into public.lessons values ('${id(40)}','${id(30)}','Lesson',1);
      insert into public.audio_tracks values ('Christian · Chapter 1: Chapter · Lesson 1: Lesson','audio/example.mp3');
      insert into public.lesson_content_blocks values ('${id(40)}','audio','{"transcript":"keep me","alignment":{"word":1}}'::jsonb,null);
    `);
    await db.exec(await readFile(new URL("../supabase/migrations/20261117000000_attach_christian_lesson_audio.sql", import.meta.url), "utf8"));
    const result = await db.query("select block_type, content from public.lesson_content_blocks");
    assert.equal(result.rows[0].block_type, "audio");
    assert.deepEqual(result.rows[0].content, { title: "Lesson", storage_path: "audio/example.mp3", transcript: "keep me", alignment: { word: 1 } });
  } finally {
    await db.close();
  }
});
