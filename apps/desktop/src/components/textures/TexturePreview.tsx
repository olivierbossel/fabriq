import type { Board, Finish, Texture } from "@timbr/engine";
import { Canvas, useThree } from "@react-three/fiber";
import { useEffect, useMemo } from "react";
import { PMREMGenerator } from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { partGeometry } from "../present/FurnitureModel";
import { MaterialKit } from "../present/materials";
import { useTexturesVersion } from "../../lib/textures/service";

/**
 * Two sample panels in a texture (lazy chunk with three.js): a wide one whose grain runs along its width and a tall one
 * whose grain runs along its height, as the 3D view lays them on parts, under a neutral room light. Scene units mm.
 */
const PANEL = { long: 900, short: 420, thick: 19 } as const;
const BOARD: Board = { id: "preview", name: "", kind: "chipboard", color: "#d6d2c9", thickness: 19, sheetLength: 2800, sheetWidth: 2070, sheetTrim: 10, sheetPrice: 0, wasteFactor: 0.15, chargeFullSheets: false, grain: false, densityKgM3: 650 };

export default function TexturePreview({ texture, label }: { texture: Texture; label: string }) {
  return (
    <Canvas flat dpr={[1, 2]} frameloop="demand" camera={{ fov: 24, position: [0, 0, 2700], near: 10, far: 20000 }} gl={{ antialias: true, alpha: true }}
      role="img" aria-label={label} className="rounded-lg">
      <Light />
      <Panels texture={texture} />
    </Canvas>
  );
}

function Light() {
  const gl = useThree((s) => s.gl);
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    const pmrem = new PMREMGenerator(gl);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;
    scene.environmentIntensity = 0.45;
    return () => {
      scene.environment = null;
      env.dispose();
      pmrem.dispose();
    };
  }, [gl, scene]);
  return (
    <>
      <ambientLight intensity={0.25} />
      <directionalLight position={[800, 1400, 2400]} intensity={1.1} />
    </>
  );
}

function Panels({ texture }: { texture: Texture }) {
  const invalidate = useThree((s) => s.invalidate);
  useTexturesVersion();
  // A new kit when the size or the grain change: the mapping is taken when the look is made.
  const kit = useMemo(() => new MaterialKit("full"), [texture.tile.width, texture.tile.height, texture.grain, texture.defaults.rotation, texture.maps]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => kit.dispose(), [kit]);
  const finish: Finish = { textureId: texture.id, ...(texture.defaults.roughness !== undefined ? { roughness: texture.defaults.roughness } : {}), ...(texture.defaults.tint ? { tint: texture.defaults.tint } : {}) };
  const look = kit.board(BOARD, finish, invalidate);
  const wide = useMemo(() => partGeometry([PANEL.long, PANEL.short, PANEL.thick], 0, look.mapping, 0.1, 1.5, 0), [look.mapping]);
  const tall = useMemo(() => partGeometry([PANEL.short, PANEL.long, PANEL.thick], 1, look.mapping, 0.4, 1.5, 0), [look.mapping]);
  useEffect(() => () => { wide.dispose(); tall.dispose(); }, [wide, tall]);
  useEffect(() => invalidate(), [look, invalidate]);
  const materials = [look.edge, look.edge, look.edge, look.edge, look.face, look.face];
  return (
    <group rotation={[-0.12, 0.28, 0]}>
      <mesh geometry={wide} material={materials} position={[-PANEL.short / 2 - 40, -PANEL.long / 2 + PANEL.short / 2, 0]} />
      <mesh geometry={tall} material={materials} position={[PANEL.long / 2 - 40 + 40, 0, 0]} />
    </group>
  );
}
