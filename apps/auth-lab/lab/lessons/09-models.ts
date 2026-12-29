import { notebookModel, relationFor } from "../auth/notebook-model";
import type { Action } from "../auth/permissions";
import { findPath, type Tuple, writeTuple } from "../auth/relationships";
import {
  assignments,
  type Book,
  books,
  mayByAttributes,
  mayByRole,
  mayByRoleHere,
  type Person,
  people,
  roleOf,
  rolesNeededFor,
  shoreTuples,
} from "../auth/three-models";
import type { Lesson } from "../lesson";
import { check, recordWork, type World } from "../world";

type Ask = (person: Person, action: Action, book: Book) => boolean;

const { maya, leo, priya, sam } = people;
const { tidePools, nightHerons } = books;

const sixQuestions: [Person, Action, Book, boolean][] = [
  [maya, "delete", tidePools, true],
  [leo, "add", tidePools, true],
  [leo, "delete", tidePools, false],
  [priya, "read", tidePools, false],
  [priya, "delete", nightHerons, true],
  [maya, "read", nightHerons, false],
];

function ask(
  world: World,
  decide: Ask,
  questions: [Person, Action, Book, boolean][],
): void {
  for (const [person, action, book, expected] of questions) {
    const answer = decide(person, action, book);
    const note =
      answer === expected
        ? ""
        : ` Wrong: it should be ${expected ? "yes" : "no"}`;
    check(
      world,
      "Notes API",
      answer,
      `May ${person.id} ${action} notes in “${book.name}”?${note}`,
    );
  }
}

const byRelationships =
  (tuples: Tuple[]): Ask =>
  (person, action, book) =>
    pathFor(tuples, person, action, book) !== null;

function pathFor(tuples: Tuple[], person: Person, action: Action, book: Book) {
  return findPath(notebookModel, tuples, {
    user: `user:${person.id}`,
    relation: relationFor[action],
    object: `notebook:${book.id}`,
  });
}

const interns: Tuple = {
  user: "team:interns#member",
  relation: "member",
  object: "team:shore",
};
const samIsAnIntern: Tuple = {
  user: "user:sam",
  relation: "member",
  object: "team:interns",
};

