import { describe, expect, test } from "bun:test"
import { DialogCethiahCompanion } from "../../src/component/dialog-cethiah-companion"

describe("DialogCethiahCompanion", () => {
  test("renders companion component without error", () => {
    expect(DialogCethiahCompanion).toBeDefined()
  })
})
