import { faceUv } from "@timbr/engine";
import { describe, expect, it } from "vitest";
import { VENEER_MAPPING, VENEER_TILE } from "./veneer";

describe("built-in wood", () => {
  // oak_diff.jpg and walnut_diff.jpg: the grain runs up the image, so a part's length (its grain) follows the image's height.
  it("lies with its grain along the part's length", () => {
    expect(faceUv(VENEER_TILE, 0, VENEER_MAPPING)).toEqual([0, 1]);
    expect(faceUv(0, VENEER_TILE, VENEER_MAPPING)).toEqual([1, 0]);
  });
});
