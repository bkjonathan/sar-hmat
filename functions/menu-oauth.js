import { createHash, randomBytes } from "node:crypto";
import {
  InvalidGrantError,
  InvalidRequestError,
  InvalidScopeError,
  InvalidTokenError,
} from "@modelcontextprotocol/sdk/server/auth/errors.js";
import { mcpAuthRouter } from "@modelcontextprotocol/sdk/server/auth/router.js";
import express from "express";
import { getAuth } from "firebase-admin/auth";
import { Timestamp } from "firebase-admin/firestore";
import { handleToolRequest, menuTools } from "./menu-mcp.js";
import { accountRef, deletionRef, menuDatabase } from "./weekly-menu.js";

const menuScopes = ["menu:read", "templates:read", "menu:write"];
const minute = 60000;
const handles = () => randomBytes(32).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const lifetime = (ms) => Timestamp.fromMillis(Date.now() + ms);
const live = (record) => record && record.expiresAt.toMillis() > Date.now();
const validHandle = (value) =>
  typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
const tokenRecord = (value) =>
  menuDatabase().collection("menuOAuthTokens").doc(hash(value));
const pendingRecord = (value) =>
  menuDatabase().collection("menuOAuthRequests").doc(hash(value));
const menuClients = ["chatgpt", "claude"];
const connection = (uid, clientId) =>
  menuDatabase()
    .collection("oauthGrants")
    .doc(hash(JSON.stringify([uid, clientId])));
const legacyConnection = (uid, clientId) =>
  accountRef(uid).collection("menuConnections").doc(clientId);

async function readGrant(tx, uid, clientId) {
  const ref = connection(uid, clientId);
  const legacyRef = legacyConnection(uid, clientId);
  const [current, legacy, deletion] = await tx.getAll(
    ref,
    legacyRef,
    deletionRef(uid),
  );
  if (deletion.exists) return undefined;
  // Never replace a newer grant with an older grant or revive a revoked grant.
  const old = legacy.data();
  if (legacy.exists) tx.delete(legacyRef);
  if (current.exists) return current.data();
  if (old?.uid !== uid || old.clientId !== clientId || !live(old))
    return undefined;
  tx.set(ref, old);
  return old;
}

export function migrateMenuConnection(legacyRef) {
  const uid = legacyRef.parent.parent.id;
  if (!menuClients.includes(legacyRef.id)) return legacyRef.delete();
  return menuDatabase().runTransaction((tx) =>
    readGrant(tx, uid, legacyRef.id),
  );
}

export async function menuConnectionStatus(uid) {
  const states = await Promise.all(
    menuClients.map(async (clientId) => {
      const grant = await menuDatabase().runTransaction((tx) =>
        readGrant(tx, uid, clientId),
      );
      return [clientId, Boolean(live(grant))];
    }),
  );
  return Object.fromEntries(states);
}

function registeredClients(config) {
  const clients = new Map();
  for (const [id, name, callback] of [
    ["chatgpt", "ChatGPT", config.chatgpt],
    ["claude", "Claude", config.claude],
  ]) {
    if (!callback) continue;
    const url = new URL(callback);
    if (url.protocol !== "https:" || url.hash || url.username || url.password)
      throw new Error("Invalid menu connector callback.");
    clients.set(id, {
      client_id: id,
      client_name: name,
      redirect_uris: [url.href],
      token_endpoint_auth_method: "none",
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
    });
  }
  return clients;
}

function requestedScopes(requested, supported) {
  const scopes = [...new Set(requested?.length ? requested : supported)];
  if (scopes.some((scope) => !supported.includes(scope)))
    throw new InvalidScopeError("Unsupported menu permission.");
  return scopes;
}

function credentials(tx, grant, ref) {
  const access = handles();
  const refresh = handles();
  const binding = {
    uid: grant.uid,
    clientId: grant.clientId,
    version: grant.version,
    scopes: grant.scopes,
    resource: grant.resource,
  };
  tx.create(tokenRecord(access), {
    ...binding,
    kind: "access",
    expiresAt: lifetime(30 * minute),
  });
  tx.create(tokenRecord(refresh), {
    ...binding,
    kind: "refresh",
    expiresAt: grant.expiresAt,
  });
  tx.update(ref, { refreshHash: hash(refresh) });
  return {
    access_token: access,
    refresh_token: refresh,
    expires_in: 1800,
    token_type: "Bearer",
    scope: grant.scopes.join(" "),
  };
}

function requireBinding(record, kind, client, resource) {
  if (
    !live(record) ||
    record.kind !== kind ||
    record.clientId !== client.client_id ||
    (resource && resource.href !== record.resource)
  )
    throw new InvalidGrantError("The grant is unavailable.");
}

