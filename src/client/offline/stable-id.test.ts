import { expect, it } from "vitest";
import { z } from "zod";
import { stableId } from "./stable-id";

it("gives a valid id that only depends on the account and the file", async () => {
  const id = await stableId("ana", "fit:1");
  expect(z.uuid().safeParse(id).success).toBe(true);
  expect(await stableId("ana", "fit:1")).toBe(id);
  expect(await stableId("luis", "fit:1")).not.toBe(id);
  expect(await stableId("ana", "fit:2")).not.toBe(id);
});