export const models: Lesson = {
  id: "models",
  title: "Authorization models",
  summary: "Roles, attributes and relationships, on the same six questions",
  problem: [
    "Everything since lesson 2 has been about who is asking and what their app may do. Then one line, `mayDo`, decided whether the person may do it. That line was three comparisons, and in real products it grows into the hardest part.",
    "There are three common ways to organize it. Roles give people a job title. Attributes compare facts. Relationships follow links between people and things.",
    "They can all answer simple questions. They differ in what happens when the rules change, so that's what the breaks do. No requests in this lesson: a question goes in, and a yes or no comes out.",
  ],
  terms: [
    {
      term: "RBAC (roles)",
      meaning:
        "People get roles, and roles get permissions. “Editors may add.”",
    },
    {
      term: "ABAC (attributes)",
      meaning:
        "A rule over facts about the person, the thing, the action and the moment. “If you're on the notebook's team and it isn't archived.”",
    },
    {
      term: "ReBAC (relationships)",
      meaning:
        "Access follows from a chain of links. “Leo is in the team that this notebook belongs to.”",
    },
    {
      term: "Policy and data",
      meaning:
        "The policy is the rule, and the data is the facts it looks at. The models differ in where they draw this line.",
    },
    {
      term: "Role explosion",
      meaning:
        "What happens when roles have to stand in for facts, and every new fact multiplies them.",
    },
  ],
  flows: [
    {
      id: "flow",
      title: "Six questions, four ways",
      intro:
        "Maya owns Tide pools, which belongs to the shore team, and Leo is on that team. Priya owns Night herons and shares it with nobody. An answer in red is a “no”, which is often the right one; a wrong answer says so.",
      steps: [
        {
          title: "One role for each person",
          before:
            "Maya is an owner, Leo is a member, and Priya is an owner too.",
          after:
            "Two wrong. Priya can read Maya's notebook and Maya can read Priya's, since “owner” doesn't say of what. A role like this fits things that apply to the whole product, such as billing or inviting people.",
          code: { file: "auth/three-models.ts", name: "mayByRole" },
          run: async (world) => {
            recordWork(
              world,
              "Notes API",
              "The facts this needs",
              Object.entries(roleOf)
                .map(([person, role]) => `${person}: ${role}`)
                .join("\n"),
            );
            ask(world, mayByRole, sixQuestions);
          },
        },
        {
          title: "One role for each person and notebook",
          before: "The role now says where it applies.",
          after:
            "All right, and easy to explain and to audit: read the list and you know who has what. The list has a line for each person on each notebook, and somebody has to keep it.",
          code: { file: "auth/three-models.ts", name: "mayByRoleHere" },
          run: async (world) => {
            recordWork(
              world,
              "Notes API",
              "The facts this needs",
              assignments
                .map(
                  ({ person, role, book }) => `${person}: ${role} of ${book}`,
                )
                .join("\n"),
            );
            ask(world, mayByRoleHere, sixQuestions);
          },
        },
        {
          title: "A rule over attributes",
          before:
            "No assignments. The rule compares the notebook's owner and team with the person's.",
          after:
            "All right, from facts the app already had. The rule can use anything it's given. The price is that “who can read this notebook?” has no list to look at. You'd have to try everyone.",
          code: { file: "auth/three-models.ts", name: "mayByAttributes" },
          run: async (world) => {
            ask(world, mayByAttributes, sixQuestions);
          },
        },
        {
          title: "A chain of relationships",
          before: "The facts are links, and the rule says which chains count.",
          after:
            "All right again. Leo's yes came from two links: he's in the team, and the team has the notebook. Put another notebook in the team and he has it, with nothing written about Leo.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            recordWork(
              world,
              "Notes API",
              "The facts this needs",
              shoreTuples.map(writeTuple).join("\n"),
            );
            ask(world, byRelationships(shoreTuples), sixQuestions);
          },
        },
      ],
      takeaway:
        "All of them work on a small example, which is why this choice gets made by accident. Look at which rules you expect next.",
    },
    {
      id: "roles-multiply",
      title: "Archive a notebook",
      intro:
        "A new requirement: an archived notebook is read-only, even for its owner. After it come two more like it, for confidential notebooks and for trial accounts.",
      question: {
        ask: "There are two roles now. With three such yes-or-no conditions, how many roles does it take to express every combination?",
        options: ["5", "8", "16"],
        answer: 2,
      },
      steps: [
        {
          title: "With roles",
          before:
            "A role is a name with a fixed list of permissions. It can't look at the notebook.",
          after:
            "Sixteen, and that's before anyone is moved between them. Archiving one notebook means changing the role of everyone on it, and restoring it means remembering what each one had.",
          code: { file: "auth/three-models.ts", name: "rolesNeededFor" },
          run: async (world) => {
            const names = rolesNeededFor([
              "archived",
              "confidential",
              "trial account",
            ]);
            recordWork(
              world,
              "Notes API",
              `${names.length} roles`,
              names.join("\n"),
            );
          },
        },
        {
          title: "With attributes",
          before: "One line in the rule, and one field on the notebook.",
          after:
            "Maya can read her archived notebook and can't add to it or delete from it. Nobody's access was edited.",
          code: { file: "auth/three-models.ts", name: "mayByAttributes" },
          run: async (world) => {
            const archived = { ...tidePools, archived: true };
            ask(world, mayByAttributes, [
              [maya, "read", archived, true],
              [maya, "add", archived, false],
              [maya, "delete", archived, false],
            ]);
          },
        },
      ],
      takeaway:
        "When a role's name starts to describe a situation, such as “owner of an archived notebook”, you're looking at an attribute.",
    },
    {
      id: "time-of-day",
      title: "Only during the morning survey",
      intro:
        "Another requirement: notes may be added only from five to nine in the morning, when the surveys happen.",
      question: {
        ask: "Which model has the most trouble with this one?",
        options: ["Attributes", "Relationships", "Both are fine"],
        answer: 1,
      },
      steps: [
        {
          title: "With attributes",
          before: "The hour is one more fact handed to the rule.",
          after: "Yes at seven, no at two in the afternoon.",
          code: { file: "auth/three-models.ts", name: "mayByAttributes" },
          run: async (world) => {
            for (const [hour, expected] of [
              [7, true],
              [14, false],
            ] as const) {
              recordWork(world, "Notes API", `It's ${hour}:00`);
              ask(world, (...asked) => mayByAttributes(...asked, hour), [
                [leo, "add", tidePools, expected],
              ]);
            }
          },
        },
        {
          title: "With relationships",
          before: "The links say who is connected to what. It's 14:00.",
          after:
            "Wrong. “Leo is in the team” is true all day. You'd have to remove his link at nine and write it again at five, for every person, and if that job fails one morning the rule is simply not there.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            recordWork(world, "Notes API", "It's 14:00");
            ask(world, byRelationships(shoreTuples), [
              [leo, "add", tidePools, false],
            ]);
          },
        },
        {
          title: "Both together",
          before:
            "Relationships decide who is connected. A condition on top decides whether it applies now.",
          after:
            "Right at both hours: the chain says Leo is connected, and a plain comparison says it's survey time. OpenFGA has this built in, as conditions on a tuple. Real products nearly always end up combining models.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            const connected = byRelationships(shoreTuples);
            for (const [hour, expected] of [
              [7, true],
              [14, false],
            ] as const) {
              recordWork(world, "Notes API", `It's ${hour}:00`);
              const inSurveyHours = hour >= 5 && hour < 9;
              ask(world, (...asked) => connected(...asked) && inSurveyHours, [
                [leo, "add", tidePools, expected],
              ]);
            }
          },
        },
      ],
      takeaway:
        "Relationships are for facts that somebody changes. Time, location and risk change by themselves, so compute them when you're asked.",
    },
    {
      id: "nested-team",
      title: "Put a team inside a team",
      intro:
        "The shore team takes on interns, who have a team of their own. Whatever the shore team may do, the interns may too. Sam is an intern.",
      question: {
        ask: "The attribute rule says `person.team === book.team`. What does it say about Sam?",
        options: [
          "Yes: interns are part of the shore team",
          "No: `interns` isn't `shore`",
          "It depends on the order of the teams",
        ],
        answer: 1,
      },
      steps: [
        {
          title: "With attributes",
          before: "Sam's team is `interns`.",
          after:
            "Wrong. The rule compares one value with one value, and now it would have to walk up a tree of teams. You can write that. You've then built a small relationship engine inside a rule.",
          code: { file: "auth/three-models.ts", name: "mayByAttributes" },
          run: async (world) => {
            ask(world, mayByAttributes, [[sam, "read", tidePools, true]]);
          },
        },
        {
          title: "With relationships",
          before:
            "Two more facts: Sam is an intern, and every intern counts as a member of the shore team.",
          after:
            "Right, and the chain is the explanation. The rules didn't change. Folders inside folders and companies with departments work the same way.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            const tuples = [...shoreTuples, interns, samIsAnIntern];
            ask(world, byRelationships(tuples), [
              [sam, "read", tidePools, true],
            ]);
            const path = pathFor(tuples, sam, "read", tidePools) ?? [];
            recordWork(
              world,
              "Notes API",
              "Why Sam may read it",
              path.map(writeTuple).join("\n"),
            );
          },
        },
        {
          title: "Turn the question around",
          before: "Sam opens the app. Which notebooks should the list show?",
          after:
            "Every list page asks this, and people forget it when they pick a model. Here the lab tried every notebook, which is fine for two. A relationship engine can answer it from its links, and with a rule in code you usually write the same rule again as a database query.",
          code: { file: "auth/relationships.ts", name: "findPath" },
          run: async (world) => {
            ask(
              world,
              byRelationships([...shoreTuples, interns, samIsAnIntern]),
              [
                [sam, "read", tidePools, true],
                [sam, "read", nightHerons, false],
              ],
            );
          },
        },
      ],
      takeaway:
        "When access follows from how things are connected, and the connections go more than one step, keep the connections as data.",
    },
  ],
  compare: [
    {
      title: "Which model",
      columns: ["", "Roles", "Attributes", "Relationships"],
      rows: [
        [
          "Good at",
          "A few kinds of user, and access an auditor can read",
          "Conditions: state, time, place, amount",
          "Sharing, teams, folders, and single things among millions",
        ],
        [
          "Bad at",
          "Exceptions, and one person's access to one thing",
          "Listing who can see something, and explaining why",
          "Anything that changes by itself",
        ],
        [
          "Who may see this?",
          "Read the assignments",
          "Try everyone",
          "Follow the links backwards",
        ],
        [
          "When a rule changes",
          "New roles, and people moved into them",
          "Edit the rule",
          "Edit the model. The links stay",
        ],
        [
          "Choose it when",
          "You're starting, or access goes by job. An internal tool, say",
          "The answer depends on the state of things",
          "People share things with each other",
        ],
      ],
    },
    {
      title: "Where the decision runs",
      columns: ["Place", "What it gives you", "Choose it when"],
      rows: [
        [
          "A function in your code, such as `mayDo`",
          "Nothing to run, easy to test, always up to date",
          "One app with simple rules. Start here, and keep it in one place",
        ],
        [
          "Rules in the database (row-level security)",
          "Can't be forgotten by a query. Hard to test and to share",
          "Many paths lead to the same tables",
        ],
        [
          "A policy engine (OPA, Cedar)",
          "Rules as their own files, tested and reviewed apart from the code",
          "Attribute rules shared by many services",
        ],
        [
          "A relationship service (OpenFGA, SpiceDB)",
          "One answer for every app, and lists as well as checks. One more system to run and keep in step",
          "Relationships shared by many services, as in lesson 10",
        ],
      ],
    },
  ],
  production: [
    "Most products start with roles for each workspace and add relationships when sharing arrives. Moving is much easier if every check already goes through one function.",
    "If your customers are companies, a check comes before all of these: is this person in the company that owns the thing? Take the company from the signed-in session, never from the address or the request alone, and put it in every query. A missed one shows one customer another's data.",
    "Deny by default. In all four versions here, a question that nothing answers comes out as no.",
    "Tests written as a table of questions and expected answers, like the six above. They stay the same when the model underneath changes.",
    "Refusals logged with the reason. “Why can't I open this?” is the question support gets most.",
  ],
  sources: [
    {
      label: "NIST: Role Based Access Control",
      url: "https://csrc.nist.gov/projects/role-based-access-control",
      about: "The RBAC model and its standard",
    },
    {
      label: "NIST SP 800-162",
      url: "https://csrc.nist.gov/pubs/sp/800/162/upd2/final",
      about: "What ABAC is, and what it asks of you",
    },
    {
      label: "Zanzibar",
      url: "https://research.google/pubs/zanzibar-googles-consistent-global-authorization-system/",
      about: "Google's paper, which relationship systems descend from",
    },
    {
      label: "OWASP: Authorization",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html",
      about:
        "Deny by default, check every request, and why roles alone fall short",
    },
    {
      label: "OWASP: Multi-Tenant Security",
      url: "https://cheatsheetseries.owasp.org/cheatsheets/Multi_Tenant_Security_Cheat_Sheet.html",
      about: "Keeping one customer's data from another's",
    },
    {
      label: "OpenFGA: conditions",
      url: "https://openfga.dev/docs/modeling/conditions",
      about: "Relationships that hold only in some circumstances",
    },
  ],
  holdings: () => [],
};
