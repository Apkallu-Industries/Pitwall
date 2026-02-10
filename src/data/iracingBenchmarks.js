/**
 * iRacing Track Benchmarks (Track Titan Standard)
 * 
 * Contains platinum (world-class) and bronze (baseline) target times
 * for track/car combinations. Times are in milliseconds.
 * 
 * Tier System:
 *   - Platinum: ≤ platinumTimeMs
 *   - Gold: Top 1/3 of gap between platinum and bronze
 *   - Silver: Bottom 2/3 of gap between platinum and bronze  
 *   - Bronze: > bronzeTimeMs
 * 
 * Data sourced from Track Titan benchmark times.
 * Bronze times estimated at ~4.5% slower than platinum.
 */

// Helper to calculate bronze from platinum (4.5% slower)
const calcBronze = (platMs) => Math.round(platMs * 1.045);

export const IRACING_BENCHMARKS = {
  // ═══════════════════════════════════════════════════════════════
  // ROAD ATLANTA - Full
  // ═══════════════════════════════════════════════════════════════
  "road_atlanta_full": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 79299, bronzeTimeMs: calcBronze(79299), source: 'track_titan' }, // 1:19.299
    "ferrari_499p": { platinumTimeMs: 67020, bronzeTimeMs: calcBronze(67020), source: 'track_titan' }, // 1:07.020
    "ligier_js_p320": { platinumTimeMs: 74404, bronzeTimeMs: calcBronze(74404), source: 'track_titan' }, // 1:14.404
    "porsche_963_gtp": { platinumTimeMs: 65838, bronzeTimeMs: calcBronze(65838), source: 'track_titan' }, // 1:05.838
  },

  // ═══════════════════════════════════════════════════════════════
  // WATKINS GLEN INTERNATIONAL - Boot
  // ═══════════════════════════════════════════════════════════════
  "watkins_glen_international_boot": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 101443, bronzeTimeMs: calcBronze(101443), source: 'track_titan' }, // 1:41.443
    "ligier_js_p320": { platinumTimeMs: 98370, bronzeTimeMs: calcBronze(98370), source: 'track_titan' }, // 1:38.370
    "porsche_963_gtp": { platinumTimeMs: 87074, bronzeTimeMs: calcBronze(87074), source: 'track_titan' }, // 1:27.074
    "ferrari_499p": { platinumTimeMs: 86759, bronzeTimeMs: calcBronze(86759), source: 'track_titan' }, // 1:26.759
  },

  // ═══════════════════════════════════════════════════════════════
  // DAYTONA INTERNATIONAL SPEEDWAY - Road Course
  // ═══════════════════════════════════════════════════════════════
  "daytona_international_speedway_road_course": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 94905, bronzeTimeMs: calcBronze(94905), source: 'track_titan' }, // 1:34.905 (Safety P car)
    "acura_nsx_gt3_evo_22": { platinumTimeMs: 93040, bronzeTimeMs: calcBronze(93040), source: 'track_titan' }, // 1:33.040
    "ford_mustang_gt3": { platinumTimeMs: 103189, bronzeTimeMs: calcBronze(103189), source: 'track_titan' }, // 1:43.189
    "cadillac_v_series_r_gtp": { platinumTimeMs: 89897, bronzeTimeMs: calcBronze(89897), source: 'track_titan' }, // 1:29.897
    "acura_arx_06_gtp": { platinumTimeMs: 89084, bronzeTimeMs: calcBronze(89084), source: 'track_titan' }, // 1:29.084
    "ligier_js_p320": { platinumTimeMs: 101646, bronzeTimeMs: calcBronze(101646), source: 'track_titan' }, // 1:41.646
    "audi_r8_lms_evo_ii_gt3": { platinumTimeMs: 104257, bronzeTimeMs: calcBronze(104257), source: 'track_titan' }, // 1:44.257
  },

  // ═══════════════════════════════════════════════════════════════
  // DAYTONA INTERNATIONAL SPEEDWAY - Oval
  // ═══════════════════════════════════════════════════════════════
  "daytona_international_speedway_oval": {
    "nascar_xfinity_chevrolet_camaro": { platinumTimeMs: 17393, bronzeTimeMs: calcBronze(17393), source: 'track_titan' }, // 0:17.393
    "nascar_xfinity_toyota_supra": { platinumTimeMs: 46491, bronzeTimeMs: calcBronze(46491), source: 'track_titan' }, // 0:46.491
    "nascar_cup_series_chevrolet_camaro_zl1": { platinumTimeMs: 45394, bronzeTimeMs: calcBronze(45394), source: 'track_titan' }, // 0:45.394
    "nascar_next_gen_ford_mustang": { platinumTimeMs: 44814, bronzeTimeMs: calcBronze(44814), source: 'track_titan' }, // 0:44.814
    "legacy_dallara_dw12": { platinumTimeMs: 37823, bronzeTimeMs: calcBronze(37823), source: 'track_titan' }, // 0:37.823
  },

  // ═══════════════════════════════════════════════════════════════
  // DAYTONA INTERNATIONAL SPEEDWAY - Oval 2008
  // ═══════════════════════════════════════════════════════════════
  "daytona_international_speedway_oval_2008": {
    "nascar_truck_chevrolet_silverado": { platinumTimeMs: 20733, bronzeTimeMs: calcBronze(20733), source: 'track_titan' }, // 0:20.733
  },

  // ═══════════════════════════════════════════════════════════════
  // OKAYAMA INTERNATIONAL CIRCUIT - Full
  // ═══════════════════════════════════════════════════════════════
  "okayama_international_circuit_full": {
    "ray_ff1600": { platinumTimeMs: 63600, bronzeTimeMs: calcBronze(63600), source: 'track_titan' }, // 1:03.600
    "global_mazda_mx5_cup": { platinumTimeMs: 102966, bronzeTimeMs: calcBronze(102966), source: 'track_titan' }, // 1:42.966
    "porsche_911_gt3_cup_992": { platinumTimeMs: 90547, bronzeTimeMs: calcBronze(90547), source: 'track_titan' }, // 1:30.547
  },

  // ═══════════════════════════════════════════════════════════════
  // LAGUNA SECA (WeatherTech Raceway)
  // ═══════════════════════════════════════════════════════════════
  "laguna_seca": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 82969, bronzeTimeMs: calcBronze(82969), source: 'track_titan' }, // 1:22.969
    "global_mazda_mx5_cup": { platinumTimeMs: 95948, bronzeTimeMs: calcBronze(95948), source: 'track_titan' }, // 1:35.948
    "ligier_js_p320": { platinumTimeMs: 78069, bronzeTimeMs: calcBronze(78069), source: 'track_titan' }, // 1:18.069
    "indycar_dallara_ir18": { platinumTimeMs: 66752, bronzeTimeMs: calcBronze(66752), source: 'track_titan' }, // 1:06.752
  },

  // ═══════════════════════════════════════════════════════════════
  // ROAD AMERICA - Full
  // ═══════════════════════════════════════════════════════════════
  "road_america_full": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 122115, bronzeTimeMs: calcBronze(122115), source: 'track_titan' }, // 2:02.115
    "toyota_gr86": { platinumTimeMs: 148918, bronzeTimeMs: calcBronze(148918), source: 'track_titan' }, // 2:28.918
    "porsche_911_gt3_cup_992": { platinumTimeMs: 126733, bronzeTimeMs: calcBronze(126733), source: 'track_titan' }, // 2:06.733
    "super_formula_lights": { platinumTimeMs: 114380, bronzeTimeMs: calcBronze(114380), source: 'track_titan' }, // 1:54.380
  },

  // ═══════════════════════════════════════════════════════════════
  // SEBRING INTERNATIONAL RACEWAY - International
  // ═══════════════════════════════════════════════════════════════
  "sebring_international_raceway_international": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 117862, bronzeTimeMs: calcBronze(117862), source: 'track_titan' }, // 1:57.862
    "bmw_m4_gt3": { platinumTimeMs: 118425, bronzeTimeMs: calcBronze(118425), source: 'track_titan' }, // 1:58.425
    "mercedes_amg_gt3_2020": { platinumTimeMs: 117208, bronzeTimeMs: calcBronze(117208), source: 'track_titan' }, // 1:57.208
  },

  // ═══════════════════════════════════════════════════════════════
  // ORAN PARK RACEWAY - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "oran_park_raceway_grand_prix": {
    "ray_ff1600": { platinumTimeMs: 69451, bronzeTimeMs: calcBronze(69451), source: 'track_titan' }, // 1:09.451
    "global_mazda_mx5_cup": { platinumTimeMs: 74151, bronzeTimeMs: calcBronze(74151), source: 'track_titan' }, // 1:14.151
    "fia_formula_4": { platinumTimeMs: 63879, bronzeTimeMs: calcBronze(63879), source: 'track_titan' }, // 1:03.879
  },

  // ═══════════════════════════════════════════════════════════════
  // CHARLOTTE MOTOR SPEEDWAY - Oval 2018
  // ═══════════════════════════════════════════════════════════════
  "charlotte_motor_speedway_oval_2018": {
    "nascar_truck_chevrolet_silverado": { platinumTimeMs: 29756, bronzeTimeMs: calcBronze(29756), source: 'track_titan' }, // 0:29.756
  },

  // ═══════════════════════════════════════════════════════════════
  // CHARLOTTE MOTOR SPEEDWAY - 2008 Oval (Legacy)
  // ═══════════════════════════════════════════════════════════════
  "legacy_charlotte_motor_speedway_2008_oval": {
    "nascar_truck_chevrolet_silverado": { platinumTimeMs: 30339, bronzeTimeMs: calcBronze(30339), source: 'track_titan' }, // 0:30.339
  },

  // ═══════════════════════════════════════════════════════════════
  // CHARLOTTE MOTOR SPEEDWAY - Rallycross
  // ═══════════════════════════════════════════════════════════════
  "charlotte_motor_speedway_rallycross": {
    "vw_beetle_lite": { platinumTimeMs: 33538, bronzeTimeMs: calcBronze(33538), source: 'track_titan' }, // 0:33.538
  },

  // ═══════════════════════════════════════════════════════════════
  // CHARLOTTE MOTOR SPEEDWAY 2025 - Roval
  // ═══════════════════════════════════════════════════════════════
  "charlotte_motor_speedway_2025_roval_2025": {
    "global_mazda_mx5_cup": { platinumTimeMs: 94452, bronzeTimeMs: calcBronze(94452), source: 'track_titan' }, // 1:34.452
  },

  // ═══════════════════════════════════════════════════════════════
  // VIRGINIA INTERNATIONAL RACEWAY - Full Course
  // ═══════════════════════════════════════════════════════════════
  "virginia_international_raceway_full_course": {
    "toyota_gr86": { platinumTimeMs: 123347, bronzeTimeMs: calcBronze(123347), source: 'track_titan' }, // 2:03.347
    "porsche_911_gt3_r_992": { platinumTimeMs: 102865, bronzeTimeMs: calcBronze(102865), source: 'track_titan' }, // 1:42.865
    "ford_mustang_gt3": { platinumTimeMs: 103278, bronzeTimeMs: calcBronze(103278), source: 'track_titan' }, // 1:43.278
  },

  // ═══════════════════════════════════════════════════════════════
  // NÜRBURGRING GRAND-PRIX-STRECKE - BES/WEC
  // ═══════════════════════════════════════════════════════════════
  "nurburgring_grand_prix_strecke_bes_wec": {
    "ferrari_499p": { platinumTimeMs: 97030, bronzeTimeMs: calcBronze(97030), source: 'track_titan' }, // 1:37.030
  },

  // ═══════════════════════════════════════════════════════════════
  // AUTODROMO NAZIONALE MONZA - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "autodromo_nazionale_monza_grand_prix": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 105298, bronzeTimeMs: 110000, source: 'track_titan' }, // 1:45.298
    "ford_mustang_gt3": { platinumTimeMs: 97526, bronzeTimeMs: calcBronze(97526), source: 'track_titan' }, // 1:37.526
  },

  // ═══════════════════════════════════════════════════════════════
  // AUTODROMO NAZIONALE MONZA - Combined
  // ═══════════════════════════════════════════════════════════════
  "autodromo_nazionale_monza_combined": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 159054, bronzeTimeMs: calcBronze(159054), source: 'community_leaderboard' }, // 2:39.054 (community fastest)
  },

  // ═══════════════════════════════════════════════════════════════
  // WILD WEST MOTORSPORTS PARK
  // ═══════════════════════════════════════════════════════════════
  "wild_west_motorsports_park": {
    "lucas_oil_off_road_pro_2_lite_truck": { platinumTimeMs: 37190, bronzeTimeMs: calcBronze(37190), source: 'track_titan' }, // 0:37.190
  },

  // ═══════════════════════════════════════════════════════════════
  // AUTÓDROMO JOSÉ CARLOS PACE (Interlagos) - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "autodromo_jose_carlos_pace_grand_prix": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 94429, bronzeTimeMs: calcBronze(94429), source: 'track_titan' }, // 1:34.429
  },

  // ═══════════════════════════════════════════════════════════════
  // SUMMIT POINT RACEWAY - Summit Point Raceway
  // ═══════════════════════════════════════════════════════════════
  "summit_point_raceway_summit_point_raceway": {
    "global_mazda_mx5_cup": { platinumTimeMs: 80038, bronzeTimeMs: calcBronze(80038), source: 'track_titan' }, // 1:20.038
  },

  // ═══════════════════════════════════════════════════════════════
  // SUMMIT POINT RACEWAY - Jefferson Circuit
  // ═══════════════════════════════════════════════════════════════
  "summit_point_raceway_jefferson_circuit": {
    "global_mazda_mx5_cup": { platinumTimeMs: 53476, bronzeTimeMs: calcBronze(53476), source: 'track_titan' }, // 0:53.476
    "ray_ff1600": { platinumTimeMs: 50321, bronzeTimeMs: calcBronze(50321), source: 'track_titan' }, // 0:50.321
  },

  // ═══════════════════════════════════════════════════════════════
  // CIRCUIT DE SPA-FRANCORCHAMPS - GP Pits
  // ═══════════════════════════════════════════════════════════════
  "circuit_de_spa_francorchamps_gp_pits": {
    "ferrari_499p": { platinumTimeMs: 96592, bronzeTimeMs: calcBronze(96592), source: 'track_titan' }, // 1:36.592
    "super_formula_sf23_honda": { platinumTimeMs: 112673, bronzeTimeMs: calcBronze(112673), source: 'track_titan' }, // 1:52.673
    "super_formula_sf23_toyota": { platinumTimeMs: 111788, bronzeTimeMs: calcBronze(111788), source: 'track_titan' }, // 1:51.788
    "mercedes_amg_w13_e_performance": { platinumTimeMs: 106100, bronzeTimeMs: calcBronze(106100), source: 'track_titan' }, // 1:46.100
  },

  // ═══════════════════════════════════════════════════════════════
  // MOTORSPORT ARENA OSCHERSLEBEN - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "motorsport_arena_oschersleben_grand_prix": {
    "global_mazda_mx5_cup": { platinumTimeMs: 98059, bronzeTimeMs: calcBronze(98059), source: 'track_titan' }, // 1:38.059
  },

  // ═══════════════════════════════════════════════════════════════
  // CIRCUIT DES 24 HEURES DU MANS - 24 Heures Du Mans
  // ═══════════════════════════════════════════════════════════════
  "circuit_des_24_heures_du_mans_24_heures_du_mans": {
    "ferrari_499p": { platinumTimeMs: 197296, bronzeTimeMs: calcBronze(197296), source: 'track_titan' }, // 3:17.296
  },

  // ═══════════════════════════════════════════════════════════════
  // NÜRBURGRING NORDSCHLEIFE - Industriefahrten
  // ═══════════════════════════════════════════════════════════════
  "nurburgring_nordschleife_industriefahrten": {
    "porsche_718_cayman_gt4_clubsport": { platinumTimeMs: 425985, bronzeTimeMs: calcBronze(425985), source: 'track_titan' }, // 7:05.985
    "mclaren_720s_gt3_evo": { platinumTimeMs: 399281, bronzeTimeMs: calcBronze(399281), source: 'track_titan' }, // 6:39.281
    "ford_mustang_gt3": { platinumTimeMs: 394010, bronzeTimeMs: calcBronze(394010), source: 'track_titan' }, // 6:34.010
    "mercedes_amg_gt3_2020": { platinumTimeMs: 399042, bronzeTimeMs: calcBronze(399042), source: 'track_titan' }, // 6:39.042
    "ligier_js_p320": { platinumTimeMs: 374707, bronzeTimeMs: calcBronze(374707), source: 'track_titan' }, // 6:14.707
    "mclaren_570s_gt4": { platinumTimeMs: 418494, bronzeTimeMs: calcBronze(418494), source: 'track_titan' }, // 6:58.494
  },

  // ═══════════════════════════════════════════════════════════════
  // NÜRBURGRING COMBINED - Gesamtstrecke 24h
  // ═══════════════════════════════════════════════════════════════
  "nurburgring_combined_gesamtstrecke_24h": {
    "bmw_m4_gt3": { platinumTimeMs: 488802, bronzeTimeMs: calcBronze(488802), source: 'track_titan' }, // 8:08.802
    "ferrari_296_gt3": { platinumTimeMs: 488941, bronzeTimeMs: calcBronze(488941), source: 'track_titan' }, // 8:08.941
    "porsche_911_gt3_cup_992": { platinumTimeMs: 483716, bronzeTimeMs: calcBronze(483716), source: 'track_titan' }, // 8:03.716
  },

  // ═══════════════════════════════════════════════════════════════
  // NÜRBURGRING COMBINED - Gesamtstrecke VLN
  // ═══════════════════════════════════════════════════════════════
  "nurburgring_combined_gesamtstrecke_vln": {
    "ferrari_296_gt3": { platinumTimeMs: 476140, bronzeTimeMs: calcBronze(476140), source: 'track_titan' }, // 7:56.140
    "porsche_911_gt3_cup_992": { platinumTimeMs: 481661, bronzeTimeMs: calcBronze(481661), source: 'track_titan' }, // 8:01.661
    "mercedes_amg_gt3_2020": { platinumTimeMs: 471929, bronzeTimeMs: calcBronze(471929), source: 'track_titan' }, // 7:51.929
  },

  // ═══════════════════════════════════════════════════════════════
  // LONG BEACH STREET CIRCUIT
  // ═══════════════════════════════════════════════════════════════
  "long_beach_street_circuit": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 79805, bronzeTimeMs: calcBronze(79805), source: 'track_titan' }, // 1:19.805
    "indycar_dallara_ir18": { platinumTimeMs: 67505, bronzeTimeMs: calcBronze(67505), source: 'track_titan' }, // 1:07.505
  },

  // ═══════════════════════════════════════════════════════════════
  // SUZUKA INTERNATIONAL RACING COURSE - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "suzuka_international_racing_course_grand_prix": {
    "porsche_911_gt3_r_992": { platinumTimeMs: 116596, bronzeTimeMs: calcBronze(116596), source: 'track_titan' }, // 1:56.596
  },

  // ═══════════════════════════════════════════════════════════════
  // OULTON PARK CIRCUIT - International
  // ═══════════════════════════════════════════════════════════════
  "oulton_park_circuit_international": {
    "global_mazda_mx5_cup": { platinumTimeMs: 111122, bronzeTimeMs: calcBronze(111122), source: 'track_titan' }, // 1:51.122
  },

  // ═══════════════════════════════════════════════════════════════
  // OULTON PARK CIRCUIT - Intl W/Out Brittens
  // ═══════════════════════════════════════════════════════════════
  "oulton_park_circuit_intl_w_out_brittens": {
    "porsche_911_gt3_cup_992": { platinumTimeMs: 90778, bronzeTimeMs: calcBronze(90778), source: 'track_titan' }, // 1:30.778
  },

  // ═══════════════════════════════════════════════════════════════
  // OULTON PARK CIRCUIT - Fosters
  // ═══════════════════════════════════════════════════════════════
  "oulton_park_circuit_fosters": {
    "ray_ff1600": { platinumTimeMs: 62055, bronzeTimeMs: calcBronze(62055), source: 'track_titan' }, // 1:02.055
  },

  // ═══════════════════════════════════════════════════════════════
  // OXFORD PLAINS SPEEDWAY
  // ═══════════════════════════════════════════════════════════════
  "oxford_plains_speedway": {
    "legends_ford_34_coupe": { platinumTimeMs: 16350, bronzeTimeMs: calcBronze(16350), source: 'track_titan' }, // 0:16.350
  },

  // ═══════════════════════════════════════════════════════════════
  // TALLADEGA SUPERSPEEDWAY
  // ═══════════════════════════════════════════════════════════════
  "talladega_superspeedway": {
    "nascar_next_gen_ford_mustang": { platinumTimeMs: 48010, bronzeTimeMs: calcBronze(48010), source: 'track_titan' }, // 0:48.010
    "nascar_truck_toyota_tundra_trd_pro": { platinumTimeMs: 49728, bronzeTimeMs: calcBronze(49728), source: 'track_titan' }, // 0:49.728
    "nascar_cup_series_chevrolet_camaro_zl1": { platinumTimeMs: 46889, bronzeTimeMs: calcBronze(46889), source: 'track_titan' }, // 0:46.889
  },

  // ═══════════════════════════════════════════════════════════════
  // DAYTONA RALLYCROSS AND DIRT ROAD - Rallycross Long
  // ═══════════════════════════════════════════════════════════════
  "daytona_rallycross_and_dirt_road_rallycross_long": {
    "vw_beetle_lite": { platinumTimeMs: 16873, bronzeTimeMs: calcBronze(16873), source: 'track_titan' }, // 0:16.873
  },

  // ═══════════════════════════════════════════════════════════════
  // DAYTONA RALLYCROSS AND DIRT ROAD - Rallycross Short
  // ═══════════════════════════════════════════════════════════════
  "daytona_rallycross_and_dirt_road_rallycross_short": {
    "vw_beetle_lite": { platinumTimeMs: 13168, bronzeTimeMs: calcBronze(13168), source: 'track_titan' }, // 0:13.168
  },

  // ═══════════════════════════════════════════════════════════════
  // LIME ROCK PARK - West Bend Chicane
  // ═══════════════════════════════════════════════════════════════
  "lime_rock_park_west_bend_chicane": {
    "global_mazda_mx5_cup": { platinumTimeMs: 61072, bronzeTimeMs: calcBronze(61072), source: 'track_titan' }, // 1:01.072
  },

  // ═══════════════════════════════════════════════════════════════
  // USA INTERNATIONAL SPEEDWAY - Asphalt
  // ═══════════════════════════════════════════════════════════════
  "usa_international_speedway_asphalt": {
    "legends_ford_34_coupe": { platinumTimeMs: 23876, bronzeTimeMs: calcBronze(23876), source: 'track_titan' }, // 0:23.876
  },

  // ═══════════════════════════════════════════════════════════════
  // USA INTERNATIONAL SPEEDWAY - Dirt
  // ═══════════════════════════════════════════════════════════════
  "usa_international_speedway_dirt": {
    "dirt_street_stock": { platinumTimeMs: 25103, bronzeTimeMs: calcBronze(25103), source: 'track_titan' }, // 0:25.103
  },

  // ═══════════════════════════════════════════════════════════════
  // SILVERSTONE CIRCUIT - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "silverstone_circuit_grand_prix": {
    "super_formula_sf23_honda": { platinumTimeMs: 97662, bronzeTimeMs: calcBronze(97662), source: 'track_titan' }, // 1:37.662
  },

  // ═══════════════════════════════════════════════════════════════
  // CIRCUIT PARK ZANDVOORT - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "circuit_park_zandvoort_grand_prix": {
    "acura_nsx_gt3_evo_22": { platinumTimeMs: 91847, bronzeTimeMs: calcBronze(91847), source: 'track_titan' }, // 1:31.847
  },

  // ═══════════════════════════════════════════════════════════════
  // AUTODROMO INTERNAZIONALE ENZO E DINO FERRARI (Imola) - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "autodromo_internazionale_enzo_e_dino_ferrari_grand_prix": {
    "ford_mustang_gt3": { platinumTimeMs: 99386, bronzeTimeMs: calcBronze(99386), source: 'track_titan' }, // 1:39.386
    "porsche_718_cayman_gt4_clubsport": { platinumTimeMs: 111707, bronzeTimeMs: calcBronze(111707), source: 'track_titan' }, // 1:51.707
  },

  // ═══════════════════════════════════════════════════════════════
  // CIRCUITO DE NAVARRA - Speed Circuit
  // ═══════════════════════════════════════════════════════════════
  "circuito_de_navarra_speed_circuit": {
    "ray_ff1600": { platinumTimeMs: 108936, bronzeTimeMs: calcBronze(108936), source: 'track_titan' }, // 1:48.936
  },

  // ═══════════════════════════════════════════════════════════════
  // SOUTHERN NATIONAL MOTORSPORTS PARK
  // ═══════════════════════════════════════════════════════════════
  "southern_national_motorsports_park": {
    "street_stock_panther": { platinumTimeMs: 15206, bronzeTimeMs: calcBronze(15206), source: 'track_titan' }, // 0:15.206
  },

  // ═══════════════════════════════════════════════════════════════
  // HOCKENHEIMRING BADEN-WÜRTTEMBERG - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "hockenheimring_baden_wurttemberg_grand_prix": {
    "ferrari_499p": { platinumTimeMs: 83702, bronzeTimeMs: calcBronze(83702), source: 'track_titan' }, // 1:23.702
  },

  // ═══════════════════════════════════════════════════════════════
  // MOBILITY RESORT MOTEGI - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "mobility_resort_motegi_grand_prix": {
    "ferrari_499p": { platinumTimeMs: 95639, bronzeTimeMs: calcBronze(95639), source: 'track_titan' }, // 1:35.639
  },

  // ═══════════════════════════════════════════════════════════════
  // CIRCUIT ZOLDER - Grand Prix
  // ═══════════════════════════════════════════════════════════════
  "circuit_zolder_grand_prix": {
    "ferrari_296_gt3": { platinumTimeMs: 88394, bronzeTimeMs: calcBronze(88394), source: 'track_titan' }, // 1:28.394
  },

  // ═══════════════════════════════════════════════════════════════
  // LANIER NATIONAL SPEEDWAY - Dirt
  // ═══════════════════════════════════════════════════════════════
  "lanier_national_speedway_dirt": {
    "dirt_street_stock": { platinumTimeMs: 15500, bronzeTimeMs: calcBronze(15500), source: 'track_titan' }, // 0:15.500
  },

  // ═══════════════════════════════════════════════════════════════
  // LIMALAND MOTORSPORTS PARK
  // ═══════════════════════════════════════════════════════════════
  "limaland_motorsports_park": {
    "dirt_street_stock": { platinumTimeMs: 12858, bronzeTimeMs: calcBronze(12858), source: 'track_titan' }, // 0:12.858
  },
};

