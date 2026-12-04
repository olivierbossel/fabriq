import { describe, expect, it } from "vitest";
import { parseDownloadError } from "./download-error";

describe("download errors", () => {
  it("splits the shell's coded errors", () => {
    expect(parseDownloadError("disk_full:4000:12")).toEqual({ code: "disk_full", values: ["4000", "12"] });
    expect(parseDownloadError("http:404")).toEqual({ code: "http", values: ["404"] });
    expect(parseDownloadError("network: connection reset")).toEqual({ code: "network", values: ["connection reset"] });
    expect(parseDownloadError("cancelled")).toEqual({ code: "cancelled", values: [] });
  });

  it("keeps anything else whole", () => {
    expect(parseDownloadError("something: odd")).toEqual({ code: "other", values: ["something: odd"] });
  });
});