function oauthProvider(origin, clients, writesEnabled) {
  const resource = new URL("/mcp", origin).href;
  const supported = menuScopes.filter(
    (s) => writesEnabled || s !== "menu:write",
  );
  return {
    clientsStore: { getClient: async (id) => clients.get(id) },
    async authorize(client, params, res) {
      if (params.resource && params.resource.href !== resource)
        throw new InvalidRequestError("Unexpected resource.");
      if (
        !validHandle(params.codeChallenge) ||
        (params.state?.length ?? 0) > 2048
      )
        throw new InvalidRequestError("Invalid authorization request.");
      const scopes = requestedScopes(params.scopes, supported);
      const ticket = handles(),
        browser = handles();
      await pendingRecord(ticket).create({
        clientId: client.client_id,
        scopes,
        resource,
        challenge: params.codeChallenge,
        redirect: params.redirectUri,
        state: params.state ?? "",
        browserHash: hash(browser),
        expiresAt: lifetime(10 * minute),
      });
      // Hosting forwards Set-Cookie only on responses marked private.
      res.set("Cache-Control", "private, no-store");
      res.cookie("__session", browser, {
        httpOnly: true,
        sameSite: "lax",
        secure: origin.protocol === "https:",
        path: "/menu-consent",
        maxAge: 10 * minute,
      });
      res.redirect(303, new URL(`/#connect-menu/${ticket}`, origin).href);
    },
    async challengeForAuthorizationCode(client, code) {
      if (!validHandle(code)) throw new InvalidGrantError();
      const record = (await tokenRecord(code).get()).data();
      requireBinding(record, "code", client);
      return record.challenge;
    },
    async exchangeAuthorizationCode(
      client,
      code,
      _verifier,
      redirect,
      requestedResource,
    ) {
      if (!validHandle(code)) throw new InvalidGrantError();
      return menuDatabase().runTransaction(async (tx) => {
        const ref = tokenRecord(code);
        const record = (await tx.get(ref)).data();
        requireBinding(record, "code", client, requestedResource);
        if (redirect !== record.redirect || record.resource !== resource)
          throw new InvalidGrantError();
        const grantRef = connection(record.uid, record.clientId);
        const grant = await readGrant(tx, record.uid, record.clientId);
        if (!live(grant) || grant.version !== record.version)
          throw new InvalidGrantError();
        tx.delete(ref);
        return credentials(tx, grant, grantRef);
      });
    },
    async exchangeRefreshToken(client, refresh, scopes, requestedResource) {
      if (!validHandle(refresh)) throw new InvalidGrantError();
      const result = await menuDatabase().runTransaction(async (tx) => {
        const record = (await tx.get(tokenRecord(refresh))).data();
        requireBinding(record, "refresh", client, requestedResource);
        const ref = connection(record.uid, record.clientId);
        const grant = await readGrant(tx, record.uid, record.clientId);
        if (
          !live(grant) ||
          grant.version !== record.version ||
          grant.resource !== resource
        )
          throw new InvalidGrantError();
        if (grant.refreshHash !== hash(refresh)) {
          tx.delete(ref);
          return null;
        }
        const allowed = requestedScopes(scopes, record.scopes);
        return credentials(tx, { ...grant, scopes: allowed }, ref);
      });
      if (!result) throw new InvalidGrantError();
      return result;
    },
    async verifyAccessToken(token) {
      if (!validHandle(token)) throw new InvalidTokenError();
      const record = (await tokenRecord(token).get()).data();
      if (
        !live(record) ||
        record.kind !== "access" ||
        record.resource !== resource ||
        !clients.has(record.clientId)
      )
        throw new InvalidTokenError();
      const grant = await menuDatabase().runTransaction((tx) =>
        readGrant(tx, record.uid, record.clientId),
      );
      if (!live(grant) || grant.version !== record.version)
        throw new InvalidTokenError();
      let user;
      try {
        user = await getAuth().getUser(grant.uid);
      } catch (error) {
        if (error.code === "auth/user-not-found") throw new InvalidTokenError();
        throw error;
      }
      if (
        user.disabled ||
        Date.parse(user.tokensValidAfterTime) > grant.authTime * 1000
      )
        throw new InvalidTokenError();
      return { uid: record.uid, permissions: record.scopes };
    },
    async revokeToken(client, { token }) {
      if (!validHandle(token)) return;
      await menuDatabase().runTransaction(async (tx) => {
        const record = (await tx.get(tokenRecord(token))).data();
        if (
          !record ||
          record.clientId !== client.client_id ||
          !["access", "refresh"].includes(record.kind)
        )
          return;
        const ref = connection(record.uid, record.clientId);
        if (
          (await readGrant(tx, record.uid, record.clientId))?.version ===
          record.version
        )
          tx.delete(ref);
      });
    },
  };
}

