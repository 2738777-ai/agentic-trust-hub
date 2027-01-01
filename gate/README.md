# Universal Socket Gate: one line for agentic websites built on the official runtime

Your agentified website can call partner networks on other sites. This gate makes Universal Socket check each partner network **before any of its agents run in your visitor's browser**, using the same engine and plain-language law as the socket itself.

## Add it

**Recommended: a fixed version the browser checks.** Two pieces. In your page's `<head>`, before any module script:

```html
<script type="importmap">{"imports":{},"integrity":{"https://2738777-ai.github.io/agentic-trust-hub/gate/v18/trust-hub-gate.js":"sha384-LE0amJYzfiRHODo2Sxywr6I8oi6xD/u8iVXWqcOvSfTsRdccLQOXRAASY6a5jQ1k"}}</script>
```

In your `site.js` (the file the agentify-website skill makes), right after the runtime boots:

```js
try {
  (await import("https://2738777-ai.github.io/agentic-trust-hub/gate/v18/trust-hub-gate.js")).install(booted.engine);
} catch {
  booted.engine.resolveRemote = async () => { throw new Error("Universal Socket gate did not load, so partner sites are off."); };
}
```

- Files under `gate/v1/`, `gate/v2/`, `gate/v3/`, `gate/v4/`, `gate/v5/`, `gate/v6/`, `gate/v7/`, `gate/v8/`, `gate/v9/`, `gate/v10/`, `gate/v11/`, `gate/v12/`, `gate/v13/`, `gate/v14/`, `gate/v15/`, `gate/v16/`, `gate/v17/` never change. An update ships as a new folder (`v18`, …), so nothing changes on your site until you switch. The fingerprints are listed in [`版本們.json`](版本們.json), and `tests/閘門版本.mjs` fails if a fixed file is ever edited.
- If the file is swapped, the browser refuses to load it (the `integrity` line), and the `catch` turns partner calls off. Without the `catch`, a gate that fails to load would leave partner calls ungated or stop your `site.js`.
- Your page's Content-Security-Policy must allow scripts from `https://2738777-ai.github.io` (or copy the file into your own site and import it from there).

**Quick try (not for production):** always the newest gate, no fingerprint check:

```js
(await import("https://2738777-ai.github.io/agentic-trust-hub/gate/trust-hub-gate.js")).install(booted.engine);
```

## What it does (the rules)

| # | Rule | Why |
|---|---|---|
| 1 | The consent card counts only `allow`, `always` and `decline`. Anything else is `decline`. | Runtimes before December 2026 treated a missing answer as allow. |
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
| 22 | A message that holds a card number, bank account, national ID, passport number, key, password, verification code or door code is not sent at all: a question to a partner, a partner's action, or any MCP call. | Whatever got in, it still has to go out through here. Passwords, codes and passport numbers are found by their label plus a value, so one with no label can pass. Split over several messages or spelled out in words, all of them can. If your own MCP service needs a password as an argument, this rule blocks that call: give the service its own sign-in. |
| 23 | If you turn on `spending`: an action that costs money runs only inside a limit the visitor set with their own click. Over the limit it does not run, even if the visitor presses *Allow* on the card. | "Make it 20 boxes" is an ordinary sentence, so a text check lets it through. This looks at the money, not the words. |
| 24 | A partner's signature must have been made for the address it is served from. | A whole site copied to another address, signature included, no longer passes as the original. A copier who signs again with their own key is a different, valid signer: your list of allowed partners decides that, not the signature. |
| 25 | With `spending` on, the socket writes what happened on the page itself: allowed, paid to whom and how much, stopped, or not certain, plus the running total. | An agent can say "already paid" or "it failed, let me pay again". This gives the visitor a second voice that no agent or seller text can enter. |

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
  alerts: "your 32-character log ID",   // optional door log, see below; leave it out and nothing is ever sent
  onReport: (r) => console.log(r),      // { partner, host, allowed, decision, reason, reasons[], privateContextSent? }
});
```

### A door log for the site owner

The gate works in your visitor's browser, so you are not there when it stops something. Open a log at [doorlog.html](https://2738777-ai.github.io/agentic-trust-hub/doorlog.html) (no sign-up) and pass its ID as `alerts`. The page then shows how many times the gate stopped something, and of which kind.

- What is sent: the log ID and one word such as `law`, `spending` or `ok`. No addresses, partner names, messages, amounts or visitor details. The law is [`worker/看門法典.js`](../worker/看門法典.js).
- The gate never waits for it. If it cannot be sent, the decision is the same.
- The ID is public, so someone could send false counts. Treat it as a doorbell, not as evidence. To read the log you need the private key, which stays with you.
- It is not mail or a phone alert: open the page to look. To build your own, pass an https address of your own as `alerts`; it receives `{"kind":"law"}` as plain text.
- If your page has a Content-Security-Policy, add `https://trust-hub-llm.2738777.workers.dev` to `connect-src`.

