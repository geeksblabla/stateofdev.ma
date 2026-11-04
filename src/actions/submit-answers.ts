/* eslint-disable no-console */
import { ActionError, defineAction } from "astro:actions";
import { z } from "astro:schema";
import { getAuth } from "firebase-admin/auth";
import { saveAnswers } from "@/lib/firebase/database";
import { getActiveApp } from "@/lib/firebase/server";
import { findInvalidAnswer } from "@/lib/validators/answers";

export const submitAnswers = defineAction({
  accept: "json",
  input: z.object({
    answers: z
      .record(
        z.string(),
        z.union([z.number(), z.string().max(200), z.array(z.number()), z.null()])
      )
      .superRefine((answers, ctx) => {
        const error = findInvalidAnswer(answers);
        if (error)
          ctx.addIssue({ code: z.ZodIssueCode.custom, message: error });
      })
  }),
  handler: async ({ answers }, { cookies }) => {
    const auth = getAuth(getActiveApp());
    /* Verify Session */
    const sessionCookie = cookies.get("__session")?.value;
    if (!sessionCookie) {
      throw new ActionError({
        code: "UNAUTHORIZED",
        message: "No session is active, please initialize a session first"
      });
    }
    /* Get User */
    try {
      const decodedCookie = await auth.verifySessionCookie(sessionCookie);
      const user = await auth.getUser(decodedCookie.uid);
      if (!user) {
        throw new ActionError({
          code: "UNAUTHORIZED",
          message:
            "Can't find user from session, please initialize a session first"
        });
      }
      /* Save answers to database */
      await saveAnswers(user.uid, answers);
      console.log("answers saved");
    }
    catch (error) {
      console.error("Error token or saving answers:", error);
      throw new ActionError({
        code: "INTERNAL_SERVER_ERROR",
        message: "Error token or saving answers"
      });
    }
  }
});
