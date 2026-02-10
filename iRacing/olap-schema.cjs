/**
 * iRacing OLAP/BLAP Canonical Binary Schema
 * ==========================================
 * Fully reverse-engineered field map for iRacing optimal/best lap files.
 * Format version: 3
 *
 * Produced by forensic scan of 81 files (59 OLAP, 22 BLAP)
 * from customer 899551 (Dany Mitchel), 27 tracks, 27 cars.
 *
 * FIELD MAP
 * =========
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  HEADER BLOCK (0x000 - 0x00F)  —  16 bytes                             │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x000   │ 4B   │ Magic: "OLAP" = Optimal Lap, "BLAP" = Best Lap      │
 * │ 0x004   │ i32  │ Format version (always 3)                            │
 * │ 0x008   │ i32  │ Header flags (always 0 in dataset)                   │
 * │ 0x00C   │ i32  │ Customer ID (iRacing member number)                  │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  PRIMARY DRIVER BLOCK (0x010 - 0x087)  —  120 bytes                    │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x010   │ 64B  │ Driver display name (null-padded ASCII)              │
 * │ 0x050   │ 40B  │ Driver reversed name ("Last, F") — official sessions │
 * │         │      │   Only populated for session types 0x15/0x31/0x35    │
 * │         │      │   Zero-filled for local practice (0x11)              │
 * │ 0x078   │ 8B   │ Padding (zeros)                                     │
 * │ 0x080   │ 4B   │ Driver initials or club ID — officials only         │
 * │         │      │   (e.g. 0x444D = "DM" ASCII for Dany Mitchel)       │
 * │ 0x084   │ 4B   │ Reserved (zeros)                                    │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  CAR IDENTITY BLOCK (0x088 - 0x0CF)  —  72 bytes                       │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x088   │ i32  │ Car class ID (iRacing internal class identifier)     │
 * │ 0x08C   │ u8   │ Car unique ID (unique per car model, stable)         │
 * │ 0x08D   │ 3B   │ Padding                                             │
 * │ 0x090   │ 64B  │ Car internal name (null-padded ASCII)               │
 * │         │      │   e.g. "porsche992rgt3", "ferrari296gt3"             │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  CLASS / RATING BLOCK (0x0D0 - 0x0E3)  —  20 bytes                     │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x0D0   │ i32  │ Car category code                                   │
 * │         │      │   Known values: 0x01 (Spec), 0x04 (Open), 0x0D (GT),│
 * │         │      │   0x1A (LMP), 0x28 (Stock/Oval), 0x40 (Road),       │
 * │         │      │   0xA4 (Special), 0x1A4 (Multi-class)               │
 * │ 0x0D4   │ 16B  │ Class label string (null-padded ASCII)              │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  LIVERY BLOCK (0x0E4 - 0x143)  —  96 bytes                             │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x0E4   │ 32B  │ Car paint scheme 1 (CSV: index,primary,secondary,…) │
 * │ 0x104   │ 32B  │ Car paint scheme 2                                  │
 * │ 0x124   │ 32B  │ Car paint scheme 3                                  │
 * │         │      │   Format: "idx,RRGGBB,RRGGBB,RRGGBB[,RRGGBB,...]"  │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  SESSION CONFIGURATION FLAGS (0x144 - 0x153)  —  16 bytes               │
 * │  These encode the session type and driving configuration.               │
 * │  Three distinct patterns observed:                                      │
 * │                                                                         │
 * │  Pattern A (Local Practice, ses_type=0x11):                             │
 * │    01 00 XX XX 01 00 05 00 00 01 01 00 02 08 01 00                     │
 * │                                                                         │
 * │  Pattern B (Official/Time Trial, ses_type=0x15/0x31):                   │
 * │    20 09 XX XX 13 00 09 00 00 00 20 09 02 0X 61 01                     │
 * │                                                                         │
 * │  Pattern C (RallyCross Event, ses_type=0x35):                           │
 * │    B0 04 XX XX 06 00 09 00 00 08 00 00 06 01 F4 00                     │
 * │                                                                         │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x144   │ u8   │ Session mode                                         │
 * │         │      │   0x01 = Local practice / test drive                 │
 * │         │      │   0x20 = Official session / hosted event             │
 * │         │      │   0xB0 = RallyCross / special discipline             │
 * │ 0x145   │ u8   │ Session sub-mode                                     │
 * │         │      │   0x00 = Practice, 0x04 = Rally, 0x09 = Race/TT     │
 * │ 0x146   │ u8   │ Reserved (varies)                                    │
 * │ 0x147   │ u8   │ Reserved (varies)                                    │
 * │ 0x148   │ u8   │ Driving aids bitmask                                 │
 * │         │      │   0x01 = No assists (clean)                          │
 * │         │      │   0x06 = Traction control + rally aids               │
 * │         │      │   0x13 = Auto-clutch + auto-blip enabled             │
 * │         │      │   bit0: Auto-clutch                                  │
 * │         │      │   bit1: Auto-blip                                    │
 * │         │      │   bit2: Traction control                             │
 * │         │      │   bit4: ABS assist                                   │
 * │ 0x149   │ u8   │ Padding (always 0)                                   │
 * │ 0x14A   │ u8   │ Physics mode                                         │
 * │         │      │   0x05 = Standard physics                            │
 * │         │      │   0x09 = Modified physics (official/TT)              │
 * │ 0x14B   │ u8   │ Padding (always 0)                                   │
 * │ 0x14C   │ u8   │ Padding (always 0)                                   │
 * │ 0x14D   │ u8   │ Session control flags                                │
 * │         │      │   0x00 = Official session                            │
 * │         │      │   0x01 = User-hosted practice                        │
 * │         │      │   0x02 = Time trial                                  │
 * │         │      │   0x08 = RallyCross event                            │
 * │ 0x14E   │ u8   │ HUD / display flags                                  │
 * │         │      │   0x00 = Standard, 0x01 = Delta, 0x20 = Race HUD    │
 * │ 0x14F   │ u8   │ Camera / input mode                                  │
 * │         │      │   0x00 = Standard, 0x09 = Race camera mode           │
 * │ 0x150   │ u8   │ Session info byte 1                                  │
 * │         │      │   0x02 = Practice, 0x06 = Rally                     │
 * │ 0x151   │ u8   │ Session info byte 2                                  │
 * │         │      │   bit0: Multi-class, bit3: RallyCross               │
 * │ 0x152   │ u8   │ Client configuration snapshot                        │
 * │         │      │   0x01 = Current build, standard settings            │
 * │         │      │   0x61 = Official server configuration               │
 * │         │      │   0xF4 = RallyCross configuration                    │
 * │ 0x153   │ u8   │ Configuration sub-byte                               │
 * │         │      │   0x00 = Official, 0x01 = User-configured           │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  SECONDARY DRIVER IDENTITY (0x154 - 0x1DD)  —  138 bytes               │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x154   │ 2B   │ Padding (zeros)                                     │
 * │ 0x156   │ i32  │ Customer ID echo (LE)                               │
 * │ 0x15A   │ 64B  │ Driver last name (null-padded ASCII)                │
 * │ 0x19C   │ 62B  │ Padding (zeros)                                     │
 * │ 0x1DA   │ u8   │ Car livery data A (car-specific, DLC/special paint) │
 * │         │      │   Non-zero for: audir18(0xDD), bmwm8gte(0xDD),      │
 * │         │      │   porsche992cup(0xDE), porsche992rgt3(0x02),         │
 * │         │      │   raygr22(0x49)                                      │
 * │ 0x1DB   │ u8   │ Padding                                             │
 * │ 0x1DC   │ u8   │ Car livery data B (car-specific, secondary paint)   │
 * │ 0x1DD   │ u8   │ Padding                                             │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  HELMET / SUIT PAINT (0x1DE - 0x1FF)  —  34 bytes                      │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x1DE   │ 34B  │ Helmet/suit paint string (CSV format, same as car)  │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  BLOCK 2 FLAGS (0x200 - 0x27F)  —  128 bytes                           │
 * │  Mostly zero-filled. Sparse flags for session/track configuration.      │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x200   │ u8   │ Block 2 mode flag (0x00 or 0x01)                    │
 * │ 0x204   │ u8   │ Track configuration flag                             │
 * │         │      │   Correlates with track — 0x00 or 0x01              │
 * │ 0x214   │ u8   │ Extended livery flag (0x00 or 0xDE)                 │
 * │ 0x27E   │ u8   │ Track classification byte                           │
 * │         │      │   Encodes track type/region. Track-correlated.       │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  MIRROR BLOCK (0x280 - 0x3AF)  —  304 bytes                            │
 * │  Duplicate of driver/car/paint data for multi-class rendering.          │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x280   │ 4B   │ Customer ID echo                                    │
 * │ 0x284   │ 4B   │ Flags (mirror of 0x154)                             │
 * │ 0x286   │ 2B   │ Session mode mirror (= 0x144-0x145)                 │
 * │ 0x288   │ 4B   │ Padding                                             │
 * │ 0x28A   │ 2B   │ Category code mirror (= low bytes of 0x0D0)        │
 * │ 0x28C   │ 64B  │ Driver name (duplicate)                             │
 * │ 0x2CC   │ 4B   │ Padding                                             │
 * │ 0x2D0   │ 4B   │ Car class ID (duplicate)                            │
 * │ 0x2D2   │ 1B   │ Car unique ID (duplicate of 0x08C)                  │
 * │ 0x2D4   │ 64B  │ Car internal name (duplicate)                       │
 * │ 0x314   │ 16B  │ Class label (duplicate)                             │
 * │ 0x326   │ 32B  │ Car paint 1 (duplicate)                             │
 * │ 0x346   │ 32B  │ Car paint 2 (duplicate)                             │
 * │ 0x366   │ 32B  │ Car paint 3 (duplicate)                             │
 * │ 0x386   │ 4B   │ Livery extra (car+track specific)                   │
 * │ 0x38A   │ 34B  │ Helmet paint (duplicate)                            │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  SESSION REFERENCE BLOCK (0x3B0 - 0x4FD)  —  334 bytes                 │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x3B0   │ i32  │ Session ID / subsession reference                    │
 * │         │      │   0 = official/TT, 65536 = local practice            │
 * │ 0x3B4   │ i32  │ Session config packed                                │
 * │         │      │   16842752 = local practice config                   │
 * │         │      │   Other values for official/TT sessions              │
 * │ 0x3B8   │ u8   │ SESSION TYPE (decoded bitmask)                       │
 * │         │      │   0x11 = Local Practice (bit0+bit4)                  │
 * │         │      │   0x15 = Official Practice (bit0+bit2+bit4)          │
 * │         │      │   0x31 = Time Trial (bit0+bit4+bit5)                 │
 * │         │      │   0x35 = Race Event (bit0+bit2+bit4+bit5)            │
 * │         │      │                                                      │
 * │         │      │   bit0: Session valid                                │
 * │         │      │   bit2: Official/hosted flag                         │
 * │         │      │   bit4: Format version flag (always set)             │
 * │         │      │   bit5: Competitive mode (TT/Race)                   │
 * │ 0x3B9   │ u8   │ Padding (always 0)                                   │
 * │ 0x3BA   │ i32  │ Customer ID (practice only)                          │
 * │         │      │   = Customer ID for local practice (0x11)            │
 * │         │      │   = 0 for official/TT/race sessions                  │
 * │ 0x3BE   │ ~320B│ Session payload (mostly zeros, sparse flags)         │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  TRACK / DATE BLOCK (0x4FE - 0x5BF)  —  194 bytes                      │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ 0x4FE   │ 54B  │ Car display name (full, null-padded ASCII)          │
 * │ 0x534   │ 64B  │ Track path (e.g. "sebring\\international")           │
 * │ 0x574   │ 10B  │ Track metadata (zeros / sparse)                     │
 * │ 0x57E   │ 16B  │ Season date 1 ("YYYY.MM.DD.B" format)              │
 * │ 0x58E   │ 16B  │ Season date 2                                       │
 * │ 0x59E   │ 16B  │ Season date 3                                       │
 * │ 0x5AE   │ 2B   │ Padding                                             │
 * │ 0x5B0   │ f32  │ Pre-lap float (near zero — purpose unclear)         │
 * │ 0x5B4   │ i32  │ Session seed / timestamp                            │
 * │         │      │   Varies per session, appears random/temporal        │
 * │ 0x5B8   │ i32  │ Session counter                                     │
 * │         │      │   0 or 3 — binary flag                              │
 * │ 0x5BC   │ i32  │ Track lap capacity                                   │
 * │         │      │   Correlates with track length/complexity:           │
 * │         │      │   2 = Short ovals/rallycross                        │
 * │         │      │   3 = Short circuits (≤3km)                         │
 * │         │      │   4 = Medium circuits (3-4km)                       │
 * │         │      │   5 = Long circuits (4-6km)                         │
 * │         │      │   7 = Sebring (unusual length)                      │
 * │         │      │   10 = Nürburgring Nordschleife (20.8km)            │
 * │         │      │   12 = Nürburgring Combined (>24km)                 │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  LAP RECORDS (0x5C0 + N × 32)  —  Variable                             │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ +0x00   │ f32  │ Start time (seconds from session start)              │
 * │ +0x04   │ f32  │ End time (seconds from session start)                │
 * │ +0x08   │ i16  │ Telemetry sample count (allocated for this lap)      │
 * │ +0x0A   │ i16  │ Lap flags                                           │
 * │ +0x0C   │ f32  │ Average speed (metric, pre-computed by iRacing)      │
 * │ +0x10   │ i32  │ Reserved                                             │
 * │ +0x14   │ i32  │ Reserved                                             │
 * │ +0x18   │ f32  │ Track distance (km)                                  │
 * │ +0x1C   │ i32  │ Lap status / validity                                │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * ┌──────────────────────────────────────────────────────────────────────────┐
 * │  TELEMETRY BLOCK (after laps)  —  28 bytes per sample                   │
 * │  Pre-allocated for ALL laps. Only best lap is written (rest = zeros).   │
 * ├─────────┬──────┬───────────────────────────────────────────────────────┤
 * │ +0x00   │ f32  │ Track position (km along centerline)                 │
 * │ +0x04   │ f32  │ Lateral offset (meters from racing line)             │
 * │ +0x08   │ f32  │ Heading (radians, ±π)                                │
 * │ +0x0C   │ f32  │ Pitch (radians, nose up/down)                        │
 * │ +0x10   │ f32  │ Roll (radians, left/right tilt)                      │
 * │ +0x14   │ f32  │ Field 6 (unknown — possibly vertical accel)          │
 * │ +0x18   │ u32  │ Packed: [flags:8][0xFF:8][speed_int:8][speed_frac:8] │
 * │         │      │   Speed (km/h) = speed_int + speed_frac / 256        │
 * └─────────┴──────┴───────────────────────────────────────────────────────┘
 *
 * CAR UNIQUE ID MAP (0x08C)
 * =========================
 *   0x19 = Lotus 79
 *   0x3B = Ford GT GT3
 *   0x62 = Audi R18
 *   0x63 = Dallara IR-18 IndyCar
 *   0x6D = BMW M8 GTE
 *   0x71 = Pro Trucks Pro 2 Lite
 *   0x84 = BMW M4 GT3
 *   0x8A = VW Beetle GRC Lite
 *   0x8E = Formula Vee
 *   0x8F = Porsche 992 Cup
 *   0x95 = Radical SR10
 *   0x9C = Mercedes AMG Evo GT3
 *   0xA3 = Ray GR22
 *   0xA9 = Porsche 992R GT3
 *   0xAD = Ferrari 296 GT3
 *   0xAE = Porsche 963 GTP
 *   0xB0 = Audi R8 LMS Evo 2 GT3
 *   0xB2 = Super Formula Lights 324
 *   0xB8 = Chevrolet Corvette Z06R GT3
 *   0xB9 = Ford Mustang GT3
 *   0xBC = McLaren 720S GT3
 *   0xC1 = Dirt Mini Stock
 *   0xC2 = Acura NSX Evo 22 GT3
 *   0xC4 = Ferrari 499P
 *   0xCE = Aston Martin Vantage Evo GT3
 *   0xCF = CrossCar TN1.1
 *   0xD0 = Porsche 992/2 Cup
 *
 * SESSION TYPE DECODE (0x3B8)
 * ===========================
 *   0x11 = Local Practice / Test Drive
 *   0x15 = Official Practice / Hosted Session
 *   0x31 = Time Trial / Qualifying
 *   0x35 = Race Event / RallyCross
 */

