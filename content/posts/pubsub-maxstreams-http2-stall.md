---
title: "20 × 5 = 100: how an HTTP/2 stream cap silently stalled our message queue"
description: "Our hotel inventory cache ran four hours behind the supplier. The cause was 20 Pub/Sub subscriptions using all 100 HTTP/2 streams on one gRPC connection, which left none for acks."
date: "2026-08-08"
tags: ["Pub/Sub", "gRPC", "HTTP/2", "Node.js", "Debugging", "GCP"]
---

**TL;DR:** a `nodejs-pubsub` backlog climbed for hours with the ack rate near zero, no errors, no restarts and almost no CPU use. Twenty subscriptions with five `streamingPull` streams each made 100 concurrent streams, which is the limit for the single HTTP/2 connection behind one `PubSub` client. `acknowledge` and `modifyAckDeadline` are unary RPCs that each need a stream. They could not get one, waited 60 seconds and failed with `DEADLINE_EXCEEDED`, which `@google-cloud/pubsub` swallows by design. The fix was `streamingOptions: { maxStreams: 1 }`, and past about twenty subscriptions you also need more than one `PubSub` client. The backlog went from 1,820 to 0 in twenty minutes.

---

On 26 July 2026 an alert fired that I first read as a pricing bug.

StaySuitely sells hotel inventory across channels. A supplier called DerbySoft pushes us ARI (availability, rates and inventory) and we cache it in `derbysoft.derbysoftDailyRates`. Before a booking is confirmed we run a LiveCheck against the supplier to make sure the price we quoted is still the price they will honour. That night LiveCheck kept failing with `no_match`, meaning our price and theirs disagreed.

My first guess was a stale price-sync allowlist. The allowlist was fine. The cache was stale, between 30 minutes and four hours behind the supplier, so we were quoting old prices.

A stale cache means a Pub/Sub backlog, so I looked at Pub/Sub next.

## What I ruled out

The `derbysoft-ari` subscription had a backlog of about 1,800 messages, and the oldest unacked message was more than four hours old. I checked the usual causes, and none of them held up:

- **Pod restarts:** zero in the 80 minutes I watched, and no OOM kills.
- **Missing indexes:** queries used `IXSCAN` with `keysExamined: 1` and took 36–62 ms server-side. Both collections were fully indexed.
- **CPU:** 0.06 of 4 cores.
- **Mongo pool contention from the scrapers:** pools are per-database, and ARI and the scrapers don't share one.
- **Atlas capacity:** about 0.6 ops/sec against an M10.
- **Message volume:** normal.
- **Redelivery amplification:** present, but only 1.3×.
- **`enableMessageOrdering: true` with no ordering keys:** an odd config, but SDK 4.11 doesn't serialise by key on the subscriber side.
- **libuv threadpool starvation:** I ran 64 concurrent `pbkdf2` calls to try to starve it, and Mongo ping latency stayed at 45 ms.

The logs had no errors, exceptions or nacks, and there were no slow queries.

I also made it worse along the way. I thought we were over-buffering, so I dropped subscriber flow control from `maxMessages: 500` to `50`. The ack rate fell from 6.6/min to 0.6/min and the backlog grew from 583 to 900. I reverted it.

## The library swallows ack errors

Nothing showed up because `@google-cloud/pubsub` swallows ack failures on purpose. In `Subscriber.ack()`:

```js
resultPromise.catch(() => {});
```

In `MessageQueue._flush()` the send failure is caught, with a comment saying that it *"should never surface an error to the user level."* The failure is emitted on a `'debug'` event instead. That event is documented on the `Subscription` class, but none of the getting-started samples use it. The canonical `listenForMessages.js` registers a listener for `'message'` only, without one for `'error'`.

So when every ack on a subscription fails, there is no error event, exception, nack or log line. The only visible sign is an ack rate near zero while messages keep redelivering.

`ackWithResponse()` does not help here either. Without exactly-once delivery enabled it short-circuits to `ack()` and returns `Success` unconditionally.

I attached the listener:

```ts
this.subscription.on('debug', (msg) => {
  this.logger.warn(`pubsub debug: ${msg.message ?? msg.error?.message}`);
});
```

The log filled with this:

```
Failed to "ack" for 1 message(s). Reason: 4 DEADLINE_EXCEEDED:
Deadline exceeded after 60.000s, remote_addr=74.125.132.95:443
```

There were 230 of them in six minutes, across six subscriptions:

| Subscription | Failures |
|---|---|
| `derbysoft-ari` | 102 |
| `hostex-reservation-synced-derbysoft` | 33 |
| `hostex-reservation-synced-order-lifecycle` | 32 |
| `hostex-reservation-synced-mews` | 29 |
| `hostex-reservation-synced-wait-accept` | 27 |
| `hostex-webhook-events-reservation-sync` | 7 |

