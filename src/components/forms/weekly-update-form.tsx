"use client";

import { useState, type FormEvent, type ReactNode } from "react";
import { fosterPetLabel } from "@/lib/placements/get-foster-active-placements";
import {
  CURRENT_QUESTIONNAIRE_VERSION,
  PROBLEMS_MAX,
  submitWeeklyUpdateSchema,
  TRAVEL_DATES_MAX,
  WEEK_SUMMARY_MAX,
  weeklyUpdateQuestionsV1 as questions,
} from "@/lib/weekly-updates/validation";
import type { ApiErrorResponse, FosterPetPlacement } from "@/types";

type WeeklyUpdateFormProps = {
  placements: FosterPetPlacement[];
};

// Error messages keyed by field, e.g. "placementId" or "answers.travelDates".
type FieldErrors = Record<string, string>;

const inputClass =
  "rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm dark:border-zinc-700 dark:bg-zinc-950";

export function WeeklyUpdateForm({ placements }: WeeklyUpdateFormProps) {
  // With only one pet, it is chosen automatically.
  const [placementId, setPlacementId] = useState(
    placements.length === 1 ? placements[0].placementId : "",
  );
  const [travelDates, setTravelDates] = useState("");
  const [weekSummary, setWeekSummary] = useState("");
  const [problems, setProblems] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const [status, setStatus] = useState<{
    kind: "success" | "error";
    message: string;
  } | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus(null);

    // Check the answers in the browser with the same rules the server uses.
    const result = submitWeeklyUpdateSchema.safeParse({
      placementId,
      questionnaireVersion: CURRENT_QUESTIONNAIRE_VERSION,
      answers: { travelDates, weekSummary, problems },
    });

    if (!result.success) {
      const errors: FieldErrors = {};
      for (const issue of result.error.issues) {
        const key = issue.path.join(".");
        errors[key] ??= issue.message;
      }
      setFieldErrors(errors);
      return;
    }

    setFieldErrors({});
    setIsSubmitting(true);

    try {
      const response = await fetch("/api/weekly-updates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(result.data),
      });

      // 201 Created means the update was saved (UPD-01-T03).
      if (response.status === 201) {
        const pet = placements.find((p) => p.placementId === placementId);
        setStatus({
          kind: "success",
          message: `Thank you! Your update${pet ? ` for ${fosterPetLabel(pet)}` : ""} was submitted.`,
        });
        setTravelDates("");
        setWeekSummary("");
        setProblems("");
        return;
      }

      // Error responses use { error: { message, details } } (src/lib/api/http.ts).
      const body = (await response.json().catch(() => null)) as
        | Partial<ApiErrorResponse>
        | null;

      if (body?.error?.details) {
        const errors: FieldErrors = {};
        for (const [key, messages] of Object.entries(body.error.details)) {
          errors[key] = messages[0];
        }
        setFieldErrors(errors);
      }

      setStatus({
        kind: "error",
        message:
          body?.error?.message ??
          "Your update could not be saved yet. Please try again later.",
      });
    } catch {
      setStatus({
        kind: "error",
        message: "Could not reach Pawster. Check your connection and try again.",
      });
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} noValidate className="flex flex-col gap-6">
      <p className="text-sm text-zinc-600 dark:text-zinc-400">
        <span className="text-red-600">*</span> Indicates required question
      </p>

      {/* Which pet is this update for? One update per pet. */}
      {placements.length === 1 ? (
        <p className="text-sm text-zinc-800 dark:text-zinc-200">
          This update is for{" "}
          <span className="font-medium">{fosterPetLabel(placements[0])}</span>.
        </p>
      ) : (
        <fieldset
          className="flex flex-col gap-3"
          aria-describedby={
            fieldErrors.placementId ? "placementId-error" : undefined
          }
        >
          <legend className="text-sm font-medium text-zinc-900 dark:text-zinc-100">
            Which foster pet is this update for?{" "}
            <span className="text-red-600">*</span>
          </legend>
          <p className="text-sm text-zinc-600 dark:text-zinc-400">
            Submit a separate update for each pet.
          </p>
          <div className="flex flex-wrap gap-3">
            {placements.map((placement) => (
              <label
                key={placement.placementId}
                className="flex cursor-pointer items-center gap-2 rounded-md border border-zinc-200 px-4 py-2 text-sm dark:border-zinc-700"
              >
                <input
                  type="radio"
                  name="placementId"
                  value={placement.placementId}
                  checked={placementId === placement.placementId}
                  onChange={() => setPlacementId(placement.placementId)}
                />
                {fosterPetLabel(placement)}
              </label>
            ))}
          </div>
          <FieldError id="placementId-error" message={fieldErrors.placementId} />
        </fieldset>
      )}

      <Question
        id="travelDates"
        label={questions.travelDates.label}
        helpText={questions.travelDates.helpText}
        required={questions.travelDates.required}
        error={fieldErrors["answers.travelDates"]}
      >
        <input
          id="travelDates"
          type="text"
          value={travelDates}
          maxLength={TRAVEL_DATES_MAX}
          onChange={(event) => setTravelDates(event.target.value)}
          aria-invalid={Boolean(fieldErrors["answers.travelDates"])}
          aria-describedby="travelDates-help travelDates-error"
          className={inputClass}
        />
      </Question>

      <Question
        id="weekSummary"
        label={questions.weekSummary.label}
        helpText={questions.weekSummary.helpText}
        required={questions.weekSummary.required}
        error={fieldErrors["answers.weekSummary"]}
      >
        <textarea
          id="weekSummary"
          value={weekSummary}
          maxLength={WEEK_SUMMARY_MAX}
          onChange={(event) => setWeekSummary(event.target.value)}
          aria-invalid={Boolean(fieldErrors["answers.weekSummary"])}
          aria-describedby="weekSummary-help weekSummary-error"
          className={`min-h-28 ${inputClass}`}
        />
      </Question>

      <Question
        id="problems"
        label={questions.problems.label}
        helpText={questions.problems.helpText}
        required={questions.problems.required}
        error={fieldErrors["answers.problems"]}
      >
        <textarea
          id="problems"
          value={problems}
          maxLength={PROBLEMS_MAX}
          onChange={(event) => setProblems(event.target.value)}
          aria-invalid={Boolean(fieldErrors["answers.problems"])}
          aria-describedby="problems-error"
          className={`min-h-24 ${inputClass}`}
        />
      </Question>

      {/* Photo and video upload is UPD-01-T04 (needs CORE-04 storage). */}
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium text-zinc-900 dark:text-zinc-100">
          {questions.photos.label}
        </span>
        <span className="text-zinc-600 dark:text-zinc-400">
          {questions.photos.helpText}
        </span>
        <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-amber-950 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-100">
          Photo and video upload is coming soon.
        </p>
      </div>

      <button
        type="submit"
        disabled={isSubmitting}
        className="self-start rounded-md bg-zinc-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60 dark:bg-zinc-100 dark:text-zinc-900"
      >
        {isSubmitting ? "Submitting…" : "Submit update"}
      </button>

      {status?.kind === "success" && (
        <p
          role="status"
          className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-100"
        >
          {status.message}
        </p>
      )}

      {status?.kind === "error" && (
        <p
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200"
        >
          {status.message}
        </p>
      )}
    </form>
  );
}

type QuestionProps = {
  id: string;
  label: string;
  helpText: string | null;
  required: boolean;
  error?: string;
  children: ReactNode;
};

// One question: label, help text, the input, and any error message.
function Question({
  id,
  label,
  helpText,
  required,
  error,
  children,
}: QuestionProps) {
  return (
    <div className="flex flex-col gap-1 text-sm">
      <label htmlFor={id} className="font-medium text-zinc-900 dark:text-zinc-100">
        {label} {required && <span className="text-red-600">*</span>}
      </label>
      {helpText && (
        <p id={`${id}-help`} className="text-zinc-600 dark:text-zinc-400">
          {helpText}
        </p>
      )}
      {children}
      <FieldError id={`${id}-error`} message={error} />
    </div>
  );
}

function FieldError({ id, message }: { id: string; message?: string }) {
  if (!message) {
    return null;
  }

  return (
    <p id={id} className="text-sm text-red-700 dark:text-red-400">
      {message}
    </p>
  );
}