module.exports = {
  MAGIC_OLAP: 'OLAP',
  MAGIC_BLAP: 'BLAP',
  FORMAT_VERSION: 3,

  SESSION_TYPES: {
    0x11: { name: 'Local Practice', official: false, competitive: false },
    0x15: { name: 'Official Practice', official: true, competitive: false },
    0x31: { name: 'Time Trial', official: false, competitive: true },
    0x35: { name: 'Race Event', official: true, competitive: true },
  },

  SESSION_MODE: {
    0x01: 'practice',
    0x20: 'official',
    0xB0: 'rallycross',
  },

  DRIVING_AIDS: {
    0x01: { autoClutch: false, autoBlip: false, tractionControl: false, abs: false, label: 'No assists' },
    0x06: { autoClutch: false, autoBlip: true, tractionControl: true, abs: false, label: 'Rally aids (TC + blip)' },
    0x13: { autoClutch: true, autoBlip: true, tractionControl: false, abs: true, label: 'Auto-clutch + auto-blip + ABS' },
  },

  DRIVING_AIDS_BITS: {
    0: 'autoClutch',
    1: 'autoBlip',
    2: 'tractionControl',
    4: 'absAssist',
  },

  CAR_IDS: {
    0x19: 'lotus79', 0x3B: 'fordgtgt3', 0x62: 'audir18',
    0x63: 'dallarair18', 0x6D: 'bmwm8gte', 0x71: 'protruckspro2lite',
    0x84: 'bmwm4gt3', 0x8A: 'vwbeetlegrclite', 0x8E: 'formulavee',
    0x8F: 'porsche992cup', 0x95: 'radicalsr10', 0x9C: 'mercedesamgevogt3',
    0xA3: 'raygr22', 0xA9: 'porsche992rgt3', 0xAD: 'ferrari296gt3',
    0xAE: 'porsche963gtp', 0xB0: 'audir8lmsevo2gt3', 0xB2: 'superformulalights324',
    0xB8: 'chevyvettez06rgt3', 0xB9: 'fordmustanggt3', 0xBC: 'mclaren720sgt3',
    0xC1: 'dirtministock', 0xC2: 'acuransxevo22gt3', 0xC4: 'ferrari499p',
    0xCE: 'amvantageevogt3', 0xCF: 'crosscartn11', 0xD0: 'porsche9922cup',
  },

  TRACK_CAPACITY: {
    2: 'Short (ovals, rallycross, <2km)',
    3: 'Short circuit (2-3km)',
    4: 'Medium circuit (3-4km)',
    5: 'Long circuit (4-6km)',
    7: 'Extended (Sebring, 6-8km)',
    10: 'Nordschleife (20.8km)',
    12: 'Nürburgring Combined (24km+)',
  },
};
