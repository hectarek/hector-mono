import type { Lesson } from "../lesson";
import { whoYouAre } from "./01-who-you-are";
import { sessions } from "./02-sessions";
import { signedTokens } from "./03-signed-tokens";
import { oauth } from "./04-oauth";
import { openIdConnect } from "./05-openid-connect";
import { refreshTokens } from "./06-refresh-tokens";
import { revocation } from "./07-revocation";
import { delegation } from "./08-delegation";

export const lessons: Lesson[] = [
  whoYouAre,
  sessions,
  signedTokens,
  oauth,
  openIdConnect,
  refreshTokens,
  revocation,
  delegation,
];
