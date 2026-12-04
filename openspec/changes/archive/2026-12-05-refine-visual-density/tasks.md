# Tasks

## 1. Type scale, controls and shared layout

- [x] 1.1 Type tokens in `@theme`: `2xs` 12/16, `xs` 13/18, `sm` 15/22, `base` 16/24, `lg` 18/26, `xl` 22/28, `2xl` 24/30; body line height about 1.5
- [x] 1.2 shadcn components: buttons, inputs, textarea, select, toggles, tabs, badges, menus, command, tooltip, dialogs, alert dialogs, card, checkbox, label to the new sizes and padding
- [x] 1.3 Shell: top bar 64 px (56 px short), heading 18 px; sidebar 256 px with 40 px items and a 56 px icon rail; Page gutters
- [x] 1.4 Typecheck, tests; screenshots at 960 and 1280
- [x] 1.5 Commit: `feat(desktop): larger type scale, 40 px controls and roomier shared components`

## 2. Screens on the new scale

- [x] 2.1 Every ad-hoc text size (`text-[10px]`, `text-[13px]`, `text-[15px]`, `text-[22px]`) on the scale
- [x] 2.2 Project screen: inspector header, tabs, legend, parts table, design editor, checks, quotes, cost summary roomier; 960 × 600 and 1280 × 720 still fit
- [x] 2.3 Projects list, Library (list, job, price list, calibration), Company profile (sections, tables, impact), drawing intake, dialogs: padding, row heights, fewer nested boxes
- [x] 2.4 Screenshots light and dark, EN and FR, 960 and 1280 (and 1600); no overflow
- [x] 2.5 Commit: `feat(desktop): roomier, cleaner screens on the new type scale`

## 3. Concise copy

- [x] 3.1 Info tip (`components/InfoTip.tsx`): focusable icon button with the explanation in a tooltip
- [x] 3.2 Intros, helper sentences and subtitles into info tips or deleted: projects, library (list, job, price list, calibration), company profile (section intros, group and checkbox hints), drawing intake, quote PDF and project dialogs, inspector quotes and similar tabs
- [x] 3.3 Empty states to one line; long labels shortened; unused keys removed in en, fr, de, it
- [x] 3.4 Screenshots light and dark, EN and FR, 960 and 1280; tooltips from the keyboard
- [x] 3.5 Commit: `feat(desktop): concise copy with explanations in info tooltips`

## 4. Design system

- [x] 4.1 DESIGN.md: typography, spacing, copy rule, info tip, components and do's and don'ts on the new scale
- [x] 4.2 Commit: `docs(desktop): DESIGN.md type scale, spacing and copy rules`
