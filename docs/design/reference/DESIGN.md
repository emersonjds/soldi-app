---
name: Mel e Menta Neofinance
colors:
  surface: '#f7f9ff'
  surface-dim: '#d7dae1'
  surface-bright: '#f7f9ff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#f1f4fa'
  surface-container: '#ebeef5'
  surface-container-high: '#e5e8ef'
  surface-container-highest: '#e0e2e9'
  on-surface: '#181c21'
  on-surface-variant: '#3f4946'
  inverse-surface: '#2d3136'
  inverse-on-surface: '#eef1f8'
  outline: '#6f7976'
  outline-variant: '#bec9c5'
  surface-tint: '#21695d'
  primary: '#166155'
  on-primary: '#ffffff'
  primary-container: '#357a6d'
  on-primary-container: '#c3fff0'
  inverse-primary: '#8fd4c4'
  secondary: '#835332'
  on-secondary: '#ffffff'
  secondary-container: '#febf96'
  on-secondary-container: '#794b2b'
  tertiary: '#6a5418'
  on-tertiary: '#ffffff'
  tertiary-container: '#846c2e'
  on-tertiary-container: '#fff2da'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#abf0e0'
  primary-fixed-dim: '#8fd4c4'
  on-primary-fixed: '#00201b'
  on-primary-fixed-variant: '#005045'
  secondary-fixed: '#ffdcc7'
  secondary-fixed-dim: '#f8b991'
  on-secondary-fixed: '#311300'
  on-secondary-fixed-variant: '#673c1d'
  tertiary-fixed: '#ffdf95'
  tertiary-fixed-dim: '#e1c37c'
  on-tertiary-fixed: '#251a00'
  on-tertiary-fixed-variant: '#584407'
  background: '#f7f9ff'
  on-background: '#181c21'
  surface-variant: '#e0e2e9'
typography:
  display-currency:
    fontFamily: Inter
    fontSize: 38px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.03em
  display-currency-mobile:
    fontFamily: Inter
    fontSize: 32px
    fontWeight: '700'
    lineHeight: 38px
    letterSpacing: -0.03em
  display-cents:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 26px
    letterSpacing: -0.02em
  headline-lg:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 34px
    letterSpacing: -0.02em
  headline-md:
    fontFamily: Inter
    fontSize: 22px
    fontWeight: '600'
    lineHeight: 28px
    letterSpacing: -0.01em
  headline-sm:
    fontFamily: Inter
    fontSize: 18px
    fontWeight: '600'
    lineHeight: 24px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  label-md:
    fontFamily: Inter
    fontSize: 13px
    fontWeight: '600'
    lineHeight: 18px
    letterSpacing: 0.01em
  label-sm:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '600'
    lineHeight: 14px
    letterSpacing: 0.02em
  caption:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter: 1rem
  gutter-mobile: 0.75rem
  margin: 1.5rem
  margin-mobile: 1.25rem
  space-xs: 0.25rem
  space-sm: 0.5rem
  space-md: 1rem
  space-lg: 1.5rem
  space-xl: 2rem
---

## Brand & Style
The design system targets upwardly mobile Brazilians navigating personal wealth, investments, and day-to-day liquidity. It pairs the institutional trust of private banking with the intuitive immediacy of contemporary neobanking leaders. The aesthetic leans into a refined modern corporate-tactile language: pristine white canvases, soft organic botanical undertones, ultra-crisp hairline dividers, and rhythmic micro-interactions designed to mimic physical haptic feedback.

The interface evokes control, discretion, and calm optimism. Rather than inducing financial anxiety through stark warnings, it organizes budgets around an intuitive 5-tier financial thermometer ("Mel e Menta" spectrum). Every screen honors native platform conventions across iOS and Android while maintaining an unmistakable editorial polish.

## Colors
The color architecture relies on a tranquil, organic palette offset by neutral grays and intentional semantic alerts:

- **Primary (`#357A6D`):** Deep botanical green conveying stability and sustainable growth. Used for primary CTAs, active tab accents, and the highest financial tier.
  - *Brand Hover/Pressed:* `#2C6A5E`
  - *Brand Soft:* `#E6F1EE`
