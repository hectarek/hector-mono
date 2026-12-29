import {
  modelText,
  notebookModel,
  relationFor,
  tuplesFor,
} from "../auth/notebook-model";
import {
  askOpenFga,
  changeFacts,
  changeTuples,
  createStore,
  listFromOpenFga,
  openFgaIsRunning,
} from "../auth/openfga";
import type { Action } from "../auth/permissions";
import {
  findPath,
  type Question,
  type Tuple,
  writeTuple,
} from "../auth/relationships";
import type { Lesson } from "../lesson";
import {
  check,
  giveAccountsAKey,
  recordWork,
  type UserId,
  type World,
} from "../world";
import { browserHoldings, noteHoldings } from "./holdings";
import { callApi, logInToApp } from "./oauth-steps";

const leoIsOnTheTeam: Tuple = {
  user: "user:leo",
  relation: "member",
  object: "team:tide-pools-team",
};

function mayQuestion(userId: UserId, action: Action): Question {
  return {
    user: `user:${userId}`,
    relation: relationFor[action],
    object: "notebook:tide-pools",
  };
}

// Asks the small checker, and shows the chain it found.
function askChecker(world: World, question: Question): boolean {
  const path = findPath(notebookModel, world.tuples, question);
  const { user, relation, object } = question;
  check(world, "Notes API", path !== null, `${user} ${relation} ${object}?`);
  if (path) {
    recordWork(world, "Notes API", "Because", path.map(writeTuple).join("\n"));
  }
  return path !== null;
}

// The Notes API with its permissions taken from relationships, and Leo with a
// token that may read and write.
async function putLeoInFrontOfTheApi(world: World): Promise<void> {
  await giveAccountsAKey(world);
  world.settings.permissionsFrom = "relationships";
  world.tuples = tuplesFor(world.notebooks);
  const { leo } = world.browsers;
  await logInToApp(world, leo, leo, {
    clientId: "fieldnotes-app",
    userId: "leo",
    scope: "notes:read notes:write",
  });
}

// Everything that needs the real server goes through here, so the lesson still
// runs without it and says what's missing.
async function ifOpenFgaRuns(
  world: World,
  run: () => Promise<void>,
): Promise<void> {
  if (world.openfga || (await openFgaIsRunning(world))) return run();
  recordWork(
    world,
    "OpenFGA",
    "Not running, so this step did nothing. Install it, then start the lab again",
    "brew install openfga",
  );
}