Six unrelated subscriptions, feeding different parts of the system, were failing the same way at the same time. The cause had to be something they all shared, which ruled out DerbySoft and the ARI handler.

## The arithmetic

Our Pub/Sub client is a singleton:

```ts
let client: PubSub | null = null;

export function getPubSubClient(): PubSub {
  if (!client) {
    client = new PubSub({ projectId });
  }
  return client;
}
```

This is the usual advice, and it has a consequence: one `PubSub` client has one gRPC channel, and one gRPC channel has one HTTP/2 connection.

HTTP/2 multiplexes many streams over that connection, and the server sets a ceiling with `SETTINGS_MAX_CONCURRENT_STREAMS`. Google's default is 100.

Each subscription the SDK opens holds long-lived `streamingPull` streams, five by default. This service runs 20 consumers.

```
20 subscriptions × 5 streams = 100 streams
HTTP/2 concurrent stream limit = 100
```

All 100 streams are long-lived, because `streamingPull` keeps its stream open to receive messages. The inbound pulls used the whole connection.

`acknowledge` and `modifyAckDeadline` are unary RPCs, and each one needs a stream too. With none free, they queued until the 60-second gRPC deadline and failed. That explains every symptom:

- When `modifyAckDeadline` fails, leases can't be extended. Each message runs out its original ack deadline, expires and redelivers.
- When `acknowledge` fails, the ack rate drops to about zero and nothing leaves the subscription.
- The SDK swallows both failures, so nothing is logged.

The service was pulling messages, running handlers and computing correct results the whole time. It could not report any of that back to Pub/Sub.

### You don't need exactly 100

The problem starts before the cap. Nineteen subscriptions make 95 streams, which leaves five for every ack and lease extension. Most of those calls would lose the race, and the pipeline would degrade intermittently. That looks like flakiness, and flakiness usually gets a retry rather than an investigation.

We happened to have exactly 20 consumers, so it broke completely. A partial failure would have taken me longer to find.

### An open question: publishing kept working

`publish` is a unary RPC too. In v4 the `PublisherClient` and `SubscriberClient` are built from the same `PubSub` instance with the same gRPC channel arguments, so as far as I can tell they could share that saturated connection. Publishing never stalled.

My best guess is batching. A batch of messages is one RPC, we publish far less than we consume, and publish concurrency was probably low enough to get a stream when one freed up. I have not proved this.

## It is documented

The constraint is in the `Subscription` class reference:

> By default each `PubSub` instance can handle 100 open streams, with default options this translates to less than 20 Subscriptions per PubSub instance. If you wish to create more Subscriptions than that, you can either create multiple PubSub instances or lower the `options.streamingOptions.maxStreams` value on each Subscription object.

That paragraph describes my incident. The same doc block also says to attach the `'debug'` handler, and a few lines further down it suggests lowering `maxStreams` if you see excessive redeliveries.

I did not find it because it appears nowhere else. It is not in the quickstart, the sample code, an error message, a startup log or a metric. The runtime does not count your streams or warn you when you reach the limit.

## Prior reports

Other people have reported this since 2018.

