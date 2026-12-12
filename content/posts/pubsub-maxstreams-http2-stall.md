---
title: "20 × 5 = 100: how an HTTP/2 stream cap silently stalled our message queue"
description: "Twenty Pub/Sub subscriptions on one Node.js client used all 100 HTTP/2 streams on its gRPC connection and left none for acks. The SDK swallows the resulting errors, so the queue stalled with nothing in the logs."
date: "2026-08-08"
tags: ["Pub/Sub", "gRPC", "HTTP/2", "Node.js", "Debugging", "GCP"]
---

**TL;DR:** a `nodejs-pubsub` backlog climbed for hours with the ack rate near zero, no errors, no restarts and almost no CPU use. Twenty subscriptions with five `streamingPull` streams each made 100 concurrent streams, which is the limit for the single HTTP/2 connection behind one `PubSub` client. `acknowledge` and `modifyAckDeadline` are unary RPCs that each need a stream. They could not get one, waited 60 seconds and failed with `DEADLINE_EXCEEDED`, which `@google-cloud/pubsub` swallows by design. The fix was `streamingOptions: { maxStreams: 1 }`, and past about twenty subscriptions you also need more than one `PubSub` client. The backlog went from 1,820 to 0 in twenty minutes.

---

## Impact

StaySuitely sells hotel inventory across channels. A supplier, DerbySoft, pushes us ARI (availability, rates and inventory) over Pub/Sub, and we cache it in `derbysoft.derbysoftDailyRates`. Before a booking is confirmed, a LiveCheck against the supplier verifies that the quoted price is still the price they will honour.

On 26 July 2026, LiveCheck began failing with `no_match`: our price and the supplier's disagreed. The price-sync allowlist was current. The cache was between 30 minutes and four hours behind the supplier, so bookings were being quoted from stale rates.

The `derbysoft-ari` subscription had a backlog of about 1,800 messages, and its oldest unacked message was more than four hours old.

## Hypotheses eliminated

Each of the usual causes of a slow consumer was tested and ruled out with a measurement:

| Hypothesis | Evidence against |
|---|---|
| Pods restarting or OOM-killed | Zero restarts over an 80-minute observation window |
| Missing indexes | `IXSCAN`, `keysExamined: 1`, 36–62 ms server-side; both collections fully indexed |
| CPU saturation | 0.06 of 4 cores in use |
| Mongo pool contention from the scrapers | Pools are per-database; ARI and the scrapers do not share one |
| Atlas capacity | About 0.6 ops/sec against an M10 |
| Unusual message volume | Volume was normal |
| Redelivery amplification | Present, but only 1.3× |
| `enableMessageOrdering: true` without ordering keys | SDK 4.11 does not serialise by key on the subscriber side |
| libuv threadpool starvation | 64 concurrent `pbkdf2` calls left Mongo ping latency unchanged at 45 ms |

The logs contained no errors, exceptions or nacks, and there were no slow queries. The handlers were healthy and fast, which pointed away from the application and toward the transport.

One intervention moved the numbers the wrong way. Lowering subscriber flow control from `maxMessages: 500` to `50`, to test for over-buffering, cut the ack rate from 6.6/min to 0.6/min and grew the backlog from 583 to 900. It was reverted. The result makes sense in light of the root cause below: with acks failing, each flow-control slot stays occupied until its lease expires, so fewer slots means less throughput.

## The SDK swallows ack errors

`@google-cloud/pubsub` discards ack failures on purpose. In `Subscriber.ack()`:

```js
resultPromise.catch(() => {});
```

In `MessageQueue._flush()` the send failure is caught, with a comment saying that it *"should never surface an error to the user level."* The failure is emitted on a `'debug'` event instead. That event is documented on the `Subscription` class, but none of the getting-started samples use it. The canonical `listenForMessages.js` registers a listener for `'message'` only, without one for `'error'`.

When every ack on a subscription fails, there is therefore no error event, exception, nack or log line. The only visible sign is an ack rate near zero while messages keep redelivering.

`ackWithResponse()` does not change this. Without exactly-once delivery enabled it short-circuits to `ack()` and returns `Success` unconditionally.

Attaching the listener exposed the failure:

```ts
this.subscription.on('debug', (msg) => {
  this.logger.warn(`pubsub debug: ${msg.message ?? msg.error?.message}`);
});
```

```
Failed to "ack" for 1 message(s). Reason: 4 DEADLINE_EXCEEDED:
Deadline exceeded after 60.000s, remote_addr=74.125.132.95:443
```

There were 230 of these in six minutes, across six subscriptions:

| Subscription | Failures |
|---|---|
| `derbysoft-ari` | 102 |
| `hostex-reservation-synced-derbysoft` | 33 |
| `hostex-reservation-synced-order-lifecycle` | 32 |
| `hostex-reservation-synced-mews` | 29 |
| `hostex-reservation-synced-wait-accept` | 27 |
| `hostex-webhook-events-reservation-sync` | 7 |

