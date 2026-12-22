# The garden file

The garden is drawn from one JSON file. The collector writes it for you. This page is for people who want to write a new source, or a file by hand. Why there is a single format: [ADR-0002](adr/0002-one-event-format-for-every-source.md).

The smallest garden with one mushroom:

```json
{
  "version": 1,
  "collectedAt": "2026-05-04T03:00:00Z",
  "owner": { "name": "The Octocat", "link": "https://github.com/octocat" },
  "islands": [
    {
      "id": "example:tea-timer",
      "name": "tea-timer",
      "date": "2026-04-30T18:00:00Z",
      "link": "https://github.com/octocat/tea-timer",
      "events": [
        {
          "id": "example:issue-1",
          "kind": "issue",
          "title": "The bell rings twice",
          "date": "2026-05-01T09:30:00Z",
          "link": "https://github.com/octocat/tea-timer/issues/1"
        }
      ]
    }
  ]
}
```

A fuller one is in [`apps/web/public/garden.json`](../apps/web/public/garden.json).

> **Everything in this file is public.** It is published next to the page, so leave out what visitors should not see.

## Garden

| Field | | Meaning |
|---|---|---|
| `version` | required | `1` |
| `collectedAt` | required | Date of the collection |
| `owner` | required | `name` and `link` of the person |
| `islands` | required | List of islands, may be empty |
| `partial` | optional | `true` when some islands were left out |

## Island

| Field | | Meaning |
|---|---|---|
| `id` | required | Unique in the garden, never changes |
| `name` | required | What visitors read |
| `date` | required | When it began, never changes. It decides which island settles first |
| `link` | required | Where it lives |
| `events` | required | List of events in any order, may be empty |
| `about` | optional | One sentence |
| `website` | optional | Link to the running project |
| `language` | optional | What most of it is written in, such as `"TypeScript"` |
| `partial` | optional | `true` when some events were left out |

## Event

| Field | | Meaning |
|---|---|---|
| `id` | required | Unique in the whole garden, never changes |
| `kind` | required | `commit`, `issue`, `pull-request`, `review` or `release` |
| `title` | required | Plain text. HTML is shown as written |
| `date` | required | When it was made |
| `link` | required | Where clicking leads |
| `labels` | optional | List of texts, such as `["bug"]` |
| `size` | optional | How much changed, for example in lines |
| `progress` | optional | `{ "state": "open" }`, or `"done"` or `"dropped"` with the date in `on`. Leave it out for things that are never open, such as a commit |
| `solves` | optional | List of ids this event solved, on any island |
| `belongsTo` | optional | Id of the larger work it is part of, on the same island. That event cannot belong to another one |

## Rules

- **Dates** look like `2026-05-01T09:30:00Z`: UTC, no fractions of a second.
- **Links** start with `https://` and contain no username. Write other alphabets in their encoded form.
- **Ids last forever.** A mushroom's place and looks come from its id. Do not build an id from something that can change, such as a repository's name.
- **Leave out empty fields.** `null` and `""` are refused.
- **Unknown fields are ignored.**

A file that breaks a rule is refused, with a message that names the place:

```
Island "example:tea-timer", event "example:issue-1": "link" has to be a web address that starts with https://.
```

## When the version changes

A new optional field keeps the number, because older pages ignore it. The number goes up for anything an older page would misread: a new kind, or a field that is removed, becomes required or changes its meaning.