// The browser supplies its Firebase ID token, while Hosting forwards the HttpOnly
// __session cookie that binds this browser to the original authorization request.
async function consent(req, res, origin, clients) {
  if (req.get("origin") !== origin.origin || !req.is("application/json"))
    return res.sendStatus(403);
  const { ticket, decision } = req.body ?? {};
  const cookie = /(?:^|;\s*)__session=([A-Za-z0-9_-]{43})(?:;|$)/.exec(
    req.get("cookie") ?? "",
  )?.[1];
  if (
    !validHandle(ticket) ||
    !cookie ||
    !["view", "allow", "read", "deny"].includes(decision)
  )
    return res.sendStatus(400);
  const bearer = /^Bearer (\S+)$/.exec(req.get("authorization") ?? "")?.[1];
  if (!bearer) return res.sendStatus(401);
  let user;
  try {
    menuDatabase();
    user = await getAuth().verifyIdToken(bearer, true);
  } catch {
    return res.sendStatus(401);
  }
  const result = await menuDatabase().runTransaction(async (tx) => {
    const ref = pendingRecord(ticket);
    const [ticketSnap, deletion] = await tx.getAll(ref, deletionRef(user.uid));
    if (deletion.exists) return null;
    const request = ticketSnap.data();
    const client = clients.get(request?.clientId);
    if (
      !live(request) ||
      request.browserHash !== hash(cookie) ||
      !client ||
      !client.redirect_uris.includes(request.redirect)
    )
      return null;
    if (decision === "view")
      return { client: client.client_name, scopes: request.scopes };
    const redirect = new URL(request.redirect);
    redirect.searchParams.set("iss", origin.href);
    if (request.state) redirect.searchParams.set("state", request.state);
    tx.delete(ref);
    if (decision === "deny") {
      redirect.searchParams.set("error", "access_denied");
    } else {
      const scopes = request.scopes.filter(
        (s) => decision !== "read" || s !== "menu:write",
      );
      if (!scopes.length) return null;
      const code = handles();
      const grant = {
        uid: user.uid,
        authTime: user.auth_time,
        clientId: request.clientId,
        version: handles(),
        resource: request.resource,
        scopes,
      };
      tx.delete(legacyConnection(user.uid, request.clientId));
      tx.set(connection(user.uid, request.clientId), {
        ...grant,
        expiresAt: lifetime(30 * 24 * 60 * minute),
      });
      tx.create(tokenRecord(code), {
        ...grant,
        kind: "code",
        challenge: request.challenge,
        redirect: request.redirect,
        expiresAt: lifetime(2 * minute),
      });
      redirect.searchParams.set("code", code);
    }
    return { redirect: redirect.href };
  });
  if (!result)
    return res.status(410).send("Restart the connection from your chat.");
  if (result.redirect) res.clearCookie("__session", { path: "/menu-consent" });
  return res.json(result);
}

export function connectorApp(config) {
  const app = express();
  app.disable("x-powered-by");
  app.use((_req, res, next) => {
    res.set({
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    });
    next();
  });
  const clients = registeredClients(config);
  if (!config.origin || !clients.size) {
    app.use((_req, res) =>
      res.status(503).send("Menu connector has not been configured."),
    );
    return app;
  }
  const origin = new URL(config.origin);
  if (
    origin.pathname !== "/" ||
    origin.username ||
    origin.password ||
    origin.search ||
    origin.hash ||
    (origin.protocol !== "https:" &&
      !(
        origin.protocol === "http:" &&
        process.env.FUNCTIONS_EMULATOR === "true" &&
        ["127.0.0.1", "localhost"].includes(origin.hostname)
      ))
  )
    throw new Error("Invalid menu connector origin.");
  const resource = new URL("/mcp", origin);
  const provider = oauthProvider(origin, clients, config.writes);
  const supported = menuScopes.filter(
    (s) => config.writes || s !== "menu:write",
  );
  app.use(
    mcpAuthRouter({
      provider,
      issuerUrl: origin,
      resourceServerUrl: resource,
      scopesSupported: supported,
    }),
  );
  app.post("/menu-consent", express.json({ limit: "8kb" }), (req, res) =>
    consent(req, res, origin, clients),
  );
  app.all("/mcp", async (req, res) => {
    if (req.get("origin") && req.get("origin") !== origin.origin)
      return res.sendStatus(403);
    const token = /^Bearer (\S+)$/i.exec(req.get("authorization") ?? "")?.[1];
    let identity;
    try {
      identity = await provider.verifyAccessToken(token);
    } catch (e) {
      if (!(e instanceof InvalidTokenError)) return res.sendStatus(503);
      return res
        .set(
          "WWW-Authenticate",
          `Bearer resource_metadata="${origin.origin}/.well-known/oauth-protected-resource/mcp"`,
        )
        .sendStatus(401);
    }
    if (req.method !== "POST") return res.set("Allow", "POST").sendStatus(405);
    await handleToolRequest(menuTools(identity, config.writes), req, res);
  });
  return app;
}

export async function disconnectMenu(uid, clientId) {
  if (!menuClients.includes(clientId)) throw new InvalidRequestError();
  const batch = menuDatabase().batch();
  batch.delete(connection(uid, clientId));
  batch.delete(legacyConnection(uid, clientId));
  await batch.commit();
  return { disconnected: true };
}
