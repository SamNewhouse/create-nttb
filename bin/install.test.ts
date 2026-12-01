import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const { execSync, spawnSync } = vi.hoisted(() => ({
  execSync: vi.fn(),
  spawnSync: vi.fn(),
}));

vi.mock("node:child_process", () => ({
  execSync,
  spawnSync,
}));

import {
  validateProjectName,
  checkNodeVersion,
  checkNpmVersion,
  createProjectDirectory,
  runCommand,
  copyTemplate,
  getCreateNttbVersion,
  updatePackageJson,
  main,
} from "./install.ts";

describe("validateProjectName", () => {
  it("accepts a valid name", () => {
    expect(() => validateProjectName("my-app")).not.toThrow();
  });

  it("rejects an invalid name", () => {
    expect(() => validateProjectName("my app!")).toThrow(
      /Invalid project name/,
    );
  });

  it("rejects a name longer than 214 characters", () => {
    const longName = "a".repeat(215);
    expect(() => validateProjectName(longName)).toThrow(
      /214 characters or fewer/,
    );
  });
});

describe("checkNodeVersion", () => {
  const originalVersion = process.version;

  afterEach(() => {
    Object.defineProperty(process, "version", {
      value: originalVersion,
      configurable: true,
    });
  });

  it("passes when Node version is sufficient", () => {
    Object.defineProperty(process, "version", {
      value: "v20.0.0",
      configurable: true,
    });

    expect(() => checkNodeVersion()).not.toThrow();
  });

  it("throws when Node version is too old", () => {
    Object.defineProperty(process, "version", {
      value: "v18.0.0",
      configurable: true,
    });

    expect(() => checkNodeVersion()).toThrow(/Node.js v20\+ required/);
  });
});

describe("checkNpmVersion", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("passes when npm version is sufficient", () => {
    execSync.mockReturnValue("10.0.0\n");

    expect(() => checkNpmVersion()).not.toThrow();
    expect(execSync).toHaveBeenCalledWith("npm --version", {
      encoding: "utf8",
    });
  });

  it("throws when npm version is too old", () => {
    execSync.mockReturnValue("9.0.0\n");

    expect(() => checkNpmVersion()).toThrow(/npm v10\+ required/);
  });

  it("throws when npm is not available", () => {
    execSync.mockImplementation(() => {
      throw new Error("not found");
    });

    expect(() => checkNpmVersion()).toThrow(/npm is not installed/);
  });
});

describe("createProjectDirectory", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("creates a new directory", () => {
    const projectPath = path.join(tmpDir, "new-project");

    expect(() => createProjectDirectory(projectPath)).not.toThrow();
    expect(fs.existsSync(projectPath)).toBe(true);
  });

  it("allows an existing empty directory", () => {
    const projectPath = path.join(tmpDir, "empty-project");
    fs.mkdirSync(projectPath);

    expect(() => createProjectDirectory(projectPath)).not.toThrow();
  });

  it("throws when directory exists and is not empty", () => {
    const projectPath = path.join(tmpDir, "full-project");
    fs.mkdirSync(projectPath);
    fs.writeFileSync(path.join(projectPath, "file.txt"), "x");

    expect(() => createProjectDirectory(projectPath)).toThrow(
      /exists and is not empty/,
    );
  });
});

describe("runCommand", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("runs without error when status is 0", () => {
    spawnSync.mockReturnValue({ status: 0 });

    expect(() => runCommand("npm", ["install"])).not.toThrow();
  });

  it("throws when status is non-zero", () => {
    spawnSync.mockReturnValue({ status: 1 });

    expect(() => runCommand("npm", ["install"])).toThrow(/npm failed/);
  });

  it("throws when result has an error", () => {
    spawnSync.mockReturnValue({ status: 0, error: new Error("boom") });

    expect(() => runCommand("npm", ["install"])).toThrow(/boom/);
  });
});

describe("copyTemplate", () => {
  let tmpDir: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("copies template files recursively", () => {
    const templateDir = path.join(tmpDir, "template");
    const projectPath = path.join(tmpDir, "project");

    fs.mkdirSync(templateDir);
    fs.writeFileSync(path.join(templateDir, "file.txt"), "hello");

    copyTemplate(templateDir, projectPath);

    expect(fs.existsSync(path.join(projectPath, "file.txt"))).toBe(true);
  });
});

describe("getCreateNttbVersion", () => {
  it("returns a version string", () => {
    const version = getCreateNttbVersion();

    expect(typeof version).toBe("string");
    expect(version.length).toBeGreaterThan(0);
  });
});

describe("updatePackageJson", () => {
  let tmpDir: string;
  let projectPath: string;

  beforeEach(() => {
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
    projectPath = path.join(tmpDir, "project");
    fs.mkdirSync(projectPath);
    fs.writeFileSync(
      path.join(projectPath, "package.json"),
      JSON.stringify({ name: "old", version: "0.0.0" }),
    );
  });

  afterEach(() => {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("updates package.json fields", () => {
    updatePackageJson(projectPath, "my-app");

    const pkg = JSON.parse(
      fs.readFileSync(path.join(projectPath, "package.json"), "utf8"),
    );

    expect(pkg.name).toBe("my-app");
    expect(pkg.version).toBe("1.0.0");
    expect(pkg.private).toBe(true);
    expect(pkg.createNttbVersion).toBe(getCreateNttbVersion());
    expect(pkg.keywords).toContain("my-app");
  });
});

describe("main", () => {
  let tmpDir: string;
  let projectPath: string;
  const originalCwd = process.cwd();

  beforeEach(() => {
    vi.clearAllMocks();
    tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "nttb-test-"));
    process.chdir(tmpDir);
    projectPath = path.join(tmpDir, "my-app");
    execSync.mockReturnValue("10.0.0\n");
    spawnSync.mockReturnValue({ status: 0 });
  });

  afterEach(() => {
    process.chdir(originalCwd);
    fs.rmSync(tmpDir, { recursive: true, force: true });
  });

  it("runs the full install flow", async () => {
    await main("my-app");

    expect(fs.existsSync(projectPath)).toBe(true);
    expect(spawnSync).toHaveBeenCalledWith(
      "npm",
      ["install"],
      expect.objectContaining({ cwd: projectPath }),
    );
  });

  it("throws when no name is given", async () => {
    await expect(main()).rejects.toThrow(/Please provide a project name/);
  });
});