export const openFga: Lesson = {
  id: "openfga",
  title: "OpenFGA",
  summary: "Relationships as a service: the model, the tuples and the check",
  problem: [
    "Lesson 9 ended with links between people and things. If three services need to know whether Leo may read a notebook, they shouldn't each keep their own copy of the team.",
    "OpenFGA is a server that stores the links and answers the question. It's open source, and follows the design Google published as Zanzibar. You give it a model (which chains count) and tuples (the links), and ask it: may this user do this to that?",
    "First you'll watch a check happen in a checker small enough to read. Then the same model and tuples go to the real server. After that, the three ways it goes wrong in practice.",
  ],
  terms: [
    {
      term: "Tuple",
      meaning:
        "One stored fact: a user, a relation and an object. `user:leo` is `member` of `team:tide-pools-team`.",
    },
    {
      term: "Model",
      meaning:
        "The types, their relations, and how one relation follows from others. It changes rarely, and gets reviewed like code.",
    },
    {
      term: "Check",
      meaning:
        "The question: does this user have this relation to this object?",
    },
    {
      term: "`member from team`",
      meaning:
        "Follow the notebook's `team` link, then ask who is a `member` there. Most of the power is in this one.",
    },
    {
      term: "Consistency",
      meaning:
        "Whether an answer may come from a cache, and so be a little out of date.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Follow a check",
      intro:
        "The model and the tuples, then four questions. Each yes comes with the chain that proves it.",
      prepare: putLeoInFrontOfTheApi,
      steps: [
        {
          title: "The model",
          before: "The notebook rules, in OpenFGA's own language.",
          after:
            "Three relations are stored: `owner`, `team` and `viewer`. The three that start with `can_` are worked out. The app asks only about those, so you can change who may add notes without touching the app.",
          code: { file: "auth/notebook-model.ts", name: "tuplesFor" },
          run: async (world) => {
            recordWork(world, "Fieldnotes", "The model", modelText);
          },
        },
        {
          title: "The tuples",
          before: "The facts about Maya's notebook.",
          after: "Nothing here says what Leo may do. It says where he belongs.",
          code: { file: "auth/notebook-model.ts", name: "tuplesFor" },
          run: async (world) => {
            recordWork(
              world,
              "Fieldnotes",
              "The tuples",
              world.tuples.map(writeTuple).join("\n"),
            );
          },
        },
        {
          title: "May Maya delete?",
          before:
            "The model says `define can_delete: owner`. So the check turns into: is she an owner?",
          after: "One link, and done.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            askChecker(world, mayQuestion("maya", "delete"));
          },
        },
        {
          title: "May Leo add?",
          before:
            "`define can_add: owner or member from team`. He isn't an owner, so that half fails. The other half goes to the notebook's team and asks about Leo there.",
          after:
            "Two links. Read them backwards and you have the sentence to show a confused user: you can add notes because you're in the team this notebook belongs to.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            askChecker(world, mayQuestion("leo", "add"));
          },
        },
        {
          title: "May Leo delete?",
          before: "`can_delete` has one way in.",
          after:
            "No chain, so no. There's never a stored “no”: access is whatever the links reach, and nothing else.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            askChecker(world, mayQuestion("leo", "delete"));
          },
        },
        {
          title: "Now from inside the Notes API",
          before:
            "Leo reads and then tries to delete, with a real token. The API asks the checker where it used to call `mayDo`.",
          after:
            "Same answers as in lesson 4, and the rest of the API didn't change. The token says who and which app. The relationships say what.",
          code: { file: "servers/notebooks.ts", name: "isAllowed" },
          run: async (world) => {
            const { leo } = world.browsers;
            await callApi(world, leo);
            await callApi(world, leo, undefined, {
              path: "/1/delete",
              method: "POST",
            });
          },
        },
      ],
      takeaway:
        "The model says which chains count, the tuples are the links, and a check looks for a chain.",
    },
    {
      id: "real-server",
      title: "The same, on a real server",
      intro:
        "OpenFGA itself, running next to the lab. You see each HTTP request, which is what its SDK sends for you. This flow needs OpenFGA installed; the steps say so if it isn't.",
      prepare: async (world) => {
        world.tuples = tuplesFor(world.notebooks);
      },
      steps: [
        {
          title: "Create a store and send the model",
          before: "The model goes over as JSON. The text form is for people.",
          after:
            "Two IDs came back. A model never changes once it's written: an edit makes a new one with a new ID, and the app decides when to start using it.",
          code: { file: "auth/openfga.ts", name: "createStore" },
          run: (world) => ifOpenFgaRuns(world, () => createStore(world)),
        },
        {
          title: "Write the tuples",
          before: "The same list as before, in one request.",
          after:
            "All of them were written or none: a write is one transaction. The server also refuses tuples that the model doesn't allow, such as a team that owns a notebook.",
          code: { file: "auth/openfga.ts", name: "changeTuples" },
          run: (world) =>
            ifOpenFgaRuns(world, () =>
              changeTuples(world, { write: world.tuples }),
            ),
        },
        {
          title: "Ask both",
          before: "Four questions, to the server and to the small checker.",
          after:
            "They agree on all four. The server's answer is `allowed` and nothing more; its Expand request shows the tree behind it.",
          code: { file: "auth/openfga.ts", name: "askOpenFga" },
          run: (world) =>
            ifOpenFgaRuns(world, async () => {
              for (const [userId, action] of [
                ["maya", "delete"],
                ["leo", "add"],
                ["leo", "delete"],
                ["priya", "read"],
              ] as const) {
                const question = mayQuestion(userId, action);
                const fromServer = await askOpenFga(
                  world,
                  "Notes API",
                  question,
                );
                const fromChecker =
                  findPath(notebookModel, world.tuples, question) !== null;
                recordWork(
                  world,
                  "Notes API",
                  fromServer === fromChecker
                    ? "The small checker says the same"
                    : "The small checker disagrees",
                );
              }
            }),
        },
        {
          title: "Which notebooks can Leo read?",
          before: "The question behind every list page.",
          after:
            "The server worked backwards from Leo. It has limits, on results and on time, so with thousands of notebooks you'd search in your own database first and check the page of results you're about to show.",
          code: { file: "auth/openfga.ts", name: "listFromOpenFga" },
          run: (world) =>
            ifOpenFgaRuns(world, async () => {
              await listFromOpenFga(world, "Notes API", {
                user: "user:leo",
                relation: "can_read",
                type: "notebook",
              });
            }),
        },
      ],
      takeaway:
        "The real server adds storage, history, caching and speed. The idea is the one function you read in the first flow.",
    },
    {
      id: "removed-tuple",
      title: "Take Leo off the team",
      intro:
        "Leo has a good token with minutes left. Someone removes one tuple.",
      question: {
        ask: "Leo's token still says `notes:read`, and it's a JWT. When does he lose access to the notebook?",
        options: [
          "On his next request",
          "When his token expires",
          "When he signs in again",
        ],
        answer: 0,
      },
      prepare: putLeoInFrontOfTheApi,
      steps: [
        {
          title: "Leo reads",
          before: "While he's on the team.",
          after: "Fine.",
          code: { file: "servers/notebooks.ts", name: "isAllowed" },
          run: async (world) => {
            await callApi(world, world.browsers.leo);
          },
        },
        {
          title: "Remove the tuple, and read again",
          before: "Same token, a second later.",
          after:
            "403 at once. The token is as good as it was, and it never said Leo was on the team. If it had carried `teams: [tide-pools-team]`, he'd have kept access until it expired.",
          code: { file: "auth/openfga.ts", name: "changeFacts" },
          run: async (world) => {
            await changeFacts(world, { remove: [leoIsOnTheTeam] });
            recordWork(
              world,
              "Fieldnotes",
              "Removed a tuple",
              writeTuple(leoIsOnTheTeam),
            );
            await callApi(world, world.browsers.leo);
          },
        },
      ],
      takeaway:
        "Put who someone is in the token, and look up what they may do. What you copy into a token stays true there until it expires.",
    },
    {
      id: "stale-answer",
      title: "Get an old answer",
      intro:
        "Checks happen on every request, so servers cache them. The lab starts OpenFGA with its check cache on and set to ten minutes, so you have time to look. The cache is off by default, and ten seconds when you turn it on.",
      question: {
        ask: "The API asks about Leo, his tuple is removed, and the API asks again in the default mode. What does OpenFGA say?",
        options: [
          "No: the tuple is gone",
          "Yes: it answers from the cache",
          "It returns an error",
        ],
        answer: 1,
      },
      prepare: async (world) => {
        world.tuples = tuplesFor(world.notebooks);
        if (!(await openFgaIsRunning(world))) return;
        await createStore(world);
        await changeTuples(world, { write: world.tuples });
      },
      steps: [
        {
          title: "Ask, in the default mode",
          before:
            "`MINIMIZE_LATENCY` lets the server use its cache. The first time there's nothing in it.",
          after: "Yes, read from the tuples and now remembered.",
          code: { file: "auth/openfga.ts", name: "askOpenFga" },
          run: (world) =>
            ifOpenFgaRuns(world, async () => {
              await askOpenFga(
                world,
                "Notes API",
                mayQuestion("leo", "read"),
                "MINIMIZE_LATENCY",
              );
            }),
        },
        {
          title: "Remove his tuple and ask again",
          before: "The write succeeds before the question is sent.",
          after:
            "Still yes. The write is safely stored, and this answer never looked at it. It's the cached introspection answer from lesson 7, in another place.",
          code: { file: "auth/openfga.ts", name: "askOpenFga" },
          run: (world) =>
            ifOpenFgaRuns(world, async () => {
              await changeFacts(world, { remove: [leoIsOnTheTeam] });
              await askOpenFga(
                world,
                "Notes API",
                mayQuestion("leo", "read"),
                "MINIMIZE_LATENCY",
              );
            }),
        },
        {
          title: "Ask for the current answer",
          before:
            "`HIGHER_CONSISTENCY` skips the cache and reads the database.",
          after:
            "No. You choose for each question: the current answer for deleting, sharing, or anything just after a change, and the quick one for the rest.",
          code: { file: "auth/openfga.ts", name: "askOpenFga" },
          run: (world) =>
            ifOpenFgaRuns(world, async () => {
              await askOpenFga(
                world,
                "Notes API",
                mayQuestion("leo", "read"),
                "HIGHER_CONSISTENCY",
              );
            }),
        },
      ],
      takeaway:
        "Zanzibar's paper calls the dangerous case the “new enemy” problem: you remove someone, then add something private, and an old answer lets them see it.",
    },
    {
      id: "forgotten-write",
      title: "Forget to tell it",
      intro:
        "Fieldnotes has a table of teammates in its own database, and OpenFGA has tuples. Someone writes the “remove teammate” button and changes only the table.",
      question: {
        ask: "Maya removes Leo, and her screen shows him gone. Can he still read?",
        options: [
          "No: Fieldnotes knows he's gone",
          "Yes: the Notes API asks the relationships, and they haven't changed",
          "Only until his token expires",
        ],
        answer: 1,
      },
      prepare: putLeoInFrontOfTheApi,
      steps: [
        {
          title: "Remove him in Fieldnotes only",
          before: "One update, in one of the two places.",
          after:
            "Fieldnotes' list is empty, and the tuple in the panel is still there. No error anywhere.",
          code: { file: "auth/notebook-model.ts", name: "tuplesFor" },
          run: async (world) => {
            for (const notebook of world.notebooks) notebook.teammates = [];
            recordWork(
              world,
              "Fieldnotes",
              "Removed Leo from its own list of teammates",
            );
          },
        },
        {
          title: "Leo reads",
          before: "The API asks the relationships.",
          after:
            "He's in, today and next year. This one doesn't expire, unlike a token or a cache.",
          code: { file: "servers/notebooks.ts", name: "isAllowed" },
          run: async (world) => {
            await callApi(world, world.browsers.leo);
          },
        },
        {
          title: "Compare the two, and repair",
          before:
            "Work out which tuples there should be from Fieldnotes' own data, and remove the rest.",
          after:
            "Found and fixed, and Leo is out. A job like this should run regularly even when the code is right, because writes to two systems can always fail halfway.",
          code: { file: "auth/notebook-model.ts", name: "tuplesFor" },
          run: async (world) => {
            const wanted = new Set(tuplesFor(world.notebooks).map(writeTuple));
            const leftOver = world.tuples.filter(
              (tuple) => !wanted.has(writeTuple(tuple)),
            );
            await changeFacts(world, { remove: leftOver });
            recordWork(
              world,
              "Fieldnotes",
              "Removed tuples that nothing in the app explains",
              leftOver.map(writeTuple).join("\n"),
            );
            await callApi(world, world.browsers.leo);
          },
        },
      ],
      takeaway:
        "This is the real cost of a separate authorization service: two stores that have to agree. Either keep a fact only in OpenFGA, or write it to an outbox in the same transaction as your own data and send it from there.",
    },
  ],
  compare: [
    {
      title: "What goes where",
      columns: ["Fact", "Put it in", "Because"],
      rows: [
        ["Who someone is", "The token", "It doesn't change during a session"],
        [
          "What the app may do",
          "The token, as scopes",
          "It was agreed at sign-in",
        ],
        [
          "Teams, owners, sharing",
          "Tuples",
          "It changes at any time, and has to count at once",
        ],
        [
          "Archived, confidential",
          "Your own database, or a condition",
          "It's a property of the thing",
        ],
        [
          "The time, the network, the risk",
          "Sent along with the check",
          "Nobody writes it down",
        ],
      ],
    },
    {
      title: "Do you need it",
      columns: ["", "A function and your own tables", "OpenFGA"],
      rows: [
        [
          "Suits",
          "One app and one database",
          "Several services that share people and things",
        ],
        [
          "Cost",
          "The rule gets written again for every list query",
          "Another service, and keeping it in step",
        ],
        ["Speed", "A join", "A network call for each check, or a cache"],
        [
          "Choose it when",
          "By default",
          "Sharing is the product, or the same rule is about to be written in a second service",
        ],
      ],
    },
  ],
  production: [
    "OpenFGA with PostgreSQL or MySQL behind it. The lab uses its in-memory store, which forgets everything on a restart.",
    "The API protected: OpenFGA accepts anyone by default, as it does here, and supports a shared key or OpenID Connect tokens.",
    "Several checks in one request (BatchCheck) for pages that show many things.",
    "Model changes tested against a file of questions and expected answers, with the `fga` command line, before the new model ID goes live.",
  ],
  sources: [
    {
      label: "OpenFGA: concepts",
      url: "https://openfga.dev/docs/concepts",
      about: "Stores, models, tuples and checks",
    },
    {
      label: "OpenFGA: configuration language",
      url: "https://openfga.dev/docs/configuration-language",
      about: "Everything `define` can do",
    },
    {
      label: "OpenFGA: consistency",
      url: "https://openfga.dev/docs/interacting/consistency",
      about: "The two modes and the cache",
    },
    {
      label: "OpenFGA: managing tuples",
      url: "https://openfga.dev/docs/interacting/managing-relationships-between-objects",
      about: "Writing and removing links between objects",
    },
    {
      label: "Zanzibar",
      url: "https://research.google/pubs/zanzibar-googles-consistent-global-authorization-system/",
      about: "The design, and the “new enemy” problem",
    },
  ],
  holdings: (world) => [
    ...browserHoldings(world),
    {
      party: "Fieldnotes",
      name: "Its own list of teammates",
      value: world.notebooks
        .map(
          ({ name, teammates }) => `${name}: ${teammates.join(", ") || "none"}`,
        )
        .join("\n"),
    },
    {
      party: world.openfga ? "OpenFGA" : "Notes API",
      name: "Tuples",
      value: world.tuples.map(writeTuple).join("\n"),
    },
    ...noteHoldings(world, "Notes API"),
  ],
};
