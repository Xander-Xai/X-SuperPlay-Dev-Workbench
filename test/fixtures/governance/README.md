# Governance API fixtures

`pr-files-legit.jsonl` and `pr-files-violating.jsonl` reproduce the shape that
`gh api --paginate "repos/<owner>/<repo>/pulls/<n>/files"` emits: one JSON array
per line, each entry carrying the REST fields `sha`, `filename`, `status`,
`additions`, `deletions`, `changes`, `blob_url`, `raw_url`, `contents_url` and
`patch`, plus `previous_filename` only when the file was renamed or copied.

Ordinary files carry no `previous_filename` key at all. The governance workflow
therefore run through a jq filter —

```sh
jq -s 'add | map({filename, status, previous_filename})' pages.jsonl
```

— which materialises `previous_filename: null` for every ordinary file. That
null was the exact input the verifier rejected, so the fixtures keep the raw API
shape and the transformation is applied in the test (with `jq` itself when it is
on PATH, and with the committed captured output otherwise).

`pr-files-legit.jq.json` is the captured result of that filter over
`pr-files-legit.jsonl`. It contains no protected path, so a legitimate candidate
must pass. `pr-files-violating.jsonl` modifies `tools/check.mjs`, a protected
path, and must fail. Both files were redacted: the owner is `example/example`,
all object ids are synthetic, and the patches contain no real content.