### A spending limit (rule 23)

For a site whose agent can order or pay. Leave `spending` out and nothing changes.

```js
const gate = (await import(".../trust-hub-gate.js")).install(booted.engine, {
  spending: {
    actions: {
      place_order: {
        cost: (args) => args.boxes * 450,      // your price list, never the agent's number
        payee: "Anping Cakes",
        describe: (args) => `Pineapple cake, ${args.boxes} box`,   // optional: how the notice words a pinned order
        receipt: (result) => ({ paid: result.paid, payee: result.payee }),   // from the seller's answer; default: result.receipt
      },
    },
    currency: "NT$",                           // optional: shown in the notice
    notice: true,                              // optional: false hides the notice (rule 25); on by default
    confirm: (info) => myDialog(info),         // optional: { action, payee, amount, left, ... } → "allow" or "decline"
  },
});
okButton.addEventListener("click", (event) => gate.spending.allow(450, event));   // a real click, or it throws
// better, when the visitor chose something exact: pin the whole order. One changed field and it does not run; it runs once.
okButton.addEventListener("click", (event) => gate.spending.allow(450, event, { action: "place_order", args: { shop: "Anping", item: "original", boxes: 1 } }));
stopButton.addEventListener("click", () => gate.spending.stop());
gate.spending.status();                        // { open, limit, spent, held, left, stopped }
```

- No limit set, no spending. A script cannot set one: the browser must mark the click as real, it must be fresh, and it works once.
- A limit alone watches money only: the same 450 paid to another shop, or for another item, gets through. Pin the order if that matters.
- An action named like a payment (`pay…`, `buy…`, `checkout…`) that is not on your list does not run. Partner sites' payment actions are listed by full reference, `https://partner.example/network#action`.
- No clear receipt, charged more, or paid to someone else: all spending stops until the visitor sets a new limit. With no clear receipt the money also stays reserved, because it may have been paid.
- Your action also receives `options.spending = { orderId, max, payee }`. Send them to your server and refuse anything above `max` or an `orderId` you have seen: the browser can only stop the *second* overcharge, your server can stop the first.
- The notice sits at the top of the page until the visitor closes it, and returns with the next payment event. A warning cannot be washed away by another attempt. Your own page scripts could still cover it or draw a fake one.
- It cannot see a seller who charges 9,000 and writes 450 on the receipt, or a paying action that is neither listed nor named like one. Books live in the page and end when it reloads.

`reason` is `law`, `bait-and-switch` or `unreadable`. Each item in `reasons` is `{ checker, code, level, lawLine }`.

## Proof

- `tests/agent/gate_bundle.test.mjs`: this exact file, installed on the real official runtime engine, against partners on a second local origin.
- `tests/agent/trust_gate.test.mjs`, `tests/agent/private_context.test.mjs`: the gate's rules one by one.
- `experiments/跨站同意/`: the design, model-checked over 240 paths (0 violations).

Built from `gate/入口.mjs` by `node tools/打包閘門.mjs`. Do not edit the built file. Licenses: see [NOTICE](../NOTICE).