These subscriptions feed unrelated parts of the system and share no handler code. Simultaneous, identical failures across all of them located the fault in what they do share: the Pub/Sub client and its connection.

## Root cause

The service uses a singleton Pub/Sub client, which is the standard recommendation:

```ts
let client: PubSub | null = null;

export function getPubSubClient(): PubSub {
  if (!client) {
    client = new PubSub({ projectId });
  }
  return client;
}
```

One `PubSub` client has one gRPC channel, and one gRPC channel has one HTTP/2 connection. HTTP/2 multiplexes streams over that connection up to a ceiling the server sets with `SETTINGS_MAX_CONCURRENT_STREAMS`. Google's default is 100.

Each subscription holds long-lived `streamingPull` streams, five by default. This service runs 20 consumers.

```
20 subscriptions × 5 streams = 100 streams
HTTP/2 concurrent stream limit = 100
```

`streamingPull` keeps its stream open to receive messages, so the inbound pulls occupied the entire connection permanently. `acknowledge` and `modifyAckDeadline` are unary RPCs, and each needs a stream of its own. With none free, they queued until the 60-second gRPC deadline and failed. This accounts for every symptom:

- `modifyAckDeadline` fails, so leases cannot be extended. Each message runs out its original ack deadline, expires and redelivers.
- `acknowledge` fails, so the ack rate drops to about zero and nothing leaves the subscription.
- The SDK swallows both failures, so nothing is logged.

Throughout the incident the service was pulling messages, running handlers and computing correct results. It could not report any of that back to Pub/Sub.

### Saturation begins below the cap

The failure does not require exactly 100 streams. Nineteen subscriptions hold 95, which leaves five streams for every ack and lease extension in the process. Under load most of those calls would miss their deadline, and the pipeline would degrade intermittently. That presents as flakiness, which is harder to diagnose than a full stall because retries mask it.

This service had exactly 20 consumers, so the stall was total and reproducible.

### Open question: publishing was unaffected

`publish` is also a unary RPC. In v4 the `PublisherClient` and `SubscriberClient` are built from the same `PubSub` instance with the same gRPC channel arguments, so they appear eligible to share the saturated connection. Publishing never stalled.

The most likely explanation is batching. A batch is one RPC, this service publishes far less than it consumes, and publish concurrency was probably low enough to obtain a stream whenever one was briefly released. This is unverified.

## The constraint is documented

The `Subscription` class reference states it directly:

> By default each `PubSub` instance can handle 100 open streams, with default options this translates to less than 20 Subscriptions per PubSub instance. If you wish to create more Subscriptions than that, you can either create multiple PubSub instances or lower the `options.streamingOptions.maxStreams` value on each Subscription object.

The same doc block says to attach the `'debug'` handler, and a few lines further down it suggests lowering `maxStreams` when redeliveries are excessive.

The constraint is documented in that one place and surfaced nowhere at runtime. It is absent from the quickstart and the sample code, and the client does not count streams, log a warning or expose a metric as the limit approaches. A limit that exists only in reference documentation will be discovered during an incident.

## History

This failure has been reported repeatedly since 2018.

