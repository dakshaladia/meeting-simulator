# Release sign-off · all pending

## Before freezing

- [ ] Record brief start, local form deadline and any confirmed extension. Six hours includes deployment. Upload working snapshots early. Last upload inside the window counts.
- [ ] Reconcile the [review](README.md) against the authoritative brief and integrated branch. Review final diffs and test records. Resolve remaining user-facing gaps.
- [ ] Complete root DECISIONS.md (one page, HTTPS on line 1, passcode if used on line 2), DX.md and TRANSCRIPT.md. Include original README, source, lockfile, documented commands, safe example config and required server/build files. Check no template instructions remain in final answers.
- [ ] Include demo.mp4 at root, one real continuous unedited screen recording with sound ≤3 minutes. If it pushes ZIP over 30 MB, omit it and put a sign-in-free video link on Decisions line 3. Test in a private browser. Recheck links after final commit.
- [ ] Review tracked files, all reachable Git history, refs, config, recordings, prompts, transcript, logs and generated assets for credentials. Exclude .env anywhere, real environment variants, node_modules, tokens, private keys, credentialed remotes, unrelated files and local exports. Keep only sanitized example values. A deletion commit cannot remove earlier secrets. Stop packaging on exposure and arrange rotation and history cleanup with owner.

## Build the actual hand-in

- [ ] Freeze the selected commit, record full and short hashes externally. Deploy that exact revision over HTTPS with brief key in host secrets. Confirm root directory, lockfile build, start command, health, displayed short hash, permissions, both media directions and clean cold run. Check repeatable release and rollback before freeze. Keep live on that commit for 14 days after submission, including access, uptime and secret availability. Prevent unrelated auto-deploys.
- [ ] Use a fresh full standalone clone of the selected integrated branch in a private staging directory. Example below assumes all required files committed or staged separately as permitted. This documentation worktree has a .git **file** referring elsewhere. Zipping it directly or using git archive would omit usable history.

```sh
git clone --no-local --single-branch --no-tags --branch "$RELEASE_BRANCH" "$SOURCE_REPO" submission
git -C submission rev-parse HEAD
git -C submission status --short
git -C submission log --oneline
git -C submission fsck --full
```

- [ ] Match HEAD to deployment, verify complete ancestry and a real .git directory. Inspect clone config for private paths. Check commit history size before adding media. If the movie is already in history, simply omitting the working copy will not save those bytes. Prefer adding the movie to staging after cloning when size is uncertain.
- [ ] From staging parent create a **new** ZIP path each time, e.g. `(cd submission && zip -qr ../candidate-01.zip .)`. Include hidden .git. Check `unzip -t candidate-01.zip`, inspect `unzip -Z1 candidate-01.zip` and require `wc -c < candidate-01.zip` ≤30,000,000 bytes (conservative decimal cap). Repeat after any change.
- [ ] Extract elsewhere. Repeat history, revision, missing-file and credential checks. From clean hello/ with documented Node 22.12+ and reviewer-style local .env containing NUANCE_API_KEY, time **npm ci** then **npm run dev** through opening localhost, Start, visible persona and audible speech within 300 s of first command including install. Confirm .env is ignored. Keep this test copy out of the ZIP. Separately run npm test, npm run typecheck, npm run build and npm start with production smoke test.
- [ ] Submit one verified ZIP and matching HTTPS URL in the form’s Live link field. Confirm latest accepted upload, timestamp, hash and access before deadline. Recheck from a signed-out browser and monitor through day 14.
