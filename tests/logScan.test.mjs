import assert from "node:assert/strict";
import { parseLines, dedupeAll } from "../features/logs/parsers/index.ts";

const lines = [
  '<2026-12-06T19:05:17.466Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Antium Legs: " [16] to queue. New queue size: 3, MissionId: [00000000-0000-0000-0000-000000000000], ObjectiveId: [] [Team_CoreGameplayFeatures][Missions][Comms]',
  '<2026-12-06T19:05:17.466Z>    "Received Blueprint: Antium Legs: " [16]',
  '<2026-12-06T19:05:38.850Z> [Notice] <UpdateNotificationItem> Notification "Received Blueprint: Antium Legs: " [16], Action: Next [Team_CoreGameplayFeatures][Missions][Comms]',
  '<2026-12-06T17:14:06.522Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: Antium Arms Moss Camo : " [125] to queue. New queue size: 2',
];
const ev = parseLines(lines, "Game.log");
const d = dedupeAll([...ev, ...parseLines(['<2026-10-29T22:14:53.486Z>    "Received Blueprint: Bendix: " [186]'], "old.log"),
  ...parseLines(['<2026-11-01T00:00:00.000Z> [Notice] <SHUDEvent_OnNotification> Added notification "Received Blueprint: antium legs: " [1] to queue.'], "b.log")])["blueprint-received"];
assert.deepEqual(d.map((e) => e.name), ["Bendix", "antium legs", "Antium Arms Moss Camo"]);
assert.equal(d[1].at, "2026-11-01T00:00:00.000Z");
console.log("logScan ok");
