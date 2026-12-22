# Build a submission ZIP

Run from the main repository root on macOS with Git, Python 3, zip and unzip. Only committed main history is cloned. Review the history separately for sensitive content because pattern checks cannot detect every secret. The two tracked Finder metadata files are omitted from the working files but remain in Git history.

For a local recording, first run `export DEMO_MP4="/absolute/path/to/demo.mp4"`. Otherwise unset DEMO_MP4 and put a verified sign-in-free recording URL on Decisions line 3 before committing. Verify one unedited session with sound lasting at most 180 seconds. A repository-only ZIP without a demo link is incomplete.

```sh
set -eu
stage=$(mktemp -d)
git clone --no-local --single-branch --no-tags --branch main . "$stage/repo"
git -C "$stage/repo" remote set-head origin --delete
git -C "$stage/repo" remote remove origin
cd "$stage/repo"
git fsck --full
python3 - <<'PY'
import re,subprocess
def git(*a):return subprocess.check_output(['git',*a])
pat=re.compile(rb'(?i)(?:NUANCE_API_KEY\s*[:=]\s*["\x27]?[a-z0-9._-]{16,}|(?:sk-|ghp_|github_pat_|vcp_|eyJ)[a-z0-9._-]{20,}|-----BEGIN (?:RSA |OPENSSH |EC )?PRIVATE KEY|https?://[^\s/@]+:[^\s/@]+@|Bearer [a-z0-9._-]{20,})')
n=0
for l in git('rev-list','--objects','HEAD').splitlines():
 oid,_,name=l.partition(b' ')
 if git('cat-file','-t',oid).strip() not in (b'blob',b'commit'):continue
 n+=1
 if pat.search(git('cat-file','-p',oid).replace(b'your_Nuance_API_key',b'')):raise SystemExit('Review potential credential in '+str(name))
print(n,'historical objects checked for common credential patterns')
PY
test -d .git
test -z "$(git status --porcelain)"
if test -n "${DEMO_MP4:-}"; then cp "$DEMO_MP4" demo.mp4; fi
COPYFILE_DISABLE=1 zip -q -r "$stage/submission.zip" . -x '*.DS_Store' '*/node_modules/*' '*/dist/*' '*/.vercel/*' '.env' '*/.env'
cd "$stage"
unzip -tq submission.zip
unzip -q submission.zip -d verify
git -C verify fsck --full
test "$(git -C verify rev-parse HEAD)" = "$(git -C repo rev-parse HEAD)"
if unzip -Z1 submission.zip | grep -E '(^|/)(node_modules|dist|\.vercel|\.env|\.env\.local|\.npmrc)(/|$)|\.(pem|key)$'; then exit 1; fi
wc -c submission.zip
test "$(wc -c < submission.zip)" -le 30000000
echo "$stage/submission.zip"
```

The last line prints the archive path. Copy that ZIP to the upload form and enter the matching HTTPS URL separately. If the size check fails, use the public playback link, commit it and repeat without the local recording. Verify the deployed hash after any commit.