- **Secondary (`#F2B48C`):** Warm terracotta accent representing consumer vitality and transitional states.
- **Tertiary (`#F2D38A`):** Honeyed amber reflecting liquidity and optimism.
- **Canvas & Card Surfaces:**
  - *Base Canvas:* `#FFFFFF`
  - *Elevated Card Surface:* `#FFFFFF` (anchored with border `#E6E7EA`)
  - *Muted Surface (Grouping/Underlay):* `#F3F4F2`
- **Text & Grayscale Hierarchy:**
  - *Primary Text / Titles:* `#1F2328`
  - *Secondary / Supporting / Captions:* `#5F6670`
  - *Dividers & Ghost Outlines:* `#E6E7EA`
- **Financial Semantic Directives:**
  - *Income / Inflow:* `#16A34A` (Text: `#15803D`, Surface Soft: `#DCFCE7`)
  - *Expense / Outflow / Alert:* `#DC2626` (Text: `#9B2C2C`, Surface Soft: `#FEE2E2`)
  - *Destructive / Terminal Action:* `#BA1A1A`
- **5-Tier Financial Health Thermometer (Fixed Token Pairs):**
  - *Tier 1 (Crítico):* Text/Border `#C94A4A`, Background `#FBE7E7`
  - *Tier 2 (Atenção):* Text/Border `#DD7A4A`, Background `#FCEDE3`
  - *Tier 3 (Apertado):* Text/Border `#D9A93A`, Background `#FBF3DC`
  - *Tier 4 (Confortável):* Text/Border `#6FAE7F`, Background `#EAF4EC`
  - *Tier 5 (Folga):* Text/Border `#357A6D`, Background `#E6F1EE`
- **Signature 5-Dot Progression Sequence:** `#F2D38A` → `#F2B48C` → `#8CC5B0` → `#5FA894` → `#357A6D`.

## Typography
Typographic precision is essential to data density and reading comfort. `Inter` is deployed across all levels, enforcing strict OpenType feature support:
- Every numeric figure throughout the interface must enable `font-variant-numeric: tabular-nums` to eliminate jitter during real-time balance calculations and list scanning.
- **Brazilian Real Formatting Convention:** Financial hero figures use an asymmetrical baseline lockup. The symbol `R$` is set to `label-md` or `headline-sm`, the whole Reais integer value uses `display-currency`, and the trailing decimal cents (e.g., `,85`) are scaled down to `display-cents`, vertically aligned to the top cap-height (raised superscript visual weight).
- Body copy remains strictly humanist, prioritizing high scan speed with comfortable negative space.

## Layout & Spacing
The layout is optimized for a default 390x844pt mobile canvas (iPhone 13/14/15 standard), scaling fluidly across viewport widths up to 430pt and down to 360pt for Android compact devices:

- **Mobile Viewport Mechanics:** Strictly observe device safe-area insets (`env(safe-area-inset-top)` and `env(safe-area-inset-bottom)`). Fixed bottom tab navigation bars or pinned sticky CTAs float above the home indicator margin.
- **Grid Structure:** A 4-column fluid mobile grid with `1.25rem` (20px) horizontal page margins and `0.75rem` (12px) gutters between columns.
- **Touch Target Threshold:** All tap interactions, table row toggles, and icon actions maintain an untouchable minimum bounding box of 44x44pt regardless of the inner asset's optical footprint.

## Elevation & Depth
Depth relies on structural precision rather than heavy atmospheric layering:

- **Card Elevation:** Surfaces feature `#FFFFFF` fill bounded by a crisp `1px solid #E6E7EA` border, accompanied by a subtle ambient shadow: `box-shadow: 0 4px 16px rgba(31, 35, 40, 0.06)`.
- **Sheet & Modal Layering:** Native bottom sheets utilize an elevated white surface (`0 -8px 24px rgba(31, 35, 40, 0.10)`), with an immediate dark backdrop scrim set to `rgba(31, 35, 40, 0.40)`. The sheet apex features a centered drag handle measuring 36x4px with a 2px radius, colored in `#E6E7EA`.
- **Active State Depress:** Interactive cards and pressable elements drop to `0 1px 4px rgba(31, 35, 40, 0.04)` on physical touch, pairing with an instant 0.98 scale transition to evoke tactile mechanical feedback.

