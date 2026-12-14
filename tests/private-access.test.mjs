import assert from "node:assert/strict";
import { test } from "node:test";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, writeFileSync } from "node:fs";
import { join, resolve } from "node:path";

mkdirSync("tmp", { recursive: true });
const fixture = mkdtempSync(resolve("tmp/private-access-"));
const script = resolve("scripts/verify-private-access.sh");
const bash = process.env.BASH_BINARY || (process.platform === "win32"
  ? resolve(execFileSync("git", ["--exec-path"], { encoding: "utf8", windowsHide: true }).trim(), "../../../bin/bash.exe")
  : "bash");
const shellPath = path => process.platform === "win32"
  ? path.replaceAll("\\", "/").replace(/^([a-z]):/i, (_, drive) => `/${drive.toLowerCase()}`)
  : path;

writeFileSync(join(fixture, "gcloud"), `#!/usr/bin/env bash
if [[ "\${MOCK_GCLOUD_STATUS:-0}" != "0" ]]; then
  echo "mock: no se pudo consultar Cloud Run" >&2
  exit "$MOCK_GCLOUD_STATUS"
fi
case "$*" in
  *iap-enabled*) printf '%s\\n' "\${MOCK_IAP-true}" ;;
  *ingress*) printf '%s\\n' "\${MOCK_INGRESS-all}" ;;
  *) exit 99 ;;
esac
`, { mode: 0o755 });

const check = overrides => spawnSync(bash, [
  "-c", 'PATH="$1:$PATH"; export PATH; exec bash "$2"',
  "private-access-test", shellPath(fixture), shellPath(script),
], {
  env: {
    ...process.env,
    CLOUD_RUN_NAME: "fixture-service", GCP_PROJECT_ID: "fixture-project", GCP_REGION: "us-east4",
    PRIVATE_INGRESS_ENFORCED: "false", MOCK_INGRESS: "all", MOCK_IAP: "true", MOCK_GCLOUD_STATUS: "0",
    ...overrides,
  },
  encoding: "utf8",
  windowsHide: true,
});

test("the current all + IAP configuration passes in transition and reports the pending cutover", () => {
  const result = check({});
  assert.equal(result.status, 0, result.stderr || result.error?.message);
  assert.match(result.stdout, /AVISO: ingress=all/);
});

test("strict mode rejects the current all + IAP configuration", () => {
  const result = check({ PRIVATE_INGRESS_ENFORCED: "true" });
  assert.equal(result.status, 1, result.stderr);
  assert.match(result.stderr, /ingress debe ser 'internal'/);
});

for (const enforced of ["true", "false"]) {
  test(`internal ingress with IAP passes when enforced=${enforced}`, () => {
    const result = check({ PRIVATE_INGRESS_ENFORCED: enforced, MOCK_INGRESS: "internal" });
    assert.equal(result.status, 0, result.stderr);
  });

  for (const iap of ["false", ""]) {
    test(`missing or disabled IAP fails when enforced=${enforced}, iap=${JSON.stringify(iap)}`, () => {
      const result = check({ PRIVATE_INGRESS_ENFORCED: enforced, MOCK_IAP: iap });
      assert.equal(result.status, 1, result.stderr);
      assert.match(result.stderr, /IAP debe estar activo/);
    });
  }
}

test("external load-balancer ingress is accepted only during the explicit transition", () => {
  assert.equal(check({ MOCK_INGRESS: "internal-and-cloud-load-balancing" }).status, 0);
  assert.equal(check({ MOCK_INGRESS: "internal-and-cloud-load-balancing", PRIVATE_INGRESS_ENFORCED: "true" }).status, 1);
});

test("unknown or empty ingress cannot pass as a transition", () => {
  for (const ingress of ["", "unknown"]) assert.equal(check({ MOCK_INGRESS: ingress }).status, 1);
});

test("invalid policy values fail and an empty policy defaults to strict mode", () => {
  for (const enforced of ["", "FALSE", "invalid"]) assert.equal(check({ PRIVATE_INGRESS_ENFORCED: enforced }).status, 1);
});

test("failed Cloud Run queries are propagated rather than accepted", () => {
  const result = check({ MOCK_GCLOUD_STATUS: "17" });
  assert.equal(result.status, 17, result.stderr);
  assert.doesNotMatch(result.stdout, /OK:/);
});

test("missing target configuration fails before querying Cloud Run", () => {
  for (const name of ["CLOUD_RUN_NAME", "GCP_PROJECT_ID", "GCP_REGION"]) {
    const result = check({ [name]: "" });
    assert.notEqual(result.status, 0);
    assert.match(result.stderr, new RegExp(`Falta ${name}`));
  }
});
