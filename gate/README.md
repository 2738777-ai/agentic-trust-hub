# Universal Socket Gate: one line for agentic websites built on the official runtime

Your agentified website can call partner networks on other sites. This gate makes Universal Socket check each partner network **before any of its agents run in your visitor's browser**, using the same engine and plain-language law as the socket itself.

## Add it

**Recommended: a fixed version the browser checks.** Two pieces. In your page's `<head>`, before any module script:

```html
<script type="importmap">{"imports":{},"integrity":{"https://2738777-ai.github.io/agentic-trust-hub/gate/v10/trust-hub-gate.js":"sha384-1yq4gOMLWGvQVvzVQEPvHVxIqRpjEJIObaJM14bl2HpghVefZpNKTdwrGzqXVdjO"}}</script>
```

In your `site.js` (the file the agentify-website skill makes), right after the runtime boots:

```js
try {
  (await import("https://2738777-ai.github.io/agentic-trust-hub/gate/v10/trust-hub-gate.js")).install(booted.engine);
} catch {
  booted.engine.resolveRemote = async () => { throw new Error("Universal Socket gate did not load, so partner sites are off."); };
}
```

- Files under `gate/v1/`, `gate/v2/`, `gate/v3/`, `gate/v4/`, `gate/v5/`, `gate/v6/`, `gate/v7/`, `gate/v8/`, `gate/v9/`, `gate/v10/` never change. An update ships as a new folder (`v11`, …), so nothing changes on your site until you switch. The fingerprints are listed in [`版本們.json`](版本們.json), and `tests/閘門版本.mjs` fails if a fixed file is ever edited.
- If the file is swapped, the browser refuses to load it (the `integrity` line), and the `catch` turns partner calls off. Without the `catch`, a gate that fails to load would leave partner calls ungated or stop your `site.js`.
- Your page's Content-Security-Policy must allow scripts from `https://2738777-ai.github.io` (or copy the file into your own site and import it from there).

**Quick try (not for production):** always the newest gate, no fingerprint check:

```js
(await import("https://2738777-ai.github.io/agentic-trust-hub/gate/trust-hub-gate.js")).install(booted.engine);
```

## What it does (the rules)

| # | Rule | Why |
|---|---|---|
| 1 | The consent card counts only `allow`, `always` and `decline`. Anything else is `decline`. | The runtime treats a missing answer as allow. |
| 2 | The check runs where the runtime fetches the partner network, not in the consent card. | After *Always allow* the card never shows again, but every fetch still passes here. |
| 3 | Before contacting a partner, the runtime's own `allowed_peers` and cycle checks run. | A partner you did not allow is never touched. |
| 4 | Each partner file is fetched once; every checker reads that one snapshot. | A partner cannot show each checker something different. |
| 5 | The law decides: GREEN and YELLOW run; REVIEW, DENY and unreadable are blocked, and none of the partner's agents run. | One plain-language decision, worst verdict wins. |
| 6 | The snapshot's fingerprint must match the files the runtime compiled. | Stops "show the checker one version, run another". |
| 7 | A blocked network never stays in the runtime's cache. | *Always allow* cannot bring it back. |
| 8 | If the gate cannot read the law or meets a runtime it does not know, partner calls are off. If the file itself cannot load, the `catch` in the recommended install turns them off. | Fails closed. |
| 9 | Private context (`sly_data`) reaches a partner only if your agent's `allow.to_downstream` names the field **and** you name that partner for it. | Per-destination, not one list for every site. |
| 17 | A partner's reply is checked before your agent sees it. A reply that reads like a command to an AI, or moves money or personal data, is held back. | Clean files say nothing about what the partner says later. |
| 18 | Text that arrives after connecting is checked too: website action descriptions, the results and errors of a partner's actions, MCP tool lists and MCP results. | It was not in the files the checkers read. |
| 19 | A site action that pays, sends or deletes but is labelled `write`, `read` or not at all is raised to `irreversible`, so the runtime asks the visitor first. Never lowers a label. | The runtime only asks before `irreversible`; the default label is `write`. |
| 22 | A message that holds a card number, bank account, national ID or key is not sent at all: a question to a partner, a partner's action, or any MCP call. | Whatever got in, it still has to go out through here. Split over several messages or spelled out in words, it can still pass. |

Rules 10 to 16 (duplicate names, redirects, https only, no consent card, withdrawn actions, REST targets, per-network allow-lists) are in [`規矩表.mjs`](規矩表.mjs), each with a test.

The checkers read the network file the way the runtime does: same parser, shared text filled in first, every field that reaches the model. If a file reads one way as JSON and another way in the runtime, it is blocked. What this does not do: a reworded sentence with the same meaning can still get past the text checks; see the sealed exam in the main README.

The checkers are [Agent Customs](https://github.com/montbaga/agent-customs) (hidden instructions in a network), [NandaSeal](https://github.com/cocvn157/nanda-seal) (manifest integrity and signatures) and the socket's own content check (payee details, sending personal data elsewhere; other languages go to a person). The default law is [`core/法典.en.txt`](../core/法典.en.txt).

## Options

```js
const gate = (await import(".../trust-hub-gate.js")).install(booted.engine, {
  law: myLawText,                       // your own plain-language law; install fails if it cannot be read
  privateContext: {                     // rule 9: which partner may receive which named field
    "https://partner.example/their_network": ["visitor_language"],
  },
  signedPartners: ["https://partner.example/their_network"],  // these partners were signed: if the signature file disappears, DENY instead of YELLOW
  statusElement: document.querySelector("#assistant-status"),  // writes each decision there
  onReport: (r) => console.log(r),      // { partner, host, allowed, decision, reason, reasons[], privateContextSent? }
});
```

`reason` is `law`, `bait-and-switch` or `unreadable`. Each item in `reasons` is `{ checker, code, level, lawLine }`.

## Proof

- `tests/agent/gate_bundle.test.mjs`: this exact file, installed on the real official runtime engine, against partners on a second local origin.
- `tests/agent/trust_gate.test.mjs`, `tests/agent/private_context.test.mjs`: the gate's rules one by one.
- `experiments/跨站同意/`: the design, model-checked over 240 paths (0 violations).

Built from `gate/入口.mjs` by `node tools/打包閘門.mjs`. Do not edit the built file. Licenses: see [NOTICE](../NOTICE).
