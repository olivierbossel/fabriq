import type { CompanyProfile, Design, PartLine, PieceRef } from "@timbr/engine";
import { useI18n } from "../../i18n";
import { pieceTexture, resetPieceTexture, setPieceTexture, type PieceEdit } from "../../lib/editor/piece-texture";
import { withTexture } from "../../lib/textures/decor";
import { TexturePickerDialog } from "./TexturePicker";

/**
 * The texture of single pieces: the picker, with the way back to their group's. `onApply` gets the change to make rather
 * than the design: an imported texture arrives later, and applies to the design as it is then.
 */
export function PieceTextureDialog({ design, profile, line, pieces, onApply, onClose }: {
  design: Design;
  profile: CompanyProfile;
  line: PartLine;
  pieces: readonly PieceRef[];
  onApply: (edit: PieceEdit) => void;
  onClose: () => void;
}) {
  const { t } = useI18n();
  const { current, own } = pieceTexture(design, profile, line, pieces);
  const name = pieces.length > 1 ? `${t.role[line.role]} × ${pieces.length}` : t.role[line.role];
  return (
    <TexturePickerDialog title={name} target={name} current={current} boardColor={profile.boards.find((b) => b.id === line.boardId)?.color} onClose={onClose}
      onPick={(id) => onApply((d, build) => setPieceTexture(d, build, profile, line, pieces, withTexture(undefined, id)))}
      onReset={own ? () => onApply((d) => resetPieceTexture(d, pieces)) : undefined} resetLabel={t.ed.piece.group} />
  );
}