/**
 * Normalize track/car names to match benchmark keys
 */
function normalizeKey(name) {
  if (!name) return '';
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_|_$/g, '');
}

/**
 * Find benchmark for a track/car combination
 * @param {string} trackName - Track name from telemetry
 * @param {string} carName - Car name from telemetry
 * @returns {Object|null} { platinumTimeMs, bronzeTimeMs, source } or null
 */
export function findBenchmark(trackName, carName) {
  const trackKey = normalizeKey(trackName);
  const carKey = normalizeKey(carName);

  // Direct lookup
  const trackBenchmarks = IRACING_BENCHMARKS[trackKey];
  if (trackBenchmarks && trackBenchmarks[carKey]) {
    return trackBenchmarks[carKey];
  }

  // Fuzzy match - try to find partial matches
  for (const [benchTrack, cars] of Object.entries(IRACING_BENCHMARKS)) {
    if (trackKey.includes(benchTrack) || benchTrack.includes(trackKey)) {
      for (const [benchCar, times] of Object.entries(cars)) {
        if (carKey.includes(benchCar) || benchCar.includes(carKey)) {
          return times;
        }
      }
    }
  }

  return null;
}

/**
 * Get all benchmarks for a specific track
 * @param {string} trackName - Track name
 * @returns {Object} Map of car -> benchmark times
 */
export function getTrackBenchmarks(trackName) {
  const trackKey = normalizeKey(trackName);
  
  // Direct match
  if (IRACING_BENCHMARKS[trackKey]) {
    return IRACING_BENCHMARKS[trackKey];
  }

  // Fuzzy match
  for (const [benchTrack, cars] of Object.entries(IRACING_BENCHMARKS)) {
    if (trackKey.includes(benchTrack) || benchTrack.includes(trackKey)) {
      return cars;
    }
  }

  return {};
}
