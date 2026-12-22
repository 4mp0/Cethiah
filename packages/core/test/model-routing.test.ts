import { describe, expect, test } from "bun:test"
import { ChatCompletions } from "@opencode/ai/apis"
import { ModelRouting } from "@opencode/core/model-routing"
import { SessionRunnerModel } from "@opencode/core/session/runner/model"
import { Credential } from "@opencode/schema/credential"
import { Model } from "@opencode/schema/model"
import { Money } from "@opencode/schema/money"
import { languageModel } from "../../ai/test/lib/model"

const rate = Money.USDPerMillionTokens.make(1)
const price = { input: rate, output: rate, cache: { read: rate, write: rate } }
const route = (id: string, provider = "test", baseURL = "https://example.invalid/v1") =>
  SessionRunnerModel.resolved(
    languageModel({ id, provider, api: ChatCompletions.with({ baseURL, metadataKey: "openai" }) }),
    {
      credentialID: Credential.ID.make("cred_test"),
      cost: [price],
      capabilities: Model.Capabilities.default(),
      limit: { context: 64_000, input: 48_000, output: 8_000 },
    },
  )

const primary = route("primary")
const alternate = route("alternate")

describe("ModelRouting.compatible", () => {
  test("allows an equivalent route or a lower catalog price", () => {
    expect(ModelRouting.compatible(primary, alternate)).toBe(true)
    expect(
      ModelRouting.compatible(primary, { ...alternate, cost: [{ ...price, output: Money.USDPerMillionTokens.zero }] }),
    ).toBe(true)
  })

  test("rejects a different provider, endpoint, credential, variant or an alias of the limited route", () => {
    for (const candidate of [
      route("alternate", "different"),
      route("alternate", "test", "https://other.invalid/v1"),
      { ...alternate, credentialID: Credential.ID.make("cred_other") },
      { ...alternate, ref: { ...alternate.ref, variant: Model.VariantID.make("high") } },
      { ...alternate, model: primary.model },
      { ...alternate, model: route("remapped").model },
      { ...alternate, transport: "websocket" as const },
    ]) {
      expect(ModelRouting.compatible(primary, candidate)).toBe(false)
    }
  })

  test("rejects missing prices, changed tiers, more expensive cache writes, and capability or limit regressions", () => {
    for (const candidate of [
      { ...alternate, cost: [] },
      { ...alternate, cost: [price, { ...price, tier: { type: "context" as const, size: 32_000 } }] },
      { ...alternate, cost: [{ ...price, cache: { read: rate, write: Money.USDPerMillionTokens.make(2) } }] },
      { ...alternate, capabilities: { ...alternate.capabilities, tools: false } },
      { ...alternate, capabilities: { ...alternate.capabilities, input: ["text"] } },
      { ...alternate, limit: { ...alternate.limit, input: 47_999 } },
      { ...alternate, limit: { ...alternate.limit, context: 63_999 } },
      { ...alternate, limit: { ...alternate.limit, output: 7_999 } },
    ]) {
      expect(ModelRouting.compatible(primary, candidate)).toBe(false)
    }
  })
})
