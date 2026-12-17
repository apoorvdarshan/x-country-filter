"""Local Chrome release tool. No writes without an explicit command and reviewed tag."""
import argparse
import hashlib
import io
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request
import zipfile

REPO = "apoorvdarshan/x-country-filter"
TITLE = "Country Filter for X (Twitter)"
ITEM = "cocohplmilpblbkoikolbhakjipccioa"
STORE = "https://chromewebstore.google.com/detail/country-filter-for-x-twit/cocohplmilpblbkoikolbhakjipccioa"
API = "https://chromewebstore.googleapis.com"
ROOT = Path("store")
FILES = """manifest.json report-menu.js reply-list.js country-catalog.js countries.js
detection.js feed.js account-location.js content.js content.css popup.html popup.js popup.css icons/blocked-for-ai-reply.svg
icons/icon16.png icons/icon32.png icons/icon48.png icons/icon128.png""".split()
TESTS = ["tests/detection.test.js", "tests/account-location.test.js", "tests/feed.test.js", "tests/reply-list.test.js"]


def check_permissions(manifest):
    require(len(manifest["content_scripts"]) == 1 and not manifest.get("optional_permissions")
            and not manifest.get("optional_host_permissions"), "Review changed permissions")
    require(manifest["permissions"] == ["storage", "alarms"] and
            manifest["host_permissions"] == ["https://blockedforaireply.com/*"] and
            manifest["content_scripts"][0]["matches"] ==
            ["https://x.com/*", "https://pro.x.com/*", "https://twitter.com/*"],
            "Review changed permissions and privacy policy")
    require(manifest["version"] == json.loads(Path("manifest.json").read_bytes())["version"],
            "Store and developer versions differ")


def require(condition, message):
    if not condition:
        raise SystemExit(message)


def run(*args):
    return subprocess.check_output(args, text=True).strip()


def version_key(value):
    require(re.fullmatch(r"(?:0|[1-9]\d{0,4})(?:\.(?:0|[1-9]\d{0,4})){2}", value, re.ASCII),
            "Expected X.Y.Z")
    parts = tuple(map(int, value.split(".")))
    require(0 < max(parts) <= 65535, "Invalid Chrome version")
    return parts


def package():
    files = {}
    for name in FILES:
        path = ROOT / name
        require(path.is_file() and not path.is_symlink(), f"Invalid file: {name}")
        files[name] = path.read_bytes()
        if name.endswith(".js"):
            subprocess.run(["node", "--check", path], check=True)
    manifest = json.loads(files["manifest.json"])
    require(manifest["name"] == TITLE and manifest["manifest_version"] == 3, "Wrong extension")
    version_key(manifest["version"])
    require(Path("PRIVACY.md").read_text().strip(), "Missing privacy policy")
    check_permissions(manifest)
    action = manifest["action"]
    content = manifest["content_scripts"][0]
    resources = [*manifest["icons"].values(), *action["default_icon"].values(),
                 action["default_popup"], *content["js"], *content.get("css", [])]
    if "background" in manifest:
        resources.append(manifest["background"]["service_worker"])
    for group in manifest.get("web_accessible_resources", []):
        resources.extend(group["resources"])
    require(set(resources) <= files.keys(), "Manifest references missing files")
    data = io.BytesIO()
    with zipfile.ZipFile(data, "w") as archive:
        for name, content in sorted(files.items()):
            archive.writestr(zipfile.ZipInfo(name), content, zipfile.ZIP_DEFLATED)
    with zipfile.ZipFile(data) as archive:
        require({n: archive.read(n) for n in archive.namelist()} == files, "ZIP mismatch")
    print(f"{TITLE} {manifest['version']} ZIP SHA-256: {hashlib.sha256(data.getvalue()).hexdigest()}")
    return manifest["version"], files, data.getvalue()


def check_tag(tag, files):
    require(not run("git", "status", "--porcelain"), "Use a clean checkout")
    head = run("git", "rev-parse", "HEAD")
    ref = f"refs/tags/{tag}"
    remote = run("git", "ls-remote", f"https://github.com/{REPO}.git", ref, ref + "^{}")
    require(remote and remote.splitlines()[-1].split()[0] == head, "Remote tag must match HEAD")
    for name, content in files.items():
        blob = subprocess.check_output(["git", "show", f"{head}:{ROOT / name}"])
        require(blob == content, f"File differs from tag: {name}")
    return head


def auth(write):
    account = os.environ["CWS_SERVICE_ACCOUNT"]
    if not re.fullmatch(r"[a-z0-9.-]+@[a-z0-9.-]+\.iam\.gserviceaccount\.com", account):
        raise SystemExit("Invalid service account")
    base = subprocess.check_output(
        ["gcloud", "auth", "print-access-token", "--quiet", "--account", os.environ["CWS_IMPERSONATOR"]],
        text=True, stderr=subprocess.DEVNULL,
    ).strip()
    scope = "https://www.googleapis.com/auth/chromewebstore" + ("" if write else ".readonly")
    url = f"https://iamcredentials.googleapis.com/v1/projects/-/serviceAccounts/{account}:generateAccessToken"
    return request(url, base, {"scope": [scope], "lifetime": "600s"})["accessToken"]


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args):
        return None


