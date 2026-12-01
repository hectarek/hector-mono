import { describe, expect, it } from "bun:test";
import { GatewayInternalServerError } from "@ai-sdk/gateway";
import { MockLanguageModelV4 } from "ai/test";
import type {
  CleanUpAnswer,
  CleanUpRequest,
} from "@/src/entities/grocery-cleanup";
import { AiGatewayGroceryCleanerService } from "@/src/infrastructure/services/ai-gateway-grocery-cleaner.service";
import { MockLoggerService } from "@/src/infrastructure/services/mock-logger.service";

// A stand-in model: answers with `text`, or throws `error`, and keeps what it was sent.
function fakeModel(answer: { text: string } | { error: unknown }) {
  const sent: string[] = [];
  const model = new MockLanguageModelV4({
    doGenerate: async (options) => {
      sent.push(JSON.stringify(options.prompt));
      if ("error" in answer) throw answer.error;
      return {
        content: [{ type: "text", text: answer.text }],
        finishReason: { unified: "stop", raw: undefined },
        usage: {
          inputTokens: {
            total: 10,
            noCache: 10,
            cacheRead: undefined,
            cacheWrite: undefined,
          },
          outputTokens: { total: 20, text: 20, reasoning: undefined },
        },
        warnings: [],
      };
    },
  });
  return { model, sent };
}

const request: CleanUpRequest = {
  ingredients: [
    {
      id: "onion",
      name: "onion",
      aisle: null,
      sameAsId: null,
      shoppingUnit: null,
      conversions: {},
      unitsOnList: ["each"],
    },
  ],
  items: [],
};
const answer: CleanUpAnswer = {
  ingredients: [
    {
      id: "onion",
      sameAs: null,
      aisle: "produce",
      shoppingUnit: "each",
      conversions: [],
    },
  ],
  items: [],
};

// D107, D110: the Gateway's model answers Clean up, and what's recorded comes with it.
describe("AiGatewayGroceryCleanerService", () => {
  it("sends the list's ingredients and returns the answer with its usage", async () => {
    const { model, sent } = fakeModel({ text: JSON.stringify(answer) });
    const reading = await new AiGatewayGroceryCleanerService(
      new MockLoggerService(),
      model,
    ).clean(request);
    expect(reading.answer).toEqual(answer);
    expect(reading).toMatchObject({
      model: "anthropic/claude-sonnet-5.5",
      instructionsVersion: "grocery-cleanup-4",
      inputTokens: 10,
      outputTokens: 20,
    });
    expect(sent[0]).toContain('\\"name\\":\\"onion\\"');
  });

  it("sends ingredients and items by short ids, and maps the answer's back", async () => {
    const withItem: CleanUpRequest = {
      ...request,
      items: [
        {
          id: "item-uuid",
          text: "Onion, to taste",
          ingredientId: "onion",
          recipes: [{ title: "Soup", servings: 4 }],
        },
      ],
    };
    const { model, sent } = fakeModel({
      text: JSON.stringify({
        ingredients: [{ ...answer.ingredients[0], id: "1" }],
        items: [
          {
            id: "i1",
            parts: [{ ingredient: "1", quantity: 1, unit: "each" }],
          },
        ],
      }),
    });
    const reading = await new AiGatewayGroceryCleanerService(
      new MockLoggerService(),
      model,
    ).clean(withItem);
    expect(sent[0]).toContain(
      '{\\"id\\":\\"i1\\",\\"text\\":\\"Onion, to taste\\",\\"ingredient\\":\\"1\\",\\"recipes\\":[{\\"title\\":\\"Soup\\",\\"servings\\":4}]}',
    );
    expect(reading.answer.items).toEqual([
      {
        id: "item-uuid",
        parts: [{ ingredient: "onion", quantity: 1, unit: "each" }],
      },
    ]);
  });

  it("names why it failed", async () => {
    const cases = [
      { answer: { text: "not json" }, reason: "no-answer" },
      {
        answer: {
          error: new GatewayInternalServerError({
            message: "Quota exceeded",
            statusCode: 402,
          }),
        },
        reason: "budget-paused",
      },
      {
        answer: { error: new Error("socket hang up") },
        reason: "service-unavailable",
      },
    ] as const;
    for (const { answer: given, reason } of cases) {
      const { model } = fakeModel(given);
      await expect(
        new AiGatewayGroceryCleanerService(
          new MockLoggerService(),
          model,
        ).clean(request),
      ).rejects.toMatchObject({ reason });
    }
  });
});