[nodejs-pubsub#1705](https://github.com/googleapis/google-cloud-node/issues/7636) (April 2023, now tracked as `google-cloud-node#7636`) is titled *"Cannot listen to more than 20 subscriptions?"* The reporter spent two days on it and fixed it with `maxStreams: 3`. Their follow-up comment:

> I just found this, and changing the `maxStreams` to `3` have fixed it for me. However I will leave this open as the error that was reported back then is no longer being surfaced - making it hard to figure out!

A year later a maintainer concluded that 20 subscribers in one client is supported, but that it runs into gRPC's stream limit, which is "shared within one client (`PubSub` object)", and suggested splitting into several clients. The issue is still open, and the same symptoms were reported again in September 2025.

[#550](https://github.com/googleapis/nodejs-pubsub/issues/550) (March 2019) describes 23 subscriptions in a single process throwing `Failed to "acknowledge" for 6 message(s). Reason: 4 DEADLINE_EXCEEDED`, while pods holding one or two subscriptions were fine. Their monitoring showed `num_undelivered_messages` climbing while `pull_ack_message_operation_count` stayed at zero.

[#568](https://github.com/googleapis/nodejs-pubsub/issues/568) (April 2019) reports the same `DEADLINE_EXCEEDED` on both `acknowledge` and `modifyAckDeadline`, arriving in bursts.

[#240](https://github.com/googleapis/nodejs-pubsub/issues/240) (September 2018) marks the origin. Up to v0.18.0, acks were sent back on the `streamingPull` stream itself. v0.19.0 moved them to standalone unary `Acknowledge` RPCs, and the reporter saw "StreamingPull Acknowledge Requests" disappear from their dashboard while `DEADLINE_EXCEEDED` appeared. The reporter in #550 later confirmed that their 23 subscriptions had worked on 0.18.0.

Since that change, acks compete with pulls for streams, and the library's defaults exhaust the connection at twenty subscriptions.

Observability has also regressed over the same period. In 2018 the failure raised a visible error. Today it is caught and re-emitted on the `'debug'` event, which most applications do not subscribe to.

## Remediation

```ts
this.subscription = this.pubsub.subscription(this.subscriptionName, {
  flowControl: this.flowControlOptions,
  ackDeadline: this.ackDeadlineSeconds,
  streamingOptions: { maxStreams: 1 },
});
```

With one stream per subscription, the service holds 20 streams and leaves 80 for unary RPCs.

There is no throughput cost at this scale. A single `streamingPull` stream handles thousands of messages per second, and this workload peaks around 300 per minute.

### Limits of this fix

`maxStreams: 1` raises the number of subscriptions that fit on one connection by a factor of five. The ceiling still applies at a higher subscription count.

The durable fix is more channels: several `PubSub` instances, or a deployment split so that fewer subscriptions share a process. Both the documentation and the maintainer in #7636 recommend this.

In Node, creating a second `PubSub` instance does not guarantee a second connection. `grpc-js` resolves subchannels through a process-global pool unless you opt out (`grpc.use_local_subchannel_pool` is off by default), and its own comment says "subchannels with the exact same parameters will be reused". A subchannel is one HTTP/2 connection, so two identical `new PubSub({ projectId })` objects can share one connection and one 100-stream ceiling. Give the instances different channel arguments, or set `'grpc.use_local_subchannel_pool': 1`.

The client libraries differ on this point:

- Java's `Subscriber` gives its channel provider a pool sized to `parallelPullCount` and pins each stream to a channel with `setChannelAffinity(i)`. The default parallel pull count is 1, so twenty subscribers get twenty subscribers' worth of channels.
- Go's `pubsub.NewClient` dials with `option.WithGRPCConnectionPool(min(GOMAXPROCS, 4))`, which the source comment describes as "create multiple connections to increase throughput".
- Node uses one channel for everything.

## Result

The backlog cleared within twenty minutes of the deploy and stayed at zero for the following 21 hours:

```
20:43   backlog 1820   oldest 239 min
21:03   backlog 1852   oldest 259 min
21:13   backlog 1376   oldest 263 min   <- deploying
21:23   backlog    0   oldest   0 min
```

`DEADLINE_EXCEEDED` went from 230 in six minutes to zero while the service processed 1,433 messages in the same window, so the measurement was taken under load. The settled ack rate was 100% (468 acked of 468 sent), against an 11% baseline. The sent count dropped as well, because redeliveries stopped.

## Reinterpreting the ack deadline data

Before the root cause was known, the client ack deadline, previously unset, was A/B tested:

| `ackDeadline` | acked | sent | ack rate |
|---|---|---|---|
| unset (~10 s) | 1,195 | 10,673 | 11% |
| **300 s** | 2,656 | 9,782 | **27%** |
| 600 s | 315 | 9,749 | 3% |

The unset case was poor for a separate reason. The SDK's adaptive default stays near 10 seconds because its histogram only records *successful* acks. With acks failing, the deadline never grew.

The 600 s result is the informative one. A longer deadline performed far worse than 300 s, which is the opposite of what a slow-handler model predicts. Stream exhaustion explains it: with `modifyAckDeadline` blocked, the initial lease is the only lease a message gets. Doubling it does not buy a retry. It holds a flow-control slot twice as long, and a slot only frees on ack or nack.

The 600 s row has only 315 acks in its window, so it supports the direction of the effect, not its magnitude. The direction held for the whole observation period.

A setting that degrades when moved in the conservative direction is evidence that the working model of the system is wrong. This table was the strongest early signal in the data.

## Recommendations

**Budget streams at startup.** The runtime does not do it, so do it where consumers are registered:

```ts
const DEFAULT_MAX_STREAMS = 5;
const HTTP2_STREAM_LIMIT = 100;

const budget = subscriptions.reduce(
  (n, s) => n + (s.streamingOptions?.maxStreams ?? DEFAULT_MAX_STREAMS),
  0,
);

if (budget > 60) {
  logger.error(
    `gRPC stream budget ${budget}/${HTTP2_STREAM_LIMIT} on one PubSub client — ` +
      `lower maxStreams or split across PubSub instances`,
  );
}
```

The threshold is 60 so that the warning fires while unary RPCs still have headroom.

**Attach the `'debug'` listener in every service.** It is one line, and it turns this failure into a log full of `Failed to "ack" ... DEADLINE_EXCEEDED`.

**Alert on ack rate.** `subscription/num_undelivered_messages` and `oldest_unacked_message_age` both count leased-but-unacked messages, so a longer `ackDeadline` inflates them on a healthy system, and a stuck system is hard to tell from a busy one. Build the alert on `subscription/ack_message_count` against `subscription/sent_message_count`, which measures work leaving the system.

**Apply the same budget to other multiplexed clients.** Spanner, Bigtable, Firestore and internal gRPC services all multiplex over a connection with a stream ceiling. Concurrency per client multiplied by the number of clients should be checked against that ceiling.

**Audit how critical libraries handle their own failures.** The error that explained this incident was emitted only on an event the service did not subscribe to.