## Shapes
The default shape geometry follows modern mobile ergonomics with continuous curvature:
- **Cards & Containers:** Fixed at `16px` (`rounded-lg`), blending smoothly with rounded screen corners.
- **Action Buttons & Inputs:** Form elements take `12px` to preserve structured clarity inside dense layouts.
- **Status Badges, Thermometers & Progress Trackers:** Strictly pill-shaped (`9999px`), encapsulating small metrics and balance indicators inside self-contained pods.
- **Segmented Controls & Inner Toggles:** Fixed at `8px` within a `12px` track container.

## Components

### Buttons
- **Primary:** Solid `#357A6D` background with `#FFFFFF` text (`label-md`). Height is exactly 48px (desktop/tablet scale 44px min), radius 12px. Active press transitions to `#2C6A5E`.
- **Secondary / Soft:** `#E6F1EE` background with `#357A6D` text. Perfect for lower-priority or repetitive transaction actions.
- **Outline / Ghost:** 1px border `#E6E7EA`, background transparent, text `#1F2328`.
- **Destructive:** Background `#FEE2E2` with `#BA1A1A` text for non-terminal confirmations; solid `#BA1A1A` with `#FFFFFF` for irreversible actions.

### Thermometer Tier Pills
Status pills communicate budget safety at a glance. They consist of a 24px tall, fully rounded pill container padding (4px horizontal, 10px vertical) combining label text with a 6px status bullet:
- **Crítico:** Pill background `#FBE7E7`, text/bullet `#C94A4A`.
- **Atenção:** Pill background `#FCEDE3`, text/bullet `#DD7A4A`.
- **Apertado:** Pill background `#FBF3DC`, text/bullet `#D9A93A`.
- **Confortável:** Pill background `#EAF4EC`, text/bullet `#6FAE7F`.
- **Folga:** Pill background `#E6F1EE`, text/bullet `#357A6D`.

### Cards & Modules
Containers always deploy `#FFFFFF` background, 16px corner radius, 1px `#E6E7EA` hairline outline, and the system ambient shadow. Internal card padding is consistently 16px. Section spacing between cards is 12px or 16px.

### Transaction Lists & Rows
Rows have a minimum height of 60px. 
- Left asset: 40x40px rounded icon container (10px radius) with `#F3F4F2` neutral fill or semantic soft color (`#DCFCE7` / `#FEE2E2`).
- Center stack: Merchant or category title in `label-md` (`#1F2328`) over transaction category/time in `caption` (`#5F6670`).
- Right stack: Currency amount in `label-md` using tabular figures. Outflows use `#1F2328` (with leading minus sign); inflows use `#15803D` (with leading plus sign). Subtext carries payment status or payment method.
- Divider: Full width or indented by 56px to match the text baseline, 1px solid `#E6E7EA`.

### Form Fields & Money Inputs
- **Base Input:** 48px height, 12px radius, 1px border `#E6E7EA`, background `#FFFFFF`. Active focus state triggers a 1.5px border `#357A6D` without distracting glow rings.
- **Hero Currency Input:** Centered, borderless input with clean underline. `R$` prefix locked to `headline-md` `#5F6670`, editable integer digits in `display-currency` `#1F2328`, trailing cents aligned cleanly.

### Checkboxes, Radio Buttons & Toggles
- **Toggles:** Native iOS-style switch. 51x31px outer footprint. Track is `#E6E7EA` when off, `#357A6D` when on. Thumb is `#FFFFFF` with standard 0 2px 4px drop shadow.
- **Radio & Check:** 20x20px with 6px border radius (checkbox) or 20px circle (radio). Active state fills with `#357A6D`, white checkmark or center pin.

### Signature 5-Dot Sequence Indicator
A proprietary brand micro-component used for onboarding stages, financial health index summaries, and security PIN confirmations. Displays 5 circular dots (8px diameter, 6px spacing) mapped sequentially to `#F2D38A`, `#F2B48C`, `#8CC5B0`, `#5FA894`, and `#357A6D`.