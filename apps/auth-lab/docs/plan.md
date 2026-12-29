# Auth lab: plan

## Status

| Phase              | Next          | Waiting on Hector        | Updated    |
| ------------------ | ------------- | ------------------------ | ---------- |
| 4. Review and trim | Nothing: done | Merging the pull request | 2026-12-29 |

## How to resume

Read Status, then `grep -n '^- \[[ ~]\]' apps/auth-lab/docs/plan.md` for the first open task. Read the root `AGENTS.md`, then the app's.

## Goal

A local app for learning auth by stepping through real flows. Each step sends a real HTTP request, then shows the request, the response, the tokens decoded, what each server stored, and who holds what. Every lesson has ways to break the flow and see which check catches it. It is not a product and is not deployed.

## The running example

Fieldnotes, a fictional shared notebook app. The same people and servers appear in every lesson.

| Part             | Role in the specs                                       |
| ---------------- | ------------------------------------------------------- |
| Accounts         | Authorization server and OpenID provider                |
| Fieldnotes web   | Client, with a server side that holds the tokens        |
| Notes API        | Resource server: notes in notebooks, notebooks in teams |
| Summary service  | A second service that has to read notes for a user      |
| Maya, Leo, Priya | A notebook's owner, a teammate, and an outsider         |

## Lessons

Each lesson has the same shape: the problem, the flow one step at a time, a prediction before each break, the breaks, when to choose this over the alternative, what production does differently, and links to the spec sections.

1. **Who you are, and what you may do.** Password sign-in against a stored salted hash; one request refused with 401 and one with 403. Breaks: read the leaked user table; hash without a salt.
2. **Sessions and cookies.** Session created, cookie set, session looked up, signed out. Breaks: copy the cookie; forge a request from another site; keep the session ID across sign-in; delete the session on the server.
3. **Signed tokens (JWTs).** A token signed with a shared secret and then a key pair, checked claim by claim, and keys rotated. Breaks: edit a claim; choose the algorithm in the header (`none`, then HS256 with the public key); use the wrong audience; let it expire.
4. **OAuth 2.0: access without the password.** Authorization code flow with PKCE and `state`; scopes next to the user's own permissions; someone who refuses. Breaks: replay the code; use a stolen code without the verifier; change the redirect address; drop `state`.
5. **OpenID Connect: signing in.** Discovery, the ID token and its checks, `nonce`, UserInfo; then single sign-on, and signing out of the app and of Accounts. Breaks: send the ID token to the API; replay an ID token; sign in with an access token alone.
6. **Staying signed in.** Refresh tokens, rotation, and tokens kept server-side rather than in the browser. Breaks: use a stolen refresh token, without rotation and then with it; run a script in the page.
7. **Taking access back.** Revocation and introspection, with a JWT and an opaque token side by side. Breaks: revoke both and call the API with each; cache the introspection answer.
8. **Acting for someone else.** A service's own token (client credentials), then passing the user's token along, then token exchange, comparing delegation (`act`) with impersonation. Breaks: reuse a passed-along token elsewhere; ask for more scope; exchange as a service that isn't allowed to.
9. **Authorization models.** The same six questions answered with roles, attributes and relationships. Breaks: add a requirement that makes roles multiply; add one that relationships express badly.
10. **OpenFGA.** The model, tuples and check path in a small readable checker, then the same checks on a real OpenFGA server. The main flow ends by removing a tuple. Breaks: ask with a stale cache; forget to write a tuple after the app's own data changed.
11. **The whole request.** Sign-in, to a delegated call, to a relationship check; then the same flow in a real browser and through real libraries. Break: remove access at each layer, down to closing the account, and see how long the old access lasts and what lets the person back in.

## Decisions

Approved by Hector on 2026-12-28.

