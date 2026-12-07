import { build } from "esbuild";
import { access, copyFile, cp, mkdir, readFile, rm, writeFile } from "fs/promises";
import { exec } from "child_process";
import { dirname, join } from "path";
import { fileURLToPath } from "url";
import { promisify } from "util";

const execAsync = promisify(exec);

const here = dirname(fileURLToPath(import.meta.url));
const serverRoot = join(here, "..");
const outDir = join(serverRoot, "../../appsails/server");
const webAppDist = join(serverRoot, "../web/dist");

const { name, version, dependencies } = JSON.parse(
  await readFile(join(serverRoot, "package.json"), "utf-8"),
);

// The @repo/* packages are inlined by esbuild, so the deployed manifest installs only the
// third-party dependencies - and those stay outside the bundle, resolved from node_modules.
const deployedDependencies = Object.fromEntries(
  Object.entries(dependencies).filter(([dependency]) => !dependency.startsWith("@repo/")),
);

await rm(outDir, { recursive: true, force: true });
await mkdir(outDir, { recursive: true });

await build({
  entryPoints: [join(serverRoot, "src/index.ts")],
  outfile: join(outDir, "index.js"),
  bundle: true,
  external: Object.keys(deployedDependencies),
  platform: "node",
  target: "node24",
  format: "cjs",
});

const packageJson = { name, version, main: "index.js", dependencies: deployedDependencies };

// The web app's build is served as static files from public/, beside index.js - app.ts
// reads it from there.
await access(join(webAppDist, "index.html")).catch(() => {
  throw new Error("apps/web has no dist/index.html - build it before bundling.");
});

await Promise.all([
  writeFile(join(outDir, "package.json"), JSON.stringify(packageJson, null, 2)),
  copyFile(join(serverRoot, "app-config.json"), join(outDir, "app-config.json")),
  cp(webAppDist, join(outDir, "public"), { recursive: true }),
]);

// `pnpm run` re-exports its config as `npm_config_*`, which npm reads as CLI flags - and
// npm rejects an inherited `allow-scripts` outright in a project install - so npm gets an
// environment without them and reads its own config files instead.
const npmEnv = Object.fromEntries(
  Object.entries(process.env).filter(
    ([key]) => !key.toLowerCase().startsWith("npm_config_"),
  ),
);

const { stderr } = await execAsync("npm install --omit=dev", { cwd: outDir, env: npmEnv });
if (stderr) process.stderr.write(stderr);
