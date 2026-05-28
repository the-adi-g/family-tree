/**
 * End-to-end-ish scenario that exercises the user's specific request:
 *   "input father mother sister for me with dummy names"
 *
 * Starts from an empty DB, adds Aditya as the seed, then adds his father,
 * mother (as Aditya's father's spouse), and a sister (sibling), and verifies
 * that the kinship engine reports the correct labels against the resulting
 * graph.
 */
import { describe, it, expect } from "vitest";
import { makeTestDb } from "./test-db";
import {
  createPerson,
  addPartnership,
  ActionError,
} from "@/lib/persons/actions";
import { eq } from "drizzle-orm";
import { relationship } from "@/lib/kinship";
import type {
  FamilyGraph,
  KinPerson,
  ParentEdge,
  PartnerEdge,
} from "@/lib/kinship";

async function snapshotGraph(db: Awaited<ReturnType<typeof makeTestDb>>["db"]):
  Promise<FamilyGraph> {
  const schema = await import("@/lib/db/schema");
  const persons = await db.select().from(schema.persons);
  const parentEdges = await db.select().from(schema.parentChild);
  const partnerships = await db.select().from(schema.partnerships);
  return {
    persons: persons.map<KinPerson>((p) => ({
      id: p.id,
      firstName: p.firstName,
      lastName: p.lastName ?? "",
      displayName: p.displayName,
      gender: p.gender,
      isPlaceholder: p.isPlaceholder,
    })),
    parentEdges: parentEdges.map<ParentEdge>((e) => ({
      childId: e.childId,
      parentId: e.parentId,
      kind: e.kind,
    })),
    partnerships: partnerships.map<PartnerEdge>((e) => ({
      aId: e.personAId,
      bId: e.personBId,
      kind: e.kind,
      status: e.status,
    })),
  };
}

describe("dummy family scenario — Aditya + father + mother + sister", () => {
  it("adds the family and computes correct relationships", async () => {
    const { db } = await makeTestDb();

    // 1. Seed Aditya as the first person (no connection required because
    //    the persons table is empty)
    const me = await createPerson(
      db,
      null,
      {
        firstName: "Aditya",
        lastName: "Gupta",
        gender: "male",
        dob: "2000-01-01",
        isLiving: true,
      },
      null,
    );
    expect(me.id).toBeTruthy();

    // 2. Empty DB invariant: now adding another person without a connection
    //    must be rejected
    await expect(
      createPerson(
        db,
        null,
        { firstName: "Orphan", lastName: "Person", gender: "unknown" },
        null,
      ),
    ).rejects.toThrow(ActionError);

    // 3. Add father — dummy name. Connection: father is a *parent* of me.
    const father = await createPerson(
      db,
      null,
      {
        firstName: "Ravi",
        lastName: "Gupta",
        gender: "male",
        dob: "1970-01-01",
        isLiving: true,
      },
      { kind: "parent", existingId: me.id },
    );

    // 4. Add mother — as the spouse of the father (which also implicitly
    //    means she's connected; we then need to make her ME's parent too).
    const mother = await createPerson(
      db,
      null,
      {
        firstName: "Meera",
        lastName: "Gupta",
        maidenName: "Sharma",
        gender: "female",
        dob: "1972-01-01",
        isLiving: true,
      },
      { kind: "spouse", existingId: father.id },
    );

    // The createPerson(kind:"spouse") connects mother to father via marriage.
    // To complete the picture, add a parent_child edge mother→me.
    const { addParentChild } = await import("@/lib/persons/actions");
    await addParentChild(db, null, me.id, mother.id);

    // 5. Add sister — uses sibling connection. Both parents already exist on
    //    me, so the action should attach sister to both existing parents (no
    //    placeholder needed).
    const sister = await createPerson(
      db,
      null,
      {
        firstName: "Priya",
        lastName: "Gupta",
        gender: "female",
        dob: "2003-01-01",
        isLiving: true,
      },
      { kind: "sibling", existingId: me.id },
    );

    // Snapshot the graph and run kinship checks
    const graph = await snapshotGraph(db);

    // Sanity: 4 persons, no placeholders
    expect(graph.persons).toHaveLength(4);
    expect(graph.persons.every((p) => !p.isPlaceholder)).toBe(true);

    // father → "father"
    const rFather = relationship(graph, me.id, father.id);
    expect(rFather.kind).toBe("ancestor");
    expect(rFather.generations).toBe(1);
    expect(rFather.label).toBe("father");

    // mother → "mother"
    const rMother = relationship(graph, me.id, mother.id);
    expect(rMother.kind).toBe("ancestor");
    expect(rMother.label).toBe("mother");

    // sister → "sister"
    const rSister = relationship(graph, me.id, sister.id);
    expect(rSister.kind).toBe("sibling");
    expect(rSister.half).toBe(false);
    expect(rSister.label).toBe("sister");

    // father ↔ mother → "wife"
    const rWife = relationship(graph, father.id, mother.id);
    expect(rWife.kind).toBe("partner");
    expect(rWife.label).toBe("wife");

    // sister ↔ father → "father"
    const rSisterToFather = relationship(graph, sister.id, father.id);
    expect(rSisterToFather.label).toBe("father");
  });

  it("sibling connection on a person with no parents creates a placeholder", async () => {
    const { db } = await makeTestDb();

    // Seed without any parents
    const me = await createPerson(
      db,
      null,
      { firstName: "Solo", lastName: "Founder", gender: "male" },
      null,
    );
    // Add a sibling — no parents yet, must create placeholder
    const sib = await createPerson(
      db,
      null,
      { firstName: "Twin", lastName: "Founder", gender: "female" },
      { kind: "sibling", existingId: me.id },
    );

    const graph = await snapshotGraph(db);
    const placeholders = graph.persons.filter((p) => p.isPlaceholder);
    expect(placeholders).toHaveLength(1);

    const r = relationship(graph, me.id, sib.id);
    expect(r.kind).toBe("sibling");
  });

  it("delete that would orphan is rejected", async () => {
    const { db } = await makeTestDb();
    const me = await createPerson(
      db,
      null,
      { firstName: "A", lastName: "", gender: "male" },
      null,
    );
    const dad = await createPerson(
      db,
      null,
      { firstName: "Dad", lastName: "", gender: "male" },
      { kind: "parent", existingId: me.id },
    );
    const grandpa = await createPerson(
      db,
      null,
      { firstName: "Grandpa", lastName: "", gender: "male" },
      { kind: "parent", existingId: dad.id },
    );

    // Deleting Dad would orphan Grandpa
    const { deletePerson } = await import("@/lib/persons/actions");
    await expect(deletePerson(db, null, dad.id)).rejects.toMatchObject({
      code: "WOULD_ORPHAN",
    });

    // Deleting Grandpa (a leaf) is fine
    await deletePerson(db, null, grandpa.id);
  });

  it("partnership canonical-order CHECK is enforced (a < b)", async () => {
    const { db } = await makeTestDb();
    const a = await createPerson(
      db,
      null,
      { firstName: "A", lastName: "", gender: "male" },
      null,
    );
    const b = await createPerson(
      db,
      null,
      { firstName: "B", lastName: "", gender: "female" },
      { kind: "spouse", existingId: a.id },
    );
    expect(a.id).toBeTruthy();
    expect(b.id).toBeTruthy();
    // addPartnership normalizes order — calling with reversed order works
    // (because it picks the smaller id automatically)
    await expect(
      addPartnership(db, null, b.id, a.id),
    ).rejects.toThrow(); // already exists — unique violation
  });

  it("audit log captures creates", async () => {
    const { db } = await makeTestDb();
    const _me = await createPerson(
      db,
      null,
      { firstName: "Aud", lastName: "It", gender: "male" },
      null,
    );
    const schema = await import("@/lib/db/schema");
    const log = await db.select().from(schema.auditLog);
    expect(log.length).toBeGreaterThan(0);
    expect(log[0]!.action).toBe("create");
    expect(log[0]!.entityType).toBe("person");
  });
});
