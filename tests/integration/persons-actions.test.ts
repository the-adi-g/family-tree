import { describe, it, expect } from "vitest";
import { eq } from "drizzle-orm";
import { makeTestDb } from "./test-db";
import { createPerson, updatePerson } from "@/lib/persons/actions";

describe("updatePerson optimistic concurrency", () => {
  it("rejects a stale write and accepts a current one", async () => {
    const { db, schema } = await makeTestDb();
    const { id } = await createPerson(
      db,
      null,
      { firstName: "Ada", lastName: "Lovelace" },
      null,
    );

    const loaded = (
      await db.select().from(schema.persons).where(eq(schema.persons.id, id))
    )[0]!;
    const staleTs = loaded.updatedAt.toISOString();

    // First save with the timestamp we loaded — succeeds and bumps updatedAt.
    await updatePerson(db, null, id, { firstName: "Ada B." }, staleTs);

    // Second save still using the old timestamp — must conflict.
    await expect(
      updatePerson(db, null, id, { firstName: "Ada C." }, staleTs),
    ).rejects.toThrow(/changed by someone else/i);

    // No expected timestamp → last-write-wins, no conflict.
    await expect(
      updatePerson(db, null, id, { firstName: "Ada D." }),
    ).resolves.toBeUndefined();
  });
});

describe("createPerson is atomic", () => {
  it("rolls back the person if wiring its connection fails (no orphan)", async () => {
    const { db, schema } = await makeTestDb();
    const root = await createPerson(
      db,
      null,
      { firstName: "Root", lastName: "Person" },
      null,
    );

    // Wrap the db so the transaction's parent_child insert throws — simulating
    // an edge-insert failure after the person row has already been inserted.
    const failingDb = new Proxy(db, {
      get(target, prop, recv) {
        if (prop === "transaction") {
          return (cb: (tx: unknown) => Promise<unknown>) =>
            // eslint-disable-next-line @typescript-eslint/no-explicit-any
            (target as any).transaction(async (tx: any) => {
              const txProxy = new Proxy(tx, {
                get(t, p, r) {
                  if (p === "insert") {
                    return (tbl: unknown) => {
                      if (tbl === schema.parentChild) {
                        throw new Error("simulated edge failure");
                      }
                      return t.insert(tbl);
                    };
                  }
                  return Reflect.get(t, p, r);
                },
              });
              return cb(txProxy);
            });
        }
        return Reflect.get(target, prop, recv);
      },
    });

    await expect(
      createPerson(
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        failingDb as any,
        null,
        { firstName: "Child", lastName: "Person" },
        { kind: "child", existingId: root.id },
      ),
    ).rejects.toThrow(/simulated edge failure/);

    // Only the root remains — the half-created child was rolled back.
    const all = await db.select().from(schema.persons);
    expect(all.map((p) => p.firstName).sort()).toEqual(["Root"]);
  });
});