[nodejs-pubsub#1705](https://github.com/googleapis/google-cloud-node/issues/7636) (April 2023, now tracked as `google-cloud-node#7636`) is titled *"Cannot listen to more than 20 subscriptions?"* The reporter spent two days on trial and error, then fixed it with `maxStreams: 3`. Their follow-up comment:

> I just found this, and changing the `maxStreams` to `3` have fixed it for me. However I will leave this open as the error that was reported back then is no longer being surfaced - making it hard to figure out!

A year later a maintainer concluded that 20 subscribers in one client is supported, but you run into gRPC's stream limit, which is "shared within one client (`PubSub` object)", and suggested splitting into several clients. The issue is still open, and someone reported the same symptoms again in September 2025.

[#550](https://github.com/googleapis/nodejs-pubsub/issues/550) (March 2019) describes 23 subscriptions in a single process throwing `Failed to "acknowledge" for 6 message(s). Reason: 4 DEADLINE_EXCEEDED`, while pods holding one or two subscriptions were fine. Their monitoring showed `num_undelivered_messages` climbing while `pull_ack_message_operation_count` stayed at zero.

[#568](https://github.com/googleapis/nodejs-pubsub/issues/568) (April 2019) reports the same `DEADLINE_EXCEEDED` on both `acknowledge` and `modifyAckDeadline`, arriving in bursts.

[#240](https://github.com/googleapis/nodejs-pubsub/issues/240) (September 2018) shows where the root cause began. Up to v0.18.0, acks were sent back on the `streamingPull` stream itself. v0.19.0 moved them to standalone unary `Acknowledge` RPCs, and the reporter saw "StreamingPull Acknowledge Requests" disappear from their dashboard while `DEADLINE_EXCEEDED` appeared. The reporter in #550 later confirmed that their 23 subscriptions had worked on 0.18.0.

Since that change, acks need a stream of their own, and the library's defaults use up all the streams at twenty subscriptions.

The failure has also become harder to diagnose. In 2018 it threw an error you could see. Today it is caught and re-emitted on the `'debug'` event, which most applications don't listen to.

## The fix

```ts
this.subscription = this.pubsub.subscription(this.subscriptionName, {
  flowControl: this.flowControlOptions,
  ackDeadline: this.ackDeadlineSeconds,
  streamingOptions: { maxStreams: 1 },
});
```

With one stream per subscription, the service uses 20 streams instead of 100, and 80 are free for unary RPCs.

This costs us no throughput. A single `streamingPull` stream handles thousands of messages per second, and this workload peaks around 300 per minute.

### Limits of the fix

`maxStreams: 1` lets five times as many subscriptions fit on the connection. The ceiling is still there, and at about 100 subscriptions we would hit it again.

The longer-term fix is more channels: several `PubSub` instances, or a deployment split so that fewer subscriptions live in one process. Both the docs and the maintainer in #7636 recommend this.

If you do this in Node, check that you really get separate connections. `grpc-js` resolves subchannels through a process-global pool unless you opt out (`grpc.use_local_subchannel_pool` is off by default), and its own comment says "subchannels with the exact same parameters will be reused". A subchannel is one HTTP/2 connection, so two identical `new PubSub({ projectId })` objects can end up on the same connection with the same 100-stream ceiling. To be sure, give them different channel arguments or set `'grpc.use_local_subchannel_pool': 1`.

The client libraries differ here:

- Java's `Subscriber` gives its channel provider a pool sized to `parallelPullCount` and pins each stream to a channel with `setChannelAffinity(i)`. The default parallel pull count is 1, so twenty subscribers get twenty subscribers' worth of channels.
- Go's `pubsub.NewClient` dials with `option.WithGRPCConnectionPool(min(GOMAXPROCS, 4))`, which the source comment describes as "create multiple connections to increase throughput".
- Node uses one channel for everything.

## The cutover

The backlog cleared within twenty minutes of the deploy:

```
20:43   backlog 1820   oldest 239 min
21:03   backlog 1852   oldest 259 min
21:13   backlog 1376   oldest 263 min   <- deploying
21:23   backlog    0   oldest   0 min
```

It stayed at zero for the next 21 hours.

`DEADLINE_EXCEEDED` went from 230 in six minutes to zero while the service processed 1,433 messages in the same window, so the service was under load when I measured it. The settled ack rate was 100% (468 acked of 468 sent), against an 11% baseline. The sent count dropped as well, because redeliveries stopped.

## Why the ack deadline experiments misled me

Before finding the cause, I had A/B tested the client ack deadline, which had been left unset:

| `ackDeadline` | acked | sent | ack rate |
|---|---|---|---|
| unset (~10 s) | 1,195 | 10,673 | 11% |
| **300 s** | 2,656 | 9,782 | **27%** |
| 600 s | 315 | 9,749 | 3% |

Unset was bad for a separate reason. The SDK's adaptive default stays near 10 seconds because its histogram only records *successful* acks. Ours were failing, so the deadline never grew.

The 600 s row was much worse than 300 s, and I could not explain that until I knew about the stream exhaustion. With `modifyAckDeadline` blocked, the initial lease is the only lease a message gets. Doubling it does not buy a retry. It holds a flow-control slot twice as long, and a slot only frees on ack or nack.

The 600 s row has only 315 acks in the window, so read it for direction, not magnitude. The direction held for as long as I watched.

I should have followed that result sooner. A setting that makes things worse when you move it in the "safe" direction suggests your model of the system is wrong.

## How to catch this earlier

Count your streams at startup, wherever you register consumers, because the runtime will not do it for you:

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

The threshold is 60 so that the warning arrives while there is still room for acks.

Attach the `'debug'` listener in every service. It is one line, and it turns this failure into a log full of `Failed to "ack" ... DEADLINE_EXCEEDED`.

Alert on ack rate. `subscription/num_undelivered_messages` and `oldest_unacked_message_age` both count leased-but-unacked messages, so a longer `ackDeadline` inflates them on a healthy system, and a stuck system looks much like a busy one. I lost hours reading those two graphs. Build the alert on `subscription/ack_message_count` against `subscription/sent_message_count`, which measures work leaving the system.

Do the same multiplication for other multiplexed clients you run, such as Spanner, Bigtable, Firestore or your own gRPC services. Any client that multiplexes over one connection has a stream ceiling.

It is also worth reading how your critical libraries handle their own failures. This incident took two days because the one error that explained it was only emitted on an event I was not listening to.
