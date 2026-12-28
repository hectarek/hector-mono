import type { Lesson } from "../lesson";
import { whoYouAre } from "./01-who-you-are";
import { sessions } from "./02-sessions";
import { signedTokens } from "./03-signed-tokens";

export const lessons: Lesson[] = [whoYouAre, sessions, signedTokens];
