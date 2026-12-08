"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  Archive,
  BookOpen,
  ClipboardPaste,
  Languages,
  Pencil,
  Plus,
} from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusPill } from "@/components/ui/status-pill";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { TEST_MIN_MATERIAL, topicLabel } from "@/lib/domain/tests";
import { useUrlState } from "@/lib/hooks/use-url-state";
import {
  archiveWord,
  pasteWords,
  renameTopic,
  saveWord,
  setWordActive,
  type PasteReport,
} from "@/lib/tests/actions";
import type { TopicRow, WordRow } from "@/lib/tests/queries";
import {
  topicSchema,
  wordSchema,
  type TestErrorKey,
  type TopicInput,
  type WordInput,
} from "@/lib/validation/tests";

type Role = "owner" | "manager" | "teacher";

function RenameDialog({
  topic,
  onClose,
}: {
  topic: TopicRow;
  onClose: () => void;
}) {
  const t = useTranslations("tests");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<TestErrorKey | null>(null);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TopicInput>({
    resolver: zodResolver(topicSchema),
    defaultValues: { id: topic.id, title: topic.title },
  });

  const onSubmit = handleSubmit((values) => {
    setFailure(null);
    startTransition(async () => {
      const result = await renameTopic(values);
      if (!result.ok) return setFailure(result.error);
      toast(t("topics.renamed"));
      onClose();
    });
  });

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      <Field
        label={t("topics.name")}
        htmlFor="topic-title"
        error={
          errors.title?.message
            ? t(`errors.${errors.title.message as TestErrorKey}`)
            : failure
              ? t(`errors.${failure}`)
              : null
        }
      >
        <Input
          id="topic-title"
          maxLength={80}
          autoComplete="off"
          aria-invalid={errors.title ? true : undefined}
          {...register("title")}
        />
      </Field>
      <DialogFooter>
        <Button variant="secondary" onClick={onClose}>
          {tCommon("cancel")}
        </Button>
        <Button type="submit" variant="primary" disabled={pending}>
          {tCommon("save")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** An example line of a pasted list: the same in every language. */
const PASTE_EXAMPLE = "학교; maktab; школа; school";

const EMPTY = { korean: "", meaning_uz: "", meaning_ru: "", meaning_en: "" };

/** Add a word, or change the one being edited. */
function WordForm({
  topicId,
  word,
  onDone,
}: {
  topicId: string;
  word: WordRow | null;
  onDone: () => void;
}) {
  const t = useTranslations("tests");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<TestErrorKey | null>(null);
  const {
    register,
    handleSubmit,
    reset,
    setFocus,
    formState: { errors },
  } = useForm<WordInput>({
    resolver: zodResolver(wordSchema),
    defaultValues: word
      ? {
          id: word.id,
          topic_id: topicId,
          korean: word.korean,
          meaning_uz: word.meaning_uz,
          meaning_ru: word.meaning_ru ?? "",
          meaning_en: word.meaning_en ?? "",
        }
      : { topic_id: topicId, ...EMPTY },
  });
  const message = (key: string | undefined) =>
    key ? t(`errors.${key as TestErrorKey}`) : null;

  const onSubmit = handleSubmit((values) => {
    setFailure(null);
    startTransition(async () => {
      const result = await saveWord(values);
      if (!result.ok) return setFailure(result.error);
      if (word) return onDone();
      // Ready for the next word.
      reset({ topic_id: topicId, ...EMPTY });
      setFocus("korean");
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex flex-col gap-3 rounded-card border border-border p-3"
      data-word-form
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <Field
          label={t("words.korean")}
          htmlFor="word-korean"
          error={message(errors.korean?.message)}
        >
          <Input
            id="word-korean"
            lang="ko"
            maxLength={80}
            autoComplete="off"
            aria-invalid={errors.korean ? true : undefined}
            {...register("korean")}
          />
        </Field>
        <Field
          label={t("words.uz")}
          htmlFor="word-uz"
          error={message(errors.meaning_uz?.message)}
        >
          <Input
            id="word-uz"
            maxLength={120}
            autoComplete="off"
            aria-invalid={errors.meaning_uz ? true : undefined}
            {...register("meaning_uz")}
          />
        </Field>
        <Field
          label={t("words.ru")}
          htmlFor="word-ru"
          error={message(errors.meaning_ru?.message)}
        >
          <Input
            id="word-ru"
            maxLength={120}
            autoComplete="off"
            {...register("meaning_ru")}
          />
        </Field>
        <Field
          label={t("words.en")}
          htmlFor="word-en"
          error={message(errors.meaning_en?.message)}
        >
          <Input
            id="word-en"
            maxLength={120}
            autoComplete="off"
            {...register("meaning_en")}
          />
        </Field>
      </div>
      {failure ? (
        <p role="alert" className="text-footnote text-danger">
          {t(`errors.${failure}`)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button type="submit" variant="primary" disabled={pending}>
          {word ? null : <Plus aria-hidden />}
          {word ? tCommon("save") : t("words.add")}
        </Button>
        {word ? (
          <Button variant="secondary" onClick={onDone}>
            {tCommon("cancel")}
          </Button>
        ) : null}
      </div>
    </form>
  );
}

/** Many words at once: a line each, as copied from Excel or typed with semicolons. */
function PasteForm({
  topicId,
  onDone,
}: {
  topicId: string;
  onDone: () => void;
}) {
  const t = useTranslations("tests");
  const tCommon = useTranslations("common");
  const [text, setText] = useState("");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<TestErrorKey | null>(null);
  const [report, setReport] = useState<PasteReport | null>(null);

  function submit() {
    setFailure(null);
    startTransition(async () => {
      const result = await pasteWords({ topic_id: topicId, text });
      if (!result.ok) return setFailure(result.error);
      setReport(result.data);
      if (result.data.errors.length === 0) {
        toast(t("words.pasted", { count: result.data.added }));
        onDone();
      }
    });
  }

  return (
    <div
      className="flex flex-col gap-3 rounded-card border border-border p-3"
      data-paste-form
    >
      <Field label={t("words.pasteLabel")} htmlFor="words-paste">
        <Textarea
          id="words-paste"
          lang="ko"
          rows={6}
          value={text}
          onChange={(event) => setText(event.target.value)}
          placeholder={PASTE_EXAMPLE}
        />
      </Field>
      <p className="text-footnote text-text-secondary">
        {t("words.pasteHint")}
      </p>
      {report ? (
        <div className="flex flex-col gap-1 text-footnote" role="status">
          <p className="text-text">
            {t("words.pasteReport", {
              added: report.added,
              skipped: report.skipped,
            })}
          </p>
          {report.errors.map((row) => (
            <p key={row.line} className="text-danger">
              {t("words.pasteLine", { line: row.line })}:{" "}
              {t(`words.pasteErrors.${row.error}`)}
            </p>
          ))}
        </div>
      ) : null}
      {failure ? (
        <p role="alert" className="text-footnote text-danger">
          {t(`errors.${failure}`)}
        </p>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button
          variant="primary"
          disabled={pending || text.trim() === ""}
          onClick={submit}
        >
          {t("words.pasteSave")}
        </Button>
        <Button variant="secondary" onClick={onDone}>
          {tCommon("close")}
        </Button>
      </div>
    </div>
  );
}

function WordsBody({
  topic,
  words,
  role,
}: {
  topic: TopicRow;
  words: WordRow[];
  role: Role;
}) {
  const t = useTranslations("tests");
  const [pending, startTransition] = useTransition();
  const [editing, setEditing] = useState<WordRow | null>(null);
  const [pasting, setPasting] = useState(false);
  const active = words.filter((word) => word.is_active).length;

  const run = (
    action: () => Promise<{ ok: true } | { ok: false; error: TestErrorKey }>,
    done?: string,
  ) =>
    startTransition(async () => {
      const result = await action();
      if (!result.ok) return void toast(t(`errors.${result.error}`));
      if (done) toast(done);
    });

  return (
    <SheetBody>
      <p className="text-footnote text-text-secondary" data-words-status>
        {active >= TEST_MIN_MATERIAL
          ? t("words.open", { count: active })
          : t("words.closed", { count: active, min: TEST_MIN_MATERIAL })}
      </p>
      {pasting ? (
        <PasteForm topicId={topic.id} onDone={() => setPasting(false)} />
      ) : (
        <>
          <WordForm
            key={editing?.id ?? "new"}
            topicId={topic.id}
            word={editing}
            onDone={() => setEditing(null)}
          />
          <Button className="self-start" onClick={() => setPasting(true)}>
            <ClipboardPaste aria-hidden />
            {t("words.paste")}
          </Button>
        </>
      )}
      {words.length === 0 ? (
        <p className="py-6 text-center text-body text-text-secondary">
          {t("words.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border" data-words>
          {words.map((word) => (
            <li
              key={word.id}
              className="flex items-center gap-3 py-2"
              data-word={word.id}
            >
              <span className="min-w-0 flex-1">
                <span
                  lang="ko"
                  className="block text-body font-medium text-text"
                >
                  {word.korean}
                </span>
                <span className="block break-words text-footnote text-text-secondary">
                  {[word.meaning_uz, word.meaning_ru, word.meaning_en]
                    .filter(Boolean)
                    .join(" · ")}
                </span>
              </span>
              <Switch
                checked={word.is_active}
                disabled={pending}
                onCheckedChange={(on) =>
                  run(() => setWordActive({ id: word.id, active: on }))
                }
                aria-label={`${t("words.on")}: ${word.korean}`}
              />
              <Button
                variant="ghost"
                onClick={() => (setPasting(false), setEditing(word))}
                aria-label={`${t("words.edit")}: ${word.korean}`}
              >
                <Pencil aria-hidden />
              </Button>
              {role === "owner" ? (
                <Button
                  variant="ghost"
                  disabled={pending}
                  onClick={() =>
                    run(() => archiveWord(word.id), t("words.archived"))
                  }
                  aria-label={`${t("words.archive")}: ${word.korean}`}
                >
                  <Archive aria-hidden />
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </SheetBody>
  );
}

/**
 * The course: four books, their topics, and how much each topic has to build
 * a test from. The owner and managers name the topics; they and teachers keep
 * the word lists. The open topic's words arrive from the server.
 */
export function TopicsScreen({
  topics,
  role,
  open,
  words,
}: {
  topics: TopicRow[];
  role: Role;
  open: string | null;
  words: WordRow[] | null;
}) {
  const t = useTranslations("tests");
  const { setParams } = useUrlState();
  const [renaming, setRenaming] = useState<TopicRow | null>(null);
  const staff = role !== "teacher";
  const books = [...new Set(topics.map((topic) => topic.book))];
  const opened = topics.find((topic) => topic.id === open) ?? null;

  if (topics.length === 0)
    return <EmptyState icon={BookOpen}>{t("topics.empty")}</EmptyState>;

  return (
    <div className="flex flex-col gap-4" data-slot="topics">
      <p className="text-footnote text-text-secondary">
        {t("topics.about", { min: TEST_MIN_MATERIAL })}
      </p>
      <div className="grid gap-4 md:grid-cols-2">
        {books.map((book) => (
          <section
            key={book}
            className="flex flex-col rounded-card border border-border bg-surface"
            data-book={book}
          >
            <h2 className="border-b border-border px-4 py-3 text-headline text-text">
              {t("topics.book", { book })}
            </h2>
            <ul className="divide-y divide-border">
              {topics
                .filter((topic) => topic.book === book)
                .map((topic) => (
                  <li
                    key={topic.id}
                    className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3"
                    data-topic={topic.id}
                  >
                    <span className="min-w-0 flex-1">
                      <span className="block break-words text-body text-text">
                        {topic.title}
                      </span>
                      <span className="mt-1 flex flex-wrap gap-1.5">
                        <StatusPill
                          tone={
                            topic.questions >= TEST_MIN_MATERIAL
                              ? "success"
                              : "neutral"
                          }
                        >
                          {t("topics.questions", { count: topic.questions })}
                        </StatusPill>
                        <StatusPill
                          tone={
                            topic.words >= TEST_MIN_MATERIAL
                              ? "success"
                              : "neutral"
                          }
                        >
                          {t("topics.words", { count: topic.words })}
                        </StatusPill>
                      </span>
                    </span>
                    <span className="flex gap-1">
                      <Button onClick={() => setParams({ topic: topic.id })}>
                        <Languages aria-hidden />
                        {t("topics.openWords")}
                      </Button>
                      {staff ? (
                        <Button
                          variant="ghost"
                          onClick={() => setRenaming(topic)}
                          aria-label={`${t("topics.rename")}: ${topic.title}`}
                        >
                          <Pencil aria-hidden />
                        </Button>
                      ) : null}
                    </span>
                  </li>
                ))}
            </ul>
          </section>
        ))}
      </div>

      <Sheet
        open={opened !== null}
        onOpenChange={(next) => !next && setParams({ topic: null })}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {opened ? topicLabel(opened.book, opened.title) : ""}
            </SheetTitle>
            <SheetDescription>{t("words.title")}</SheetDescription>
          </SheetHeader>
          {opened && words ? (
            <WordsBody
              key={opened.id}
              topic={opened}
              words={words}
              role={role}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Dialog
        open={renaming !== null}
        onOpenChange={(next) => !next && setRenaming(null)}
      >
        <DialogContent>
          <DialogHeader>
            <DialogTitle>
              {renaming
                ? t("topics.renameTitle", {
                    book: renaming.book,
                    n: renaming.position,
                  })
                : ""}
            </DialogTitle>
          </DialogHeader>
          {renaming ? (
            <RenameDialog
              key={renaming.id}
              topic={renaming}
              onClose={() => setRenaming(null)}
            />
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
}
