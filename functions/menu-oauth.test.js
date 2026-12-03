import assert from "node:assert/strict";
import { createHash, randomBytes } from "node:crypto";
import { once } from "node:events";
import test from "node:test";
import {
  connectorApp,
  disconnectMenu,
  menuConnectionStatus,
} from "./menu-oauth.js";
import { accountRef, setMenuZone } from "./weekly-menu.js";

test(
  "OAuth discovery, Firebase consent, PKCE, scoped HTTP tools and disconnect",
  {
    skip:
      !process.env.FIREBASE_AUTH_EMULATOR_HOST ||
      !process.env.FIRESTORE_EMULATOR_HOST,
  },
  async (t) => {
    assert.equal(process.env.GCLOUD_PROJECT, "demo-sarhmat");
    const origin = "https://menu.example.test";
    const callback = "https://chat.example.test/callback";
    const resource = `${origin}/mcp`;
    const app = connectorApp({
      origin,
      chatgpt: callback,
      claude: "https://second.example.test/callback",
      writes: true,
    });
    const listener = app.listen(0, "127.0.0.1");
    await once(listener, "listening");
    t.after(() => new Promise((resolve) => listener.close(resolve)));
    const base = `http://127.0.0.1:${listener.address().port}`;
    const accountResponse = await fetch(
      `http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/accounts:signUp?key=demo`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: `${crypto.randomUUID()}@example.test`,
          password: "demo-password",
          returnSecureToken: true,
        }),
      },
    );
    assert.equal(accountResponse.status, 200);
    const { idToken, localId } = await accountResponse.json();
    await setMenuZone(localId, { timeZone: "Asia/Bangkok" });
    const metadata = await (
      await fetch(`${base}/.well-known/oauth-protected-resource/mcp`)
    ).json();
    assert.equal(metadata.resource, resource);
    assert.equal(
      (
        await (
          await fetch(`${base}/.well-known/oauth-authorization-server`)
        ).json()
      ).token_endpoint,
      `${origin}/token`,
    );
    assert.equal((await fetch(`${base}/mcp`, { method: "POST" })).status, 401);

    const exchange = (params) =>
      fetch(`${base}/token`, {
        method: "POST",
        body: new URLSearchParams(params),
      });
    async function link(client, redirect, decision) {
      const verifier = randomBytes(32).toString("base64url");
      const params = new URLSearchParams({
        response_type: "code",
        client_id: client,
        redirect_uri: redirect,
        state: "test-state",
        code_challenge_method: "S256",
        code_challenge: createHash("sha256")
          .update(verifier)
          .digest("base64url"),
        resource,
      });
      const begin = await fetch(`${base}/authorize?${params}`, {
        redirect: "manual",
      });
      assert.equal(begin.status, 303);
      const ticket = new URL(begin.headers.get("location")).hash
        .split("/")
        .at(-1);
      const cookie = begin.headers.get("set-cookie").split(";")[0];
      const consent = (decision, cookieValue = cookie) =>
        fetch(`${base}/menu-consent`, {
          method: "POST",
          headers: {
            origin,
            "Content-Type": "application/json",
            authorization: `Bearer ${idToken}`,
            cookie: cookieValue,
          },
          body: JSON.stringify({ ticket, decision }),
        });
      assert.equal((await consent("view", "")).status, 400);
      const view = await consent("view");
      assert.equal(view.status, 200);
      assert.ok((await view.json()).scopes.includes("menu:write"));
      const result = await consent(decision);
      assert.equal(result.status, 200);
      const target = new URL((await result.json()).redirect);
      assert.equal(target.searchParams.get("state"), "test-state");
      assert.equal(target.origin, new URL(redirect).origin);
      if (decision === "deny") {
        assert.equal(target.searchParams.get("error"), "access_denied");
        return;
      }
      const body = {
        client_id: client,
        grant_type: "authorization_code",
        code: target.searchParams.get("code"),
        redirect_uri: redirect,
        resource,
        code_verifier: verifier,
      };
      assert.equal(
        (
          await exchange({
            ...body,
            code_verifier: randomBytes(32).toString("base64url"),
          })
        ).status,
        400,
      );
      const tokens = await exchange(body);
      assert.equal(tokens.status, 200);
      assert.equal((await exchange(body)).status, 400);
      return tokens.json();
    }
    const toolCall = async (token, method, params = {}) => {
      const response = await fetch(`${base}/mcp`, {
        method: "POST",
        headers: {
          authorization: `Bearer ${token}`,
          accept: "application/json, text/event-stream",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ jsonrpc: "2.0", id: 1, method, params }),
      });
      assert.equal(response.status, 200);
      const rpc = await response.json();
      assert.equal(rpc.error, undefined, JSON.stringify(rpc.error));
      return rpc.result;
    };
    const writer = await link("chatgpt", callback, "allow");
    const reader = await link(
      "claude",
      "https://second.example.test/callback",
      "read",
    );
    assert.ok(
      (await toolCall(writer.access_token, "tools/list")).tools.some(
        (t) => t.name === "update_week_menu",
      ),
    );
    assert.ok(
      !(await toolCall(reader.access_token, "tools/list")).tools.some(
        (t) => t.name === "update_week_menu",
      ),
    );
    const current = await toolCall(reader.access_token, "tools/call", {
      name: "get_week_menu",
      arguments: {},
    });
    const weekStart = current.structuredContent.weekStart;
    const write = await toolCall(writer.access_token, "tools/call", {
      name: "update_week_menu",
      arguments: {
        weekStart,
        expectedRevision: 0,
        requestId: crypto.randomUUID(),
        changes: [
          {
            op: "set",
            date: weekStart,
            meal: "lunch",
            content: { kind: "dish", name: "မုန့်ဟင်းခါး" },
          },
        ],
      },
    });
    assert.equal(write.structuredContent.revision, 1);
    assert.equal(
      (
        await toolCall(reader.access_token, "tools/call", {
          name: "get_week_menu",
          arguments: { weekStart },
        })
      ).structuredContent.slots[`${weekStart}_lunch`][0].name,
      "မုန့်ဟင်းခါး",
    );
    const owner = accountRef(localId);
    const existing = await owner.firestore
      .collection("oauthGrants")
      .where("uid", "==", localId)
      .get();
    assert.equal(existing.size, 2);
    assert.deepEqual(await menuConnectionStatus(localId), {
      chatgpt: true,
      claude: true,
    });
    const previous = existing.docs.find(
      (doc) => doc.get("clientId") === "chatgpt",
    );
    const legacy = owner.collection("menuConnections").doc("chatgpt");
    const move = owner.firestore.batch();
    move.set(legacy, previous.data());
    move.delete(previous.ref);
    await move.commit();
    const refresh = {
      grant_type: "refresh_token",
      client_id: "chatgpt",
      resource,
      refresh_token: writer.refresh_token,
    };
    assert.equal(
      (await exchange({ ...refresh, resource: `${origin}/elsewhere` })).status,
      400,
    );
    assert.equal((await exchange(refresh)).status, 200);
    assert.equal((await legacy.get()).exists, false);
    assert.equal((await previous.ref.get()).exists, true);
    assert.equal((await exchange(refresh)).status, 400);
    const check = (token) =>
      fetch(`${base}/mcp`, {
        method: "POST",
        headers: { authorization: `Bearer ${token}` },
      });
    assert.equal((await check(writer.access_token)).status, 401);
    await disconnectMenu(localId, "claude");
    assert.deepEqual(await menuConnectionStatus(localId), {
      chatgpt: false,
      claude: false,
    });
    assert.equal((await check(reader.access_token)).status, 401);
    await link("chatgpt", callback, "deny");
  },
);
