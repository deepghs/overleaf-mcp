import { test } from "node:test";
import assert from "node:assert/strict";
import { readCommentRanges } from "../../src/tools/comments.js";

test("comment ranges use the HTTP response when available", async () => {
  const expected = [{ id: "doc-a", ranges: { comments: [] } }];
  const result = await readCommentRanges(Response.json(expected), ["doc-a"], async () => {
    throw new Error("socket must not be used");
  });
  assert.deepEqual(result, expected);
});

for (const status of [404, 405]) {
  test(`comment ranges fall back to document sockets for HTTP ${status}`, async () => {
    const comments = [{ id: "c1", op: { p: 2, c: "anchor", t: "thread-a" } }];
    const visited: string[] = [];
    const result = await readCommentRanges(new Response("missing", { status }),
      ["doc-a", "doc-b"], async id => {
        visited.push(id);
        return { ranges: id === "doc-a" ? { comments } : null };
      });
    assert.deepEqual(visited, ["doc-a", "doc-b"]);
    assert.deepEqual(result, [{ id: "doc-a", ranges: { comments } }, { id: "doc-b", ranges: {} }]);
  });
}

test("comment range errors other than unsupported endpoints are not hidden", async () => {
  let called = false;
  await assert.rejects(readCommentRanges(new Response("broken", { status: 500 }),
    ["doc-a"], async () => { called = true; return { ranges: {} }; }), /500/);
  assert.equal(called, false);
});

test("comment range socket failures remain visible", async () => {
  await assert.rejects(readCommentRanges(new Response("missing", { status: 404 }),
    ["doc-a"], async () => { throw new Error("document unavailable"); }), /document unavailable/);
});