def request(url, token, data=None):
    headers = {"Authorization": f"Bearer {token}"}
    if isinstance(data, dict):
        headers["Content-Type"] = "application/json"
        data = json.dumps(data).encode()
    elif data is not None:
        headers["Content-Type"] = "application/zip"
    req = urllib.request.Request(url, data, headers)
    with urllib.request.build_opener(NoRedirect).open(req, timeout=60) as res:
        return json.load(res)


def status(token, name):
    result = request(f"{API}/v2/{name}:fetchStatus", token)
    require(result["name"] == name and result["itemId"] == ITEM, "Wrong publisher or item")
    require(not result.get("warned") and not result.get("takenDown"), "Inspect store policy status")
    require(result.get("lastAsyncUploadState") in (None, "SUCCEEDED"), "Inspect previous upload")
    pending = result.get("submittedItemRevisionStatus")
    require(pending is None, f"Inspect existing submission: {pending}")
    live = result["publishedItemRevisionStatus"]
    require(live["state"] == "PUBLISHED", "Item is not publicly available")
    channel, = live["distributionChannels"]
    require(channel["deployPercentage"] == 100, "Rollout incomplete")
    return channel["crxVersion"]


def verify_download(files):
    url = ("https://clients2.google.com/service/update2/crx?response=redirect"
           f"&prodversion=150.0.0.0&acceptformat=crx3&x=id%3D{ITEM}%26installsource%3Dondemand%26uc")
    with urllib.request.urlopen(url, timeout=60) as response:
        require(response.url.startswith("https://"), "Insecure download")
        raw = response.read()
    require(raw.startswith(b"Cr24\x03\x00\x00\x00"), "Expected Chrome CRX3")
    with zipfile.ZipFile(io.BytesIO(raw)) as crx:
        names = [e.filename for e in crx.infolist() if not e.is_dir()]
        require(sorted(names) == sorted([*files, "_metadata/verified_contents.json"]), "Unexpected CRX files")
        for name, content in files.items():
            actual = crx.read(name)
            if name == "manifest.json":
                manifest = json.loads(actual)
                require(manifest.pop("update_url") == url.split("?")[0] and
                        manifest == json.loads(content), "Published manifest differs")
            else:
                require(actual == content, f"Published file differs: {name}")


def submit(name, version, data):
    token = auth(True)
    # A failed HTTP response can still leave a draft in the store. Never replay it blindly.
    receipt = Path(run("git", "rev-parse", "--git-common-dir")) / f"chrome-upload-{version}"
    try:
        with receipt.open("x") as out:
            print(hashlib.sha256(data).hexdigest(), file=out)
    except FileExistsError:
        raise SystemExit(f"Upload already attempted. Inspect Chrome before retrying: {receipt}")
    upload = request(f"{API}/upload/v2/{name}:upload?uploadType=media", token, data)
    require(upload["name"] == name and upload["itemId"] == ITEM and
            upload["uploadState"] == "SUCCEEDED" and upload.get("crxVersion") == version,
            "Upload unconfirmed. Inspect the dashboard before continuing.")
    print(f"Uploaded {version}; requesting normal review.")
    result = request(f"{API}/v2/{name}:publish", token,
                     {"publishType": "DEFAULT_PUBLISH", "blockOnWarnings": True})
    require(result["name"] == name and result["itemId"] == ITEM and
            result["state"] in ("PENDING_REVIEW", "PUBLISHED"), "Inspect submission before retrying")
    print(f"Chrome submission: {result['state']}. Run live after approval.")


def github(tag, head, notes):
    gh = ["gh", "release"]
    notes += f"\n\n[Install from the Chrome Web Store]({STORE})"
    create = [*gh, "create", tag, "--repo", REPO, "--target", head, "--verify-tag",
              "--title", f"{TITLE} {tag}", "--notes", notes]
    # The store build embeds X's public web-client bearer. Link to Chrome for distribution.
    subprocess.run(create, check=True)
    release = json.loads(run(*gh, "view", tag, "--repo", REPO, "--json", "tagName,isDraft,isPrerelease,assets,url"))
    require(release["tagName"] == tag and not release["isDraft"] and not release["isPrerelease"],
            "Verify GitHub release manually")
    print(release["url"])


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=["check", "live", "submit", "github"])
    parser.add_argument("--reviewed-tag", help="Explicitly approve this exact vX.Y.Z for the chosen write")
    parser.add_argument("--notes", type=Path, help="Reviewed GitHub notes outside this checkout")
    args = parser.parse_args()
    os.chdir(Path(__file__).resolve().parents[1])
    subprocess.run(["node", "--test", *TESTS], check=True)
    version, files, data = package()
    if args.action == "check":
        return
    tag = "v" + version
    if args.action != "live":
        require(args.reviewed_tag == tag, "Review the package, privacy and tag before authorizing")
        head = check_tag(tag, files)
    publisher = os.environ["CWS_PUBLISHER_ID"]
    require(re.fullmatch(r"[a-f0-9-]{36}", publisher), "Invalid publisher ID")
    name = f"publishers/{publisher}/items/{ITEM}"
    live = status(auth(False), name)
    if args.action == "submit":
        require(version_key(version) > version_key(live), "Version already live or older")
        submit(name, version, data)
        return
    require(live == version, f"Chrome is serving {live}, expected {version}")
    verify_download(files)
    print(f"Published at 100%, public package matches: {STORE}")
    if args.action == "github":
        notes = args.notes.read_text().strip() if args.notes else ""
        require(notes, "Supply reviewed release notes")
        github(tag, head, notes)


if __name__ == "__main__":
    main()
