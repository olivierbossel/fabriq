## Decisions

### One geometry for both views (`depth-corners.ts`)
Seen from above and from the side it is the same thing turned: a wall (a side; the top or the bottom) stops `r` from the front or back, and a curved piece goes on from it and ends flush with that plane, `r` from the wall's outer face. `a` is the axis across the wall (x or z), y the depth.
- Seen from above, the curved piece is as high as the sides; the bottom, a top between the sides and the shelves are cut round inside it (`cornerCuts`: an arc, or a square notch behind a small solid block).
- Seen from the side, the curved piece runs between the sides, which are cut round outside (`rounded`); uprights and dividers are cut round inside it.
- Kerf-bent: the wall and its curve are one flat piece, bent across its width (`bends[].across: "width"`).

### Fronts and posts
Fronts are narrowed, not bent. A curved wall has no flat face near the front for hinge plates, so a hinge edge at the end of a curve gets a post: as thick as a side, as high (or wide) as the opening, `max(100 mm, r)` deep. An overlay front starts half a gap from the curve; an inset one starts past the post.

### What limits a radius
At least the wall's thickness. At most what leaves the shortest machinable straight part (`minFlatOf`) beside the other curves of the same view, and of the other views on the same boards (`acrossViewsMax`).

### Curves of two views
- `meets`: their edges end at the same corner of the cabinet.
- `two_ways`: one of them is kerf-bent, and a board would be bent two ways.
Others can be combined.

### Clashes
An upright, divider, fixed shelf, drawer, pull-out, rail, inner back or cut-out in a curve (30 mm are kept beside it for uprights and dividers), drawers behind a post, a half-depth shelf its curved side cannot hold, and an adjustable shelf whose pins would be in a curve: blocking `corner_clash` on the piece.

### Editor
The Corners panel works on one view at a time. Its drawing puts the front at the bottom seen from above, and on the left seen from the side. The dots are those of the elevation (`CornerGrips` with a `view`): same drag, snaps, keys, Alt (the corner across), Escape and one undo step per drag. With "Same radius for all corners", a drag sets the four of the view.