- **D1: name and stack.** `apps/auth-lab`: React and Vite with `@repo/ui`, as in `study-notes`, on port 3107. The servers are plain `Bun.serve` handlers in TypeScript. No database: state is in memory, shown on screen, and reset with a button. Next.js would add its own layer over the cookies, redirects and headers the lessons are about.
- **D2: hand-written servers, checked by real libraries.** The authorization server, client and API are written by hand and kept small enough to read. Cryptography is never hand-written: Web Crypto signs and verifies, and Bun hashes passwords. Then `jose` verifies the same tokens, and `openid-client`, a certified client library, signs in against the hand-written server, so the example is held to what a real client expects. Alternatives: only hand-written code (nothing outside the app checks it), or only a provider such as `oidc-provider` or Keycloak (professional practice, but the mechanics stay inside it, and `oidc-provider` leaves token exchange as a handler to write).
- **D3: OpenFGA both ways.** A small checker shows how a check walks the relationships. A real server then answers the same questions from the same model and tuples, and the lesson compares the two. The server is the Homebrew package, a native binary that keeps its data in memory by default. Docker is the documented alternative. Every other lesson works without OpenFGA installed.
- **D4: the step runner stands in for the browser.** A real browser hides `HttpOnly` cookies from page code and follows redirects by itself, so a page can't show either. The runner sends each request over HTTP, stops at each redirect, and shows its own cookie jar. Lesson 2's cross-site request and lesson 11 use the real browser, because `SameSite` and `HttpOnly` are rules the browser enforces.
- **D5: one process, separate origins.** `bun run dev --filter=auth-lab` starts the lesson pages, the servers, and OpenFGA if it's installed. Cookies aren't isolated by port ([RFC 6265 §8.5](https://www.rfc-editor.org/rfc/rfc6265#section-8.5)), so each server's cookie has its own name, and the attacking site uses `127.0.0.1`, which is a different site from `localhost`.
- **D6: comments are notes.** This app's code explains itself in comments, an exception to the root rule, recorded in the app's `AGENTS.md`.
- **D7: two user tables, and single sign-on** (Hector, 2026-12-29). Accounts has its own people, and Fieldnotes makes a user of its own at the first sign-in, keyed by issuer and subject. Accounts remembers a browser only in lesson 5's single sign-on flow and in lesson 11. It's a setting, off elsewhere, so that every other sign-in shows the whole trip.

Left out on purpose, with a paragraph and a link where a lesson touches them: SAML, passkeys, mutual TLS, DPoP, device code, and policy engines such as OPA.

## Sources checked for this plan

- [RFC 9700](https://www.rfc-editor.org/rfc/rfc9700), OAuth security best practice: public clients must use PKCE, redirect addresses match exactly, and public clients' refresh tokens are rotated or sender-constrained.
- [RFC 8693](https://www.rfc-editor.org/rfc/rfc8693), token exchange: delegation and impersonation (§1.1), `may_act` (§4.4).
- [RFC 7009](https://www.rfc-editor.org/rfc/rfc7009), revocation, and [RFC 7662](https://www.rfc-editor.org/rfc/rfc7662), introspection, including what caching an answer costs.
- [RFC 9068](https://www.rfc-editor.org/rfc/rfc9068), JWT access tokens: the `at+jwt` type keeps ID tokens from passing as access tokens.
- [OAuth 2.1](https://datatracker.ietf.org/doc/draft-ietf-oauth-v2-1/) is still a draft (version 18, 2026-12-11), so lessons cite the published RFCs.
- [OpenFGA's README](https://github.com/openfga/openfga) for running it. Its [consistency modes](https://openfga.dev/docs/interacting/consistency): the check cache is off by default and lasts ten seconds when on.

## Tasks

- [x] **P1.1** App shell, step runner and "who holds what" view, with lesson 1 — C · D1, D4
- [x] **P1.2** Lessons 2 and 3 — C · D5
- [x] **P1.3** Try lessons 1 to 3 and say what to change before the rest are built — H
- [x] **P2.1** Lessons 4 and 5 — C · D2
- [x] **P2.2** Lessons 6 and 7 — C
- [x] **P2.3** Lesson 8 — C
- [x] **P3.1** Lessons 9 and 10 — C · D3
- [x] **P3.2** Lesson 11 — C · D2
- [x] **P3.3** README, every lesson walked in the browser, checks, pull request — C
- [x] **P4.1** Review before merging: correct what was wrong, merge flows that repeat each other — C
- [x] **P4.2** Single sign-on, signing out of Accounts, and refusing consent — C · D7

Each lesson's flow and each of its breaks gets a test that calls the server handlers directly. Tests against a real OpenFGA server run from their own script, since CI doesn't have one.

## Needs from Hector

- **H1** (done 2026-12-28): OK on the lessons and D1 to D6.
- **H2** (done 2026-12-28): OK to install OpenFGA with Homebrew. Version 1.23.1 is installed.
- **P1.3** (done 2026-12-29): lessons 1 to 3 tried, no changes asked for.

## Session log

- 2026-12-28: plan written; nothing built.
- 2026-12-28: plan approved, OpenFGA installed, lessons 1 to 3 built with tests and walked in the browser, including the forged request in a real one. Two changes from the outline: ending a session on the server is the last step of the copied-cookie break, and lesson 1 also breaks by leaving out the permission check. Lesson 3 adds forging with the shared secret. **Next:** P1.3.
- 2026-12-29: Hector tried lessons 1 to 3 and said to build the rest. Lessons 4 to 11 built with tests, and every flow of all eleven walked in the browser, with lesson 10 and 11 against a real OpenFGA server. `openid-client` signs in, refreshes, revokes, exchanges and introspects against the hand-written Accounts server. It turned up one mistake there: OAuth URL-encodes the client ID and secret before Basic, which Accounts didn't decode. Added to the outline: never rotating refresh tokens, a script in the page (lesson 6), signing out in the app only (lesson 7), and nested teams (lesson 9). **Next:** nothing planned.
- 2026-12-29: Hector asked for a review before merging, and chose to fix, trim and add single sign-on. Corrected: replacing a signing key doesn't sign everyone out, revoking a grant doesn't keep a person out, an app may send its ID token to its own server, a code redeemed twice at once worked twice, Accounts made tokens for servers it didn't know, a plain link could delete a note or sign someone out, and `jose` refuses `none` without being told. Four pairs of flows merged, one single sign-on flow added: 44 flows. Added in words only: CORS (lesson 2), and keeping customers apart (lesson 9). **Next:** nothing planned.
