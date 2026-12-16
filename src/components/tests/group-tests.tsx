"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ClipboardCheck, Play } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useState, useTransition } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";

import { CoinsText } from "@/components/coins/coins-text";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/empty-state";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { SegmentedControl } from "@/components/ui/segmented-control";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetBody,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { StatusPill } from "@/components/ui/status-pill";
import type { Locale } from "@/i18n/routing";
import {
  TEST_KINDS,
  TEST_MIN_MATERIAL,
  TEST_MODES,
  defaultMinutes,
  topicLabel,
} from "@/lib/domain/tests";
import { formatDateTime } from "@/lib/format";
import { loadTestResults, startGroupTest } from "@/lib/tests/actions";
import type {
  GroupTestRow,
  TestResultRow,
  TopicRow,
} from "@/lib/tests/queries";
import {
  startTestSchema,
  type StartTestInput,
  type StartTestValues,
  type TestErrorKey,
} from "@/lib/validation/tests";

/** Practice defaults from Settings → Points, offered for a group test too. */
export type TestDefaults = { questions: number; secondsPerQuestion: number };

const STATE_TONE = {
  finished: "success",
  expired: "warning",
  in_progress: "brand",
  not_started: "neutral",
} as const;

function StartForm({
  groupId,
  topics,
  defaults,
  tomorrow,
  onClose,
}: {
  groupId: string;
  topics: TopicRow[];
  defaults: TestDefaults;
  tomorrow: string;
  onClose: () => void;
}) {
  const t = useTranslations("tests");
  const tCommon = useTranslations("common");
  const [pending, startTransition] = useTransition();
  const [failure, setFailure] = useState<TestErrorKey | null>(null);
  const {
    register,
    control,
    handleSubmit,
    formState: { errors },
  } = useForm<StartTestInput, unknown, StartTestValues>({
    resolver: zodResolver(startTestSchema),
    defaultValues: {
      group_id: groupId,
      topic_id: "",
      kind: "topic",
      mode: "live",
      questions: String(defaults.questions),
      minutes: String(
        defaultMinutes(defaults.questions, defaults.secondsPerQuestion),
      ),
      due: `${tomorrow}T20:00`,
    },
  });
  const [topicId, kind, mode] = useWatch({
    control,
    name: ["topic_id", "kind", "mode"],
  });
  const topic = topics.find((candidate) => candidate.id === topicId);
  const material = topic
    ? kind === "topic"
      ? topic.questions
      : topic.words
    : null;
  const message = (key: string | undefined) =>
    key ? t(`errors.${key as TestErrorKey}`) : null;

  const onSubmit = handleSubmit((values) => {
    setFailure(null);
    startTransition(async () => {
      const result = await startGroupTest({
        ...values,
        questions: String(values.questions),
        minutes: String(values.minutes),
      });
      if (!result.ok) return setFailure(result.error);
      toast(
        t(
          values.mode === "live"
            ? "start.startedLive"
            : "start.startedHomework",
        ),
      );
      onClose();
    });
  });

  return (
    <form
      onSubmit={onSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
    >
      <SheetBody>
        <Field
          label={t("start.topic")}
          htmlFor="test-topic"
          error={message(errors.topic_id?.message)}
        >
          <Controller
            control={control}
            name="topic_id"
            render={({ field }) => (
              <Select value={field.value} onValueChange={field.onChange}>
                <SelectTrigger
                  id="test-topic"
                  aria-invalid={errors.topic_id ? true : undefined}
                >
                  <SelectValue placeholder={t("start.topicPlaceholder")}>
                    {topic ? topicLabel(topic.book, topic.title) : null}
                  </SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {topics.map((option) => (
                    <SelectItem key={option.id} value={option.id}>
                      {topicLabel(option.book, option.title)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        </Field>
        <Field label={t("start.kind")} htmlFor="test-kind">
          <Controller
            control={control}
            name="kind"
            render={({ field }) => (
              <SegmentedControl
                fullWidth
                aria-label={t("start.kind")}
                value={field.value}
                onValueChange={field.onChange}
                options={TEST_KINDS.map((value) => ({
                  value,
                  label: t(`kind.${value}`),
                }))}
              />
            )}
          />
          {material === null ? null : (
            <p
              className={
                material >= TEST_MIN_MATERIAL
                  ? "text-footnote text-text-secondary"
                  : "text-footnote text-danger"
              }
              data-material={material}
            >
              {material >= TEST_MIN_MATERIAL
                ? t(
                    kind === "topic" ? "start.hasQuestions" : "start.hasWords",
                    { count: material },
                  )
                : t(
                    kind === "topic" ? "start.fewQuestions" : "start.fewWords",
                    { count: material, min: TEST_MIN_MATERIAL },
                  )}
            </p>
          )}
        </Field>
        <Field label={t("start.mode")} htmlFor="test-mode">
          <Controller
            control={control}
            name="mode"
            render={({ field }) => (
              <SegmentedControl
                fullWidth
                aria-label={t("start.mode")}
                value={field.value}
                onValueChange={field.onChange}
                options={TEST_MODES.map((value) => ({
                  value,
                  label: t(`mode.${value}`),
                }))}
              />
            )}
          />
          <p className="text-footnote text-text-secondary">
            {t(mode === "live" ? "start.liveHint" : "start.homeworkHint")}
          </p>
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field
            label={t("start.questions")}
            htmlFor="test-questions"
            error={message(errors.questions?.message)}
          >
            <Input
              id="test-questions"
              inputMode="numeric"
              autoComplete="off"
              className="numeric"
              aria-invalid={errors.questions ? true : undefined}
              {...register("questions")}
            />
          </Field>
          <Field
            label={t("start.minutes")}
            htmlFor="test-minutes"
            error={message(errors.minutes?.message)}
          >
            <Input
              id="test-minutes"
              inputMode="numeric"
              autoComplete="off"
              className="numeric"
              aria-invalid={errors.minutes ? true : undefined}
              {...register("minutes")}
            />
          </Field>
        </div>
        {mode === "homework" ? (
          <Field
            label={t("start.due")}
            htmlFor="test-due"
            error={message(errors.due?.message)}
          >
            <Input
              id="test-due"
              type="datetime-local"
              aria-invalid={errors.due ? true : undefined}
              {...register("due")}
            />
          </Field>
        ) : null}
        {failure ? (
          <p role="alert" className="text-footnote text-danger">
            {t(`errors.${failure}`)}
          </p>
        ) : null}
      </SheetBody>
      <SheetFooter>
        <Button variant="secondary" onClick={onClose}>
          {tCommon("cancel")}
        </Button>
        <Button
          type="submit"
          variant="primary"
          disabled={
            pending || (material !== null && material < TEST_MIN_MATERIAL)
          }
        >
          <Play aria-hidden />
          {t(mode === "live" ? "start.submitLive" : "start.submitHomework")}
        </Button>
      </SheetFooter>
    </form>
  );
}

function Results({
  test,
  sample,
}: {
  test: GroupTestRow;
  sample?: TestResultRow[];
}) {
  const t = useTranslations("tests");
  const [rows, setRows] = useState<TestResultRow[] | null>(sample ?? null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    if (sample) return;
    let current = true;
    void loadTestResults(test.id).then((result) => {
      if (!current) return;
      if (result.ok) setRows(result.data);
      else setFailed(true);
    });
    return () => {
      current = false;
    };
  }, [test.id, sample]);

  return (
    <SheetBody>
      <dl className="grid grid-cols-3 gap-3 rounded-card border border-border p-3 text-center">
        {(
          [
            [t("results.finished"), `${test.finished} / ${test.students}`],
            [
              t("results.average"),
              test.average === null
                ? "—"
                : `${test.average} / ${test.questionCount}`,
            ],
            [t("results.time"), t("minutes", { count: test.minutes })],
          ] as const
        ).map(([label, value]) => (
          <div key={label} className="flex flex-col gap-0.5">
            <dt className="text-footnote text-text-secondary">{label}</dt>
            <dd className="numeric text-body font-medium text-text">{value}</dd>
          </div>
        ))}
      </dl>
      {failed ? (
        <p role="alert" className="text-footnote text-danger">
          {t("errors.generic")}
        </p>
      ) : rows === null ? (
        <p className="py-6 text-center text-footnote text-text-secondary">
          {t("results.loading")}
        </p>
      ) : rows.length === 0 ? (
        <p className="py-6 text-center text-body text-text-secondary">
          {t("results.empty")}
        </p>
      ) : (
        <ul className="divide-y divide-border" data-test-results>
          {rows.map((row) => (
            <li
              key={row.studentId}
              className="flex items-center gap-3 py-2.5"
              data-result={row.state}
            >
              <span className="min-w-0 flex-1 break-words text-body text-text">
                {row.fullName}
              </span>
              {row.state === "finished" || row.state === "expired" ? (
                <>
                  <span className="numeric text-body font-medium text-text">
                    {row.correct ?? 0} / {row.total}
                  </span>
                  {row.coins ? (
                    <CoinsText
                      value={row.coins}
                      label={t("results.coins", { count: row.coins })}
                      className="text-footnote text-text-secondary"
                    />
                  ) : null}
                </>
              ) : null}
              <StatusPill tone={STATE_TONE[row.state]}>
                {t(`results.state.${row.state}`)}
              </StatusPill>
            </li>
          ))}
        </ul>
      )}
    </SheetBody>
  );
}

/**
 * A group's topic tests: start one (live or homework) and see how each went.
 * The group's teacher, the managers and the owner use the same block.
 */
export function GroupTests({
  groupId,
  tests,
  topics,
  defaults,
  tomorrow,
  canStart,
  sampleResults,
}: {
  groupId: string;
  tests: GroupTestRow[];
  topics: TopicRow[];
  defaults: TestDefaults;
  /** Tomorrow in Tashkent: the day homework is due unless changed. */
  tomorrow: string;
  /** False for a finished group. */
  canStart: boolean;
  /** Dev preview only: the results to show instead of asking the database. */
  sampleResults?: TestResultRow[];
}) {
  const t = useTranslations("tests");
  const locale = useLocale() as Locale;
  const [starting, setStarting] = useState(false);
  const [shown, setShown] = useState<GroupTestRow | null>(null);

  return (
    <div className="flex flex-col gap-4" data-slot="group-tests">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="min-w-0 flex-1 text-footnote text-text-secondary">
          {t("group.about")}
        </p>
        <Button
          variant="primary"
          disabled={!canStart || topics.length === 0}
          onClick={() => setStarting(true)}
          data-start-test
        >
          <Play aria-hidden />
          {t("start.open")}
        </Button>
      </div>

      {tests.length === 0 ? (
        <EmptyState icon={ClipboardCheck}>{t("group.empty")}</EmptyState>
      ) : (
        <ul className="flex flex-col gap-2">
          {tests.map((test) => (
            <li key={test.id}>
              <button
                type="button"
                onClick={() => setShown(test)}
                data-test={test.id}
                data-status={test.status}
                className="flex w-full flex-wrap items-center gap-x-4 gap-y-2 rounded-card border border-border bg-surface px-4 py-3 text-left outline-none motion-fast hover:border-border-strong focus-visible:ring-3 focus-visible:ring-focus-ring"
              >
                <span className="min-w-0 flex-1 basis-56">
                  <span className="block break-words text-body font-medium text-text">
                    {topicLabel(test.book, test.topic)}
                  </span>
                  <span className="block text-footnote text-text-secondary">
                    {t(`kind.${test.kind}`)} · {t(`mode.${test.mode}`)} ·{" "}
                    {t("group.size", {
                      questions: test.questionCount,
                      minutes: test.minutes,
                    })}
                  </span>
                  <span className="block text-footnote text-text-secondary">
                    {test.status === "open"
                      ? t("group.until", {
                          time: formatDateTime(test.dueAt, locale),
                        })
                      : t("group.started", {
                          time: formatDateTime(test.startsAt, locale),
                        })}
                  </span>
                </span>
                <span className="numeric text-footnote text-text-secondary">
                  {t("group.taken", {
                    finished: test.finished,
                    students: test.students,
                  })}
                  {test.average === null
                    ? ""
                    : ` · ${t("group.average", { average: test.average, total: test.questionCount })}`}
                </span>
                <StatusPill tone={test.status === "open" ? "brand" : "neutral"}>
                  {t(`status.${test.status}`)}
                </StatusPill>
              </button>
            </li>
          ))}
        </ul>
      )}

      <Sheet
        open={starting}
        onOpenChange={(open) => !open && setStarting(false)}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>{t("start.title")}</SheetTitle>
            <SheetDescription>{t("start.about")}</SheetDescription>
          </SheetHeader>
          {starting ? (
            <StartForm
              groupId={groupId}
              topics={topics}
              defaults={defaults}
              tomorrow={tomorrow}
              onClose={() => setStarting(false)}
            />
          ) : null}
        </SheetContent>
      </Sheet>

      <Sheet
        open={shown !== null}
        onOpenChange={(open) => !open && setShown(null)}
      >
        <SheetContent>
          <SheetHeader>
            <SheetTitle>
              {shown ? topicLabel(shown.book, shown.topic) : ""}
            </SheetTitle>
            <SheetDescription>
              {shown
                ? `${t(`kind.${shown.kind}`)} · ${t(`mode.${shown.mode}`)} · ${t(`status.${shown.status}`)}`
                : ""}
            </SheetDescription>
          </SheetHeader>
          {shown ? (
            <Results key={shown.id} test={shown} sample={sampleResults} />
          ) : null}
        </SheetContent>
      </Sheet>
    </div>
  );
}
