import type { SurveyQuestion } from "./survey-schema";
import { validateSurveyFile } from "./survey-schema";

type AnswerValue = number | string | number[] | null;

const files = import.meta.glob<{ default: unknown }>("/survey/*.yml", { eager: true });

const QUESTIONS = new Map<string, SurveyQuestion>();
for (const [path, mod] of Object.entries(files)) {
  const section = validateSurveyFile(mod.default, path);
  section.questions.forEach((question, i) => QUESTIONS.set(`${section.label}-q-${i}`, question));
}

function isChoice(v: unknown, question: SurveyQuestion) {
  return Number.isInteger(v) && (v as number) >= 0 && (v as number) < question.choices.length;
}

// Server-side mirror of what the survey UI can produce; the client is not trusted
export function findInvalidAnswer(answers: Record<string, AnswerValue>): string | null {
  for (const [key, value] of Object.entries(answers)) {
    if (key.endsWith("-others")) {
      if (!QUESTIONS.has(key.slice(0, -"-others".length)) || typeof value !== "string")
        return `Invalid answer: ${key}`;
      continue;
    }

    const question = QUESTIONS.get(key);
    if (!question)
      return `Unknown question: ${key}`;
    if (value === null || (Array.isArray(value) && value.length === 0))
      continue; // skipped

    const valid = question.multiple
      ? Array.isArray(value)
      && value.every(v => isChoice(v, question))
      && new Set(value).size === value.length
      && value.length <= (question.maxChoices ?? question.choices.length)
      : isChoice(value, question);
    if (!valid)
      return `Invalid answer: ${key}`;
  }
  return null;
}
