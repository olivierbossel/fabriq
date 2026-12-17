import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import ts from "typescript";
import { describe, expect, it } from "vitest";
import { placeTip } from "./tips";

const win = { width: 1000, height: 600 };
const size = { width: 200, height: 40 };

describe("placeTip", () => {
  it("goes under the element, centred on the pointer", () => {
    expect(placeTip({ top: 100, bottom: 120 }, 500, size, win)).toEqual({ x: 400, y: 126 });
  });
  it("goes above at the bottom of the window, and stays inside at the sides", () => {
    expect(placeTip({ top: 560, bottom: 590 }, 5, size, win)).toEqual({ x: 8, y: 514 });
    expect(placeTip({ top: 100, bottom: 120 }, 995, size, win).x).toBe(792);
  });
  it("stays in the window over an element as tall as it", () => {
    expect(placeTip({ top: 0, bottom: 600 }, 500, size, win).y).toBe(552);
  });
});

/** Components that hand an unknown `title` to the element they draw. */
const PASS_ON = /^([a-z].*|Badge|Button|Canvas|Checkbox|Input|Label|Switch|Textarea|TextField|ToggleGroupItem|.*Trigger|.*Item|.*Primitive\..*)$/;

describe("native titles", () => {
  it("no element asks the browser for a tooltip: data-tip, data-tip-cut or Tooltip instead", () => {
    const root = join(__dirname, "..");
    const found: string[] = [];
    for (const file of (readdirSync(root, { recursive: true }) as string[]).filter((f) => f.endsWith(".tsx"))) {
      const source = ts.createSourceFile(file, readFileSync(join(root, file), "utf8"), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
      const visit = (n: ts.Node): void => {
        const line = () => source.getLineAndCharacterOfPosition(n.getStart()).line + 1;
        if (ts.isJsxAttribute(n) && n.name.getText() === "title" && PASS_ON.test(n.parent.parent.tagName.getText())) found.push(`${file}:${line()}`);
        if (ts.isJsxOpeningElement(n) && n.tagName.getText() === "title") found.push(`${file}:${line()}`);
        ts.forEachChild(n, visit);
      };
      visit(source);
    }
    expect(found).toEqual([]);
  });
});
