import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { Script } from "node:vm";

const widget = await readFile(new URL("../../%23htmlAdmin.txt", import.meta.url), "utf8");
const script = widget.match(/<script>([\\s\\S]*?)<\\/script>/)?.[1];

test("Business Coach HTML script parses", () => {
    assert.ok(script, "missing HTMLAdmin script");
    assert.doesNotThrow(() => new Script(script));
});

test("official news refreshes hourly while the widget is visible", () => {
    assert.match(script, /COACH_NEWS_REFRESH_MS = 60 \\* 60 \\* 1000/);
    assert.match(script, /setInterval\\([\\s\\S]*?60 \\* 1000/);
    assert.match(script, /!document\\.hidden && contextData\\?\\.enableCoach === true/);
    assert.match(script, /visibilitychange/);
    assert.match(script, /loadCoachNews\\(false\\)/);
});

test("ordinary news expires and undated news has a shorter fallback lifetime", () => {
    assert.match(script, /COACH_NEWS_MAX_AGE_MS = 14 \\* 24 \\* 60 \* 60 \* 1000/);
    assert.match(script, /COACH_NEWS_UNKNOWN_DATE_MAX_AGE_MS = 7 \\* 24 \* 60 \* 60 \* 1000/);
    assert.match(script, /!isCoachNewsCurrent\\(item, now\\) && state\\.important\\[id\\] !== true/);
});

test("important unread items are retained until explicitly marked as seen", () => {
    assert.match(script, /state\\.important\\?\\.\\[id\\] === true/);
    assert.match(script, /importantUnread \\|\\| isCoachNewsCurrent/);
    assert.match(script, /Guardar importante/);
    assert.match(script, /Marcar como vista/);
    assert.match(script, /latest\\.seen\\[id\\] = Date\\.now\\(\\)/);
    assert.match(script, /90 \\* 24 \\* 60 \* 60 \* 1000/);
});

test("local retention prioritizes important items and validates canonical HTTPS domains", () => {
    assert.match(script, /localStorage\\.setItem\\(COACH_NEWS_STORAGE_KEY/);
    assert.match(script, /importantEntries\\.concat/);
    assert.match(script, /url\\.protocol === 'https:'/);
    assert.match(script, /host === 'boe\\.es'/);
    assert.match(script, /host === 'agenciatributaria\\.gob\\.es'/);
});
