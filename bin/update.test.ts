import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const { spawnSync } = vi.hoisted(() => ({
  spawnSync: vi.fn(),
}));

vi.mock("node:child_process", () => ({
  spawnSync,
}));

import {
  getPackageJson,
  getTemplatePackageJson,
  getCreateNttbVersion,
  mergeDependencies,
  updatePackageJsonFromTemplate,
  main,
} from "./update.ts";

describe("getPackageJson", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("returns parsed package.json", () => {
    const pkg = { name: "test" };
    fs.writeFileSync(path.join(tmpDir, "package.json"), JSON.stringify(pkg));

    expect(getPackageJson(tmpDir)).toEqual(pkg);
  });

  it("throws when package.json is missing", () => {
    expect(() => getPackageJson(tmpDir)).toThrow(/No package.json found/);
  });
});

describe("getTemplatePackageJson", () => {
  it("returns the template package.json", () => {
    const pkg = getTemplatePackageJson();

    expect(typeof pkg).toBe("object");
    expect(pkg).not.toBeNull();
  });
});

describe("getCreateNttbVersion", () => {
  it("returns a version string", () => {
    const version = getCreateNttbVersion();

    expect(typeof version).toBe("string");
    expect(version.length).toBeGreaterThan(0);
  });
});

describe("mergeDependencies", () => {
  it("merges current and template dependencies", () => {
    const result = mergeDependencies({ a: "1.0.0" }, { b: "2.0.0" });

    expect(result).toEqual({ a: "1.0.0", b: "2.0.0" });
  });

  it("lets template dependencies override current ones", () => {
    const result = mergeDependencies({ a: "1.0.0" }, { a: "2.0.0" });

    expect(result).toEqual({ a: "2.0.0" });
  });
});

describe("updatePackageJsonFromTemplate", () => {
  let tmpDir: string;
  let projectPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
    projectPath = path.join(tmpDir, "project");
    fs.mkdirSync(projectPath);
    fs.writeFileSync(
      path.join(projectPath, "package.json"),
      JSON.stringify({
        name: "my-app",
        createNttbVersion: "0.0.0",
        scripts: { dev: "next dev" },
        dependencies: { react: "18.0.0" },
      }),
    );
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("merges template scripts and dependencies", () => {
    updatePackageJsonFromTemplate(projectPath);

    const pkg = JSON.parse(
      fs.readFileSync(path.join(projectPath, "package.json"), "utf8"),
    );

    expect(pkg.createNttbVersion).toBe(getCreateNttbVersion());
    expect(pkg.scripts.dev).toBe("next dev");
    expect(pkg.dependencies).toBeDefined();
  });
});

describe("main", () => {
  let tmpDir: string;
  let projectPath: string;

  beforeEach(() => {
    vi.clearAllMocks();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
    projectPath = path.join(tmpDir, "project");
    fs.mkdirSync(projectPath);
    fs.writeFileSync(
      path.join(projectPath, "package.json"),
      JSON.stringify({
        name: "my-app",
        createNttbVersion: "0.0.0",
        scripts: { lint: "next lint", build: "next build" },
      }),
    );
    spawnSync.mockReturnValue({ status: 0 });
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("runs the full update flow", async () => {
    await main(projectPath);

    expect(spawnSync).toHaveBeenCalledWith(
      "npm",
      ["install"],
      expect.objectContaining({ cwd: projectPath }),
    );
    expect(spawnSync).toHaveBeenCalledWith(
      "npm",
      ["run", "lint"],
      expect.objectContaining({ cwd: projectPath }),
    );
    expect(spawnSync).toHaveBeenCalledWith(
      "npm",
      ["run", "build"],
      expect.objectContaining({ cwd: projectPath }),
    );
  });

  it("throws when createNttbVersion is missing", async () => {
    fs.writeFileSync(
      path.join(projectPath, "package.json"),
      JSON.stringify({ name: "not-nttb" }),
    );

    await expect(main(projectPath)).rejects.toThrow(
      /Missing createNttbVersion/,
    );
  });
});
