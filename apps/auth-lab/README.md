# Auth lab

Learn how sign-in, sessions, tokens and permissions work by stepping through real requests, then breaking them. It runs on your machine only, and isn't deployed.

## Run it

From the repo root:

```bash
bun install
bun run dev --filter=auth-lab
```

Open <http://localhost:3107> and take the eleven lessons in order. Each builds on the ones before it. Stop everything with Ctrl+C.

Lesson 10 also asks a real [OpenFGA](https://openfga.dev) server. Install it with `brew install openfga` and start the lab again; the lab runs it for you. Without it, those steps say so and everything else works.

## How a lesson works

1. Read the problem and the few words you need.
2. Run the first flow, one step at a time. Each step sends a real HTTP request to a small server on your machine and shows the request, what the server checked, the answer, any token decoded, and who holds what afterwards.
3. Try the breaks. Each asks for a prediction first, then lets an attack through, then shows what stops it.
4. Open "Read the code" on a step to see the function that just ran. The comments in it are notes for you.
5. At the end of a flow, "Send a request of your own" lets you change the last request and send it again.
6. Finish with the comparison, what production does differently, and the sources.

You can also edit the servers in `lab/` while it runs. They restart by themselves; start the flow again after that.

## The lessons

1. Who you are, and what you may do
2. Sessions and cookies
3. Signed tokens (JWTs)
4. OAuth 2.0
5. OpenID Connect and single sign-on
6. Refresh tokens
7. Revocation and introspection
8. Delegation and token exchange
9. Authorization models: roles, attributes and relationships
10. OpenFGA
11. The whole request, with real libraries and in your own browser

## The example

Fieldnotes is a made-up app for shared notebooks. Maya owns a notebook, Leo is her teammate, and Priya is an outsider.

| Part            | Address                 | What it does                                        |
| --------------- | ----------------------- | --------------------------------------------------- |
| Lesson pages    | <http://localhost:3107> | Shows the lessons                                   |
| Step runner     | <http://127.0.0.1:4100> | Runs each step for the lesson pages                 |
| Fieldnotes      | <http://localhost:4101> | The web app, with passwords and sessions            |
| Accounts        | <http://localhost:4102> | Signs people in, asks for consent and issues tokens |
| Notes API       | <http://localhost:4103> | Holds the notes and checks tokens                   |
| Summary service | <http://localhost:4104> | Reads the notes on someone's behalf                 |
| Attacker's site | <http://127.0.0.1:4105> | Another site, as far as a browser can tell          |
| OpenFGA         | <http://127.0.0.1:4106> | Answers permission questions, if installed          |

Everything is in memory. Starting a flow resets it, and keys are made fresh each time.

## Don't copy this into a product

The servers are written to be read. They leave out HTTPS, rate limits and storage, and `lab/auth/careless-check.ts` is wrong on purpose. Each lesson says what production does instead, which is usually a maintained library or provider. `lab/with-libraries.ts` is the closest to code you'd write at work.
