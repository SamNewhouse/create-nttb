import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import fs from "fs";
import os from "os";
import path from "path";

const { installMain, updateMain } = vi.hoisted(() => ({
  installMain: vi.fn(),
  updateMain: vi.fn(),
}));

vi.mock("./install.ts", () => ({
  main: installMain,
}));

vi.mock("./update.ts", () => ({
  main: updateMain,
}));

import { main } from "./index.ts";

describe("index main", () => {
  const originalArgv = process.argv;
  let exitSpy: any;
  let logSpy: any;

  beforeEach(() => {
    vi.clearAllMocks();
    exitSpy = vi.spyOn(process, "exit").mockImplementation((() => {
      throw new Error("process.exit called");
    }) as any);
    logSpy = vi.spyOn(console, "log").mockImplementation(() => {});
  });

  afterEach(() => {
    process.argv = originalArgv;
    exitSpy.mockRestore();
    logSpy.mockRestore();
  });

  it("shows help and exits when no command is given", async () => {
    process.argv = ["node", "bin/index.ts"];

    await expect(main()).rejects.toThrow("process.exit called");

    expect(exitSpy).toHaveBeenCalledWith(1);
    expect(logSpy).toHaveBeenCalled();
    expect(installMain).not.toHaveBeenCalled();
    expect(updateMain).not.toHaveBeenCalled();
  });

  it("runs install when command is install", async () => {
    process.argv = ["node", "bin/index.ts", "install"];

    await main();

    expect(installMain).toHaveBeenCalledTimes(1);
    expect(installMain).toHaveBeenCalledWith();
    expect(updateMain).not.toHaveBeenCalled();
  });

  it("runs update with the given path", async () => {
    process.argv = ["node", "bin/index.ts", "update", "some/path"];

    await main();

    expect(updateMain).toHaveBeenCalledTimes(1);
    expect(updateMain).toHaveBeenCalledWith("some/path");
    expect(installMain).not.toHaveBeenCalled();
  });

  it("treats any other argument as a project name", async () => {
    process.argv = ["node", "bin/index.ts", "my-app"];

    await main();

    expect(installMain).toHaveBeenCalledTimes(1);
    expect(installMain).toHaveBeenCalledWith("my-app");
    expect(updateMain).not.toHaveBeenCalled();
  });
});
