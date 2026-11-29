import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { PGlite } from "@electric-sql/pglite";

test("VOX pilot permissions and workflows", async (t) => {
  const db = new PGlite();
  t.after(() => db.close());
  await db.exec(
    "create role anon; create role authenticated; create schema auth; create table auth.users(id uuid primary key, email text, email_confirmed_at timestamptz); create function auth.uid() returns uuid language sql as $$ select nullif(current_setting('test.uid',true),'')::uuid $$; grant usage on schema auth to authenticated;",
  );
  for (const file of readdirSync("supabase/migrations").sort())
    await db.exec(readFileSync("supabase/migrations/" + file, "utf8"));
  const ids = Array.from({ length: 9 }, () => randomUUID());
  const [student, peer, reviewer, alternate, admin] = ids;
  for (const [i, id] of ids.entries()) {
    await db.query("insert into auth.users values($1)", [id]);
    await db.query("insert into school.profiles values($1,$2,$3,true)", [
      id,
      "Member " + i,
      [2, 3, 4].includes(i) ? "staff" : "student",
    ]);
  }
  for (const [id, role] of [
    [reviewer, "reviewer"],
    [alternate, "reviewer"],
    [admin, "administrator"],
  ])
    await db.query("insert into school.admin_roles values($1,$2)", [id, role]);
  const as = async (id) => {
    await db.exec("reset role; set role authenticated");
    await db.query("select set_config('test.uid',$1,false)", [id]);
  };
  const call = async (name, ...args) =>
    (
      await db.query(
        "select public." +
          name +
          "(" +
          args.map((_, i) => "$" + (i + 1)).join(",") +
          ") result",
        args.map((a) => (typeof a === "object" ? JSON.stringify(a) : a)),
      )
    ).rows[0].result;
  const community = (action, data) => call("community", action, data);
  const data = {
    request: randomUUID(),
    category: "School facilities",
    description: "Synthetic fixture",
    anonymous: false,
    recipient: reviewer,
  };
  let ref, poll, opts;
  await t.test("signed-out and unprovisioned callers denied", async () => {
    await db.exec("set role anon");
    await assert.rejects(call("workspace"));
    await as(randomUUID());
    await assert.rejects(call("workspace"));
  });
  await t.test(
    "student ownership, retries, and anonymous assignment",
    async () => {
      await as(student);
      ref = await call("submit_report", data);
      assert.equal(await call("submit_report", data), ref);
      assert.equal((await call("workspace")).reports.length, 1);
      await as(peer);
      await assert.rejects(call("case_detail", ref));
      await as(admin);
      await assert.rejects(call("case_detail", ref));
      await as(alternate);
      await assert.rejects(call("case_detail", ref));
      await as(reviewer);
      assert.equal((await call("case_detail", ref)).reporter, null);
      await assert.rejects(db.query("select * from school.report_owners"));
    },
  );
  await t.test("reviewer notes and status events are separated", async () => {
    await as(reviewer);
    await call("review_case", { action: "internal", ref, body: "Staff only" });
    await call("review_case", { action: "shared", ref, body: "Received" });
    await call("review_case", {
      action: "status",
      ref,
      status: "Under Review",
    });
    await as(student);
    const r = await call("case_detail", ref);
    assert.equal(r.status, "Under Review");
    assert.ok(r.updates.some((u) => u.body === "Received"));
    assert.ok(!JSON.stringify(r).includes("Staff only"));
    await assert.rejects(
      call("review_case", { action: "shared", ref, body: "Denied" }),
    );
  });
  await t.test(
    "student selects new reviewer; admin cannot see anonymous identity",
    async () => {
      await as(admin);
      const item = (await call("workspace")).routing[0];
      await community("route", { id: item.id, recipient: alternate });
      await as(alternate);
      await assert.rejects(call("case_detail", ref));
      await as(student);
      assert.equal((await call("case_detail", ref)).proposed, alternate);
      await call("transfer_case", { ref, recipient: alternate });
      await as(reviewer);
      await assert.rejects(call("case_detail", ref));
      await as(alternate);
      assert.equal((await call("case_detail", ref)).status, "Under Review");
      await as(admin);
      assert.ok(
        !(await call("workspace")).audit.some((x) => x.actor === "Member 0"),
      );
      await community("reviewer", { id: alternate, enabled: false });
      await as(alternate);
      await assert.rejects(call("case_detail", ref));
    },
  );
  await t.test(
    "only moderated copy and published announcements reach students",
    async () => {
      await as(student);
      await community("suggest", { anonymous: true, body: "Private original" });
      await as(admin);
      const s = (await call("workspace")).pending[0];
      await community("moderate", {
        id: s.id,
        state: "approved",
        body: "Approved idea",
      });
      await community("announcement", {
        title: "Staff draft",
        body: "Unpublished",
        published: false,
      });
      await as(peer);
      const w = await call("workspace");
      assert.equal(w.news.length, 0);
      assert.equal(w.pending.length, 0);
      assert.equal(w.ideas[0].body, "Approved idea");
      assert.equal(w.ideas[0].name, "Anonymous");
      await assert.rejects(community("reviewer", { id: peer, enabled: true }));
    },
  );
  await t.test(
    "poll membership, one vote, five-voter threshold, closed results",
    async () => {
      await as(admin);
      poll = await community("poll", {
        question: "Which day?",
        options: ["Monday", "Friday"],
        state: "open",
        closes: "2099-01-01Z",
      });
      opts = (await call("workspace")).polls[0].options;
      await assert.rejects(community("vote", { id: poll, option: opts[0].id }));
      await as(student);
      await assert.rejects(
        community("vote", { id: poll, option: randomUUID() }),
      );
      await community("vote", { id: poll, option: opts[0].id });
      await assert.rejects(community("vote", { id: poll, option: opts[1].id }));
      assert.equal((await call("workspace")).polls[0].options[0].count, null);
      for (const id of ids.slice(5)) {
        await as(id);
        await community("vote", { id: poll, option: opts[0].id });
      }
      assert.equal((await call("workspace")).polls[0].options[0].count, 5);
      await as(peer);
      assert.equal((await call("workspace")).polls[0].options[0].count, null);
      await as(admin);
      await community("close", { id: poll });
      await as(peer);
      assert.equal((await call("workspace")).polls[0].options[0].count, 5);
      await assert.rejects(community("vote", { id: poll, option: opts[0].id }));
    },
  );
  await t.test("only the owner can approve verified enrollment", async () => {
    const applicant = randomUUID();
    await db.exec("reset role");
    await db.query("insert into auth.users(id) values ($1)", [applicant]);
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [admin],
    );
    await db.query("insert into school.project_owner(person) values ($1)", [
      admin,
    ]);
    await as(applicant);
    await assert.rejects(
      call("enrollment", "request", { name: "Applicant", requested: "staff" }),
    );
    await db.exec("reset role");
    await db.query(
      "update auth.users set email_confirmed_at=now() where id=$1",
      [applicant],
    );
    await as(applicant);
    await call("enrollment", "request", {
      name: "Applicant",
      requested: "staff",
    });
    await assert.rejects(call("workspace"));
    await assert.rejects(call("enrollment", "list", {}));
    await assert.rejects(
      call("enrollment", "decide", { id: applicant, role: "administrator" }),
    );
    await as(admin);
    assert.equal((await call("enrollment", "status", {})).owner, true);
    await call("enrollment", "decide", { id: applicant, role: "reviewer" });
    await as(applicant);
    assert.equal((await call("workspace")).reviewer, true);
  });
  await t.test(
    "verified student entry is automatic and revocation survives retry",
    async () => {
      await db.exec("reset role");
      const id = randomUUID();
      await db.query(
        "insert into auth.users(id,email_confirmed_at) values($1,now())",
        [id],
      );
      await as(id);
      await call("enrollment", "request", {
        name: "New student",
        requested: "student",
        role: "administrator",
      });
      assert.equal((await call("workspace")).kind, "student");
      assert.equal((await call("workspace")).admin, false);
      await as(admin);
      await call("enrollment", "decide", { id, role: "declined" });
      await as(id);
      await assert.rejects(
        call("enrollment", "request", { name: "Again", requested: "student" }),
      );
      await assert.rejects(call("workspace"));
    },
  );
});
