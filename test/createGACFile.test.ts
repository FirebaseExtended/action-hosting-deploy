import { existsSync, readFileSync, unlinkSync } from "fs";
import * as tmp from "tmp";
import { createGacFile } from "../src/createGACFile";

describe("createGacFile", () => {
  const createdFiles: string[] = [];

  afterEach(() => {
    jest.restoreAllMocks();
    while (createdFiles.length > 0) {
      const file = createdFiles.pop();
      if (file && existsSync(file)) {
        unlinkSync(file);
      }
    }
  });

  it("returns an empty string without creating a file when input is empty", async () => {
    const fileSyncSpy = jest.spyOn(tmp, "fileSync");

    const filename = await createGacFile("");

    expect(filename).toBe("");
    expect(fileSyncSpy).not.toHaveBeenCalled();
  });

  it("writes credentials to a temporary .json file when input is non-empty", async () => {
    const filename = await createGacFile("{}");
    createdFiles.push(filename);

    expect(filename).toMatch(/\.json$/);
    expect(existsSync(filename)).toBe(true);
    expect(readFileSync(filename, "utf8")).toBe("{}");
  });
});
