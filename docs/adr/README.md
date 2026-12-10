# Architecture Decision Records

An Architecture Decision Record (ADR) describes one important technical decision: what made it necessary, what we decided, which alternatives we turned down and what follows from it. The code shows *how* something works; these records explain *why*.

## When to write one

Write an ADR when a decision is expensive to reverse or shapes many parts of the code, for example the data format or a new way to run the garden. Everyday choices do not need one.

## How to add one

1. Copy [`template.md`](template.md) to `NNNN-short-title.md`, using the next free number.
2. Fill in every section. Keep it short: one decision per record.
3. Open a pull request with the status `Proposed`. Once the maintainer agrees, set it to `Accepted` before merging.
4. Add it to the index below.

Accepted records are not rewritten. When a decision changes, write a new ADR and set the old one's status to `Superseded by ADR-NNNN`.

## Index

| ADR | Title | Status |
| --- | --- | --- |
| [0001](0001-static-page-fed-by-a-scheduled-job.md) | A static page fed by a scheduled job | Accepted |
| [0002](0002-one-event-format-for-every-source.md) | One event format for every source | Accepted |
| [0003](0003-places-from-replaying-history.md) | Places come from replaying history | Proposed |
