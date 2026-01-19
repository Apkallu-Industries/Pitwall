// ============================================================================
// LAYER C — SIMPLE SYMPTOMS (User-Facing, 12-15 Items)
// ============================================================================
export const SIMPLE_SYMPTOMS = {
  // Braking
  'skids_braking': 'The car skids when I brake',
  'wiggles_braking': 'The car wiggles when I brake',
  'nose_drops': 'The front drops too much when I brake',
  
  // Turn In
  'wont_turn_in': 'The car won\'t turn in',
  'turns_suddenly': 'The car turns too suddenly',
  'steering_delay': 'The steering feels delayed',
  
  // Mid-Corner
  'pushes_wide': 'The car pushes wide mid-corner',
  'back_steps_out': 'The back steps out mid-corner',
  'floaty_no_grip': 'The car feels floaty with no grip',
  'bouncing': 'The car bounces or feels too stiff',
  
  // Exit
  'slides_accelerating': 'The car slides when I accelerate',
  'wont_accelerate': 'The car won\'t accelerate out of the corner',
  'tyres_spin': 'The tyres spin when I accelerate',
  
  // High Speed / General
  'unstable_high_speed': 'The car feels unstable at high speed',
  'thrown_by_bumps': 'The car gets thrown around by bumps or curbs'
};

// ============================================================================
// LAYER D — WIZARD QUESTIONS (Dynamic Flow)
// ============================================================================
export const WIZARD_QUESTIONS = [
  {
    id: 'where',
    question: 'Where does the problem happen?',
    hint: 'Think about which part of the corner you notice the issue',
    options: [
      { id: 'braking', label: 'Braking', description: 'When slowing down for the corner' },
      { id: 'turn_in', label: 'Turning In', description: 'When starting to turn into the corner' },
      { id: 'mid_corner', label: 'Mid-Corner', description: 'At the apex or middle of the corner' },
      { id: 'exit', label: 'Corner Exit', description: 'When accelerating out of the corner' },
      { id: 'high_speed', label: 'High Speed Straight', description: 'On fast straights or sweepers' },
      { id: 'bumps', label: 'Over Bumps/Curbs', description: 'When hitting bumps or riding curbs' }
    ]
  },
  {
    id: 'what',
    question: 'What does the car do?',
    hint: 'Describe the feeling or behavior',
    options: [
      { id: 'skids', label: 'Skids or locks up', description: 'Tyres slide or lock' },
      { id: 'wiggles', label: 'Wiggles or feels unstable', description: 'Car moves around unpredictably' },
      { id: 'wont_turn', label: 'Won\'t turn or turn in', description: 'Doesn\'t respond to steering' },
      { id: 'turns_suddenly', label: 'Turns too suddenly', description: 'Over-rotates or snaps' },
      { id: 'pushes_wide', label: 'Pushes wide', description: 'Drifts toward outside of corner' },
      { id: 'back_out', label: 'Back steps out', description: 'Rear slides or rotates' },
      { id: 'floaty', label: 'Feels floaty or disconnected', description: 'No feedback or grip' },
      { id: 'bouncing', label: 'Bounces or feels harsh', description: 'Suspension too stiff or soft' },
      { id: 'slides', label: 'Slides when accelerating', description: 'Rear breaks loose on power' },
      { id: 'wont_accelerate', label: 'Won\'t accelerate properly', description: 'Hesitates or bogs down' },
      { id: 'spins_tyres', label: 'Tyres spin', description: 'Wheelspin on acceleration' },
      { id: 'unstable', label: 'Unstable or nervous', description: 'Feels scary or twitchy' },
      { id: 'thrown_around', label: 'Gets thrown around', description: 'Loses composure over bumps' },
      { id: 'nose_drops', label: 'Front nose drops too much', description: 'Excessive dive under braking' },
      { id: 'delay', label: 'Delayed response', description: 'Slow to react to inputs' }
    ]
  },
  {
    id: 'which_end',
    question: 'Which end of the car misbehaves?',
    hint: 'Or select "Both" if you\'re not sure',
    options: [
      { id: 'front', label: 'Front', description: 'Front tyres or nose' },
      { id: 'rear', label: 'Rear', description: 'Back end or rear tyres' },
      { id: 'both', label: 'Both or Not Sure', description: 'Whole car or unclear' }
    ]
  },
  {
    id: 'when',
    question: 'When does it happen?',
    hint: 'This helps narrow down the exact cause',
    options: [
      { id: 'always', label: 'Always', description: 'Consistent problem' },
      { id: 'fast_corners', label: 'Only in Fast Corners', description: 'High-speed turns' },
      { id: 'slow_corners', label: 'Only in Slow Corners', description: 'Low-speed hairpins' },
      { id: 'bumpy', label: 'Only Over Bumps', description: 'Uneven surfaces' },
      { id: 'smooth', label: 'Only on Smooth Track', description: 'Not related to bumps' }
    ]
  }
];

// ============================================================================
// LAYER B — TECHNICAL DICTIONARY (Backend Intelligence, 80+ Items)
// ============================================================================
export const TECHNICAL_ISSUES = {
  // Braking Issues
  'front_brake_bias_high': {
    label: 'Front Brake Bias Too High',
    phase: 'braking',
    symptoms: ['skids_braking'],
    fixes: ['Reduce front brake bias', 'Increase rear brake bias'],
    telemetry: ['brake_pressure_spikes', 'front_wheel_lock']
  },
  'rear_brake_bias_high': {
    label: 'Rear Brake Bias Too High',
    phase: 'braking',
    symptoms: ['wiggles_braking'],
    fixes: ['Reduce rear brake bias', 'Increase front brake bias'],
    telemetry: ['rear_wheel_lock', 'yaw_rate_spikes']
  },
  'abs_threshold_low': {
    label: 'ABS Threshold Too Low / Ineffective',
    phase: 'braking',
    symptoms: ['skids_braking'],
    fixes: ['Adjust ABS setting', 'Check brake balance'],
    telemetry: ['abs_activation_early']
  },
  'front_springs_soft_braking': {
    label: 'Front Springs Too Soft (Excessive Dive)',
    phase: 'braking',
    symptoms: ['nose_drops'],
    fixes: ['Increase front spring rate', 'Stiffen front bump damping'],
    telemetry: ['front_suspension_travel_max']
  },
  'rear_springs_soft_braking': {
    label: 'Rear Springs Too Soft (Braking Instability)',
    phase: 'braking',
    symptoms: ['wiggles_braking'],
    fixes: ['Increase rear spring rate', 'Stiffen rear rebound'],
    telemetry: ['rear_suspension_oscillation']
  },

  // Entry Issues
  'front_toe_out_excessive': {
    label: 'Front Toe Out Too Aggressive',
    phase: 'entry',
    symptoms: ['turns_suddenly'],
    fixes: ['Reduce front toe out', 'Add more front toe in'],
    telemetry: ['steering_sensitivity_high']
  },
  'front_toe_in_excessive': {
    label: 'Front Toe In Causing Understeer Entry',
    phase: 'entry',
    symptoms: ['wont_turn_in'],
    fixes: ['Reduce front toe in', 'Add front toe out'],
    telemetry: ['steering_response_slow']
  },
  'caster_too_low': {
    label: 'Caster Too Low (Poor Turn-In)',
    phase: 'entry',
    symptoms: ['steering_delay', 'wont_turn_in'],
    fixes: ['Increase caster angle'],
    telemetry: ['steering_feel_vague']
  },
  'diff_coast_too_high': {
    label: 'Diff Coast Too High (Entry Understeer)',
    phase: 'entry',
    symptoms: ['wont_turn_in'],
    fixes: ['Reduce diff coast lock', 'Open coast differential'],
    telemetry: ['inside_wheel_drag']
  },
  'front_arb_too_stiff_entry': {
    label: 'Front ARB Too Stiff (Entry Understeer)',
    phase: 'entry',
    symptoms: ['wont_turn_in'],
    fixes: ['Soften front ARB', 'Stiffen rear ARB'],
    telemetry: ['front_roll_stiffness_high']
  },
  'rear_arb_too_soft_entry': {
    label: 'Rear ARB Too Soft (Entry Oversteer)',
    phase: 'entry',
    symptoms: ['turns_suddenly', 'back_steps_out'],
    fixes: ['Stiffen rear ARB'],
    telemetry: ['rear_roll_excessive']
  },

  // Mid-Corner Issues
  'front_arb_too_stiff': {
    label: 'Front ARB Too Stiff',
    phase: 'mid',
    symptoms: ['pushes_wide'],
    fixes: ['Soften front ARB', 'Stiffen rear ARB'],
    telemetry: ['lateral_g_loss', 'understeer_gradient']
  },
  'rear_arb_too_stiff': {
    label: 'Rear ARB Too Stiff',
    phase: 'mid',
    symptoms: ['back_steps_out'],
    fixes: ['Soften rear ARB', 'Stiffen front ARB'],
    telemetry: ['rear_slip_angle_high']
  },
  'front_springs_too_stiff': {
    label: 'Front Springs Too Stiff',
    phase: 'mid',
    symptoms: ['pushes_wide', 'floaty'],
    fixes: ['Soften front springs', 'Increase front grip'],
    telemetry: ['front_contact_patch_reduced']
  },
  'rear_springs_too_soft': {
    label: 'Rear Springs Too Soft',
    phase: 'mid',
    symptoms: ['back_steps_out'],
    fixes: ['Stiffen rear springs'],
    telemetry: ['rear_roll_excessive', 'rear_camber_loss']
  },
  'front_camber_insufficient': {
    label: 'Front Camber Insufficient',
    phase: 'mid',
    symptoms: ['pushes_wide'],
    fixes: ['Add more negative front camber'],
    telemetry: ['tire_temp_outer_high']
  },
  'rear_camber_excessive': {
    label: 'Rear Camber Too Aggressive',
    phase: 'mid',
    symptoms: ['back_steps_out'],
    fixes: ['Reduce negative rear camber'],
    telemetry: ['tire_temp_inner_high']
  },
  'ride_height_too_low': {
    label: 'Ride Height Too Low (Bottoming Out)',
    phase: 'mid',
    symptoms: ['bouncing', 'floaty', 'thrown_around'],
    fixes: ['Raise ride height', 'Stiffen bump stops'],
    telemetry: ['suspension_bottoming']
  },
  'dampers_too_stiff_bump': {
    label: 'Bump Dampers Too Stiff',
    phase: 'mid',
    symptoms: ['bouncing', 'thrown_around'],
    fixes: ['Soften bump damping', 'Reduce compression'],
    telemetry: ['suspension_harsh_response']
  },
  'dampers_too_soft_bump': {
    label: 'Bump Dampers Too Soft (Porpoising)',
    phase: 'mid',
    symptoms: ['bouncing'],
    fixes: ['Stiffen bump damping'],
    telemetry: ['suspension_oscillation']
  },

  // Exit Issues
  'diff_power_too_low': {
    label: 'Diff Power Too Low (Exit Oversteer)',
    phase: 'exit',
    symptoms: ['slides_accelerating'],
    fixes: ['Increase diff power lock', 'Tighten power differential'],
    telemetry: ['inside_wheel_spin', 'torque_split_uneven']
  },
  'diff_power_too_high': {
    label: 'Diff Power Too High (Exit Understeer)',
    phase: 'exit',
    symptoms: ['wont_accelerate'],
    fixes: ['Reduce diff power lock', 'Open power differential'],
    telemetry: ['both_wheels_drag']
  },
  'rear_arb_too_soft_exit': {
    label: 'Rear ARB Too Soft (Exit Oversteer)',
    phase: 'exit',
    symptoms: ['slides_accelerating'],
    fixes: ['Stiffen rear ARB'],
    telemetry: ['rear_roll_on_power']
  },
  'rear_toe_out_excessive': {
    label: 'Rear Toe Out Too Much (Exit Instability)',
    phase: 'exit',
    symptoms: ['slides_accelerating'],
    fixes: ['Reduce rear toe out', 'Add rear toe in'],
    telemetry: ['rear_slip_angle_sudden']
  },
  'rear_toe_in_excessive': {
    label: 'Rear Toe In Too Much (Exit Understeer)',
    phase: 'exit',
    symptoms: ['wont_accelerate'],
    fixes: ['Reduce rear toe in', 'Add slight toe out'],
    telemetry: ['rear_drag_high']
  },
  'rear_springs_too_soft_exit': {
    label: 'Rear Springs Too Soft (Exit Squat)',
    phase: 'exit',
    symptoms: ['slides_accelerating', 'wont_accelerate'],
    fixes: ['Stiffen rear springs', 'Stiffen rear bump'],
    telemetry: ['rear_suspension_compression_max']
  },
  'traction_control_too_aggressive': {
    label: 'Traction Control Too Aggressive',
    phase: 'exit',
    symptoms: ['wont_accelerate'],
    fixes: ['Reduce TC setting', 'Allow more slip'],
    telemetry: ['tc_intervention_frequent']
  },
  'tire_pressure_rear_low': {
    label: 'Rear Tire Pressure Too Low',
    phase: 'exit',
    symptoms: ['tyres_spin', 'slides_accelerating'],
    fixes: ['Increase rear tire pressure'],
    telemetry: ['tire_temp_overall_high']
  },
  'tire_pressure_rear_high': {
    label: 'Rear Tire Pressure Too High',
    phase: 'exit',
    symptoms: ['slides_accelerating'],
    fixes: ['Reduce rear tire pressure'],
    telemetry: ['tire_contact_patch_small']
  },

  // Aero / High Speed
  'front_aero_insufficient': {
    label: 'Front Aero Insufficient (High-Speed Understeer)',
    phase: 'high_speed',
    symptoms: ['pushes_wide', 'unstable_high_speed'],
    fixes: ['Increase front wing', 'Reduce rear wing'],
    telemetry: ['front_downforce_low']
  },
  'rear_aero_insufficient': {
    label: 'Rear Aero Insufficient (High-Speed Oversteer)',
    phase: 'high_speed',
    symptoms: ['unstable_high_speed'],
    fixes: ['Increase rear wing', 'Reduce front wing'],
    telemetry: ['rear_downforce_low']
  },
  'ride_height_too_high': {
    label: 'Ride Height Too High (Aero Loss)',
    phase: 'high_speed',
    symptoms: ['unstable_high_speed', 'floaty'],
    fixes: ['Lower ride height', 'Optimize rake'],
    telemetry: ['downforce_reduced']
  }
};

// ============================================================================
// DECODING LOGIC — Maps wizard answers to technical issues
// ============================================================================
export function decodeSymptom(answers) {
  const { where, what, which_end } = answers;
  
  let matchedIssues = [];
  let confidence = 0;
  let simpleDescription = '';

  // Braking Phase
  if (where === 'braking') {
    if (what === 'skids') {
      if (which_end === 'front') {
        matchedIssues = ['front_brake_bias_high', 'abs_threshold_low'];
        simpleDescription = 'Your front brakes are locking up, likely due to too much front brake bias.';
        confidence = 0.9;
      } else if (which_end === 'rear') {
        matchedIssues = ['rear_brake_bias_high'];
        simpleDescription = 'Your rear brakes are locking up, causing instability.';
        confidence = 0.95;
      }
    } else if (what === 'wiggles') {
      matchedIssues = ['rear_brake_bias_high', 'rear_springs_soft_braking'];
      simpleDescription = 'The car is unstable under braking, likely rear brake bias or soft rear springs.';
      confidence = 0.85;
    } else if (what === 'nose_drops') {
      matchedIssues = ['front_springs_soft_braking'];
      simpleDescription = 'Excessive nose dive means your front springs are too soft.';
      confidence = 0.9;
    }
  }

  // Turn-In Phase
  if (where === 'turn_in') {
    if (what === 'wont_turn') {
      matchedIssues = ['front_toe_in_excessive', 'diff_coast_too_high', 'front_arb_too_stiff_entry', 'caster_too_low'];
      simpleDescription = 'The car won\'t turn in, likely front toe, diff coast, or front ARB issue.';
      confidence = 0.8;
    } else if (what === 'turns_suddenly') {
      matchedIssues = ['front_toe_out_excessive', 'rear_arb_too_soft_entry'];
      simpleDescription = 'The car turns too aggressively, likely too much front toe out.';
      confidence = 0.85;
    } else if (what === 'delay') {
      matchedIssues = ['caster_too_low', 'front_toe_in_excessive'];
      simpleDescription = 'Steering feels delayed, likely low caster or front toe in.';
      confidence = 0.8;
    }
  }

  // Mid-Corner Phase
  if (where === 'mid_corner') {
    if (what === 'pushes_wide') {
      matchedIssues = ['front_arb_too_stiff', 'front_springs_too_stiff', 'front_camber_insufficient'];
      simpleDescription = 'The car pushes wide mid-corner, likely front ARB, springs, or camber.';
      confidence = 0.85;
    } else if (what === 'back_out') {
      matchedIssues = ['rear_arb_too_stiff', 'rear_springs_too_soft', 'rear_camber_excessive'];
      simpleDescription = 'The rear steps out mid-corner, likely rear ARB, springs, or camber.';
      confidence = 0.85;
    } else if (what === 'floaty') {
      matchedIssues = ['front_springs_too_stiff', 'ride_height_too_low'];
      simpleDescription = 'The car feels disconnected, likely springs or ride height issue.';
      confidence = 0.75;
    } else if (what === 'bouncing') {
      matchedIssues = ['dampers_too_stiff_bump', 'dampers_too_soft_bump', 'ride_height_too_low'];
      simpleDescription = 'The car bounces, likely dampers or ride height issue.';
      confidence = 0.8;
    } else if (what === 'thrown_around') {
      matchedIssues = ['dampers_too_stiff_bump', 'ride_height_too_low'];
      simpleDescription = 'The car gets thrown by bumps, likely dampers too stiff or bottoming out.';
      confidence = 0.85;
    }
  }

  // Exit Phase
  if (where === 'exit') {
    if (what === 'slides') {
      if (which_end === 'rear') {
        matchedIssues = ['diff_power_too_low', 'rear_arb_too_soft_exit', 'rear_toe_out_excessive', 'tire_pressure_rear_low'];
        simpleDescription = 'The rear slides on power, likely diff, rear ARB, toe, or tire pressure.';
        confidence = 0.85;
      }
    } else if (what === 'wont_accelerate') {
      matchedIssues = ['diff_power_too_high', 'rear_toe_in_excessive', 'traction_control_too_aggressive'];
      simpleDescription = 'The car won\'t accelerate properly, likely diff too tight or TC too aggressive.';
      confidence = 0.8;
    } else if (what === 'spins_tyres') {
      matchedIssues = ['tire_pressure_rear_low', 'diff_power_too_low'];
      simpleDescription = 'Excessive wheelspin, likely tire pressure or open differential.';
      confidence = 0.85;
    }
  }

  // High Speed
  if (where === 'high_speed' && what === 'unstable') {
    matchedIssues = ['rear_aero_insufficient', 'ride_height_too_high'];
    simpleDescription = 'High-speed instability, likely aero balance or ride height.';
    confidence = 0.8;
  }

  // Bumps
  if (where === 'bumps' && what === 'thrown_around') {
    matchedIssues = ['dampers_too_stiff_bump', 'ride_height_too_low'];
    simpleDescription = 'Car unstable over bumps, likely dampers or ride height.';
    confidence = 0.85;
  }

  // Convert issue IDs to full issue objects
  const technicalIssueObjects = matchedIssues
    .map(id => TECHNICAL_ISSUES[id])
    .filter(Boolean);

  return {
    simpleDescription,
    technicalIssues: matchedIssues,
    technicalIssueObjects,
    confidence,
    answers
  };
}

// ============================================================================
// HANDLING ISSUES — SINGLE LIST + PHASE TAGS
// ============================================================================
export const HANDLING_PHASES = [
  { id: 'braking', label: 'Braking' },
  { id: 'entry', label: 'Corner Entry' },
  { id: 'mid_corner', label: 'Mid Corner' },
  { id: 'exit', label: 'Corner Exit' }
];

export const HANDLING_ISSUES_LIST = [
  { id: 'understeer', label: 'Understeer', tooltip: 'Front pushes wide; car resists turning.' },
  { id: 'oversteer', label: 'Oversteer', tooltip: 'Rear rotates too much; back wants to come around.' },
  { id: 'snap_oversteer', label: 'Snap oversteer', tooltip: 'Abrupt rear breakaway with little warning.' },
  { id: 'power_oversteer', label: 'Power oversteer', tooltip: 'Rear breaks loose as power is applied.' },
  { id: 'lift_off_oversteer', label: 'Lift-off oversteer', tooltip: 'Rear steps out when lifting the throttle.' },
  { id: 'push_mild', label: 'Push (mild understeer)', tooltip: 'Light understeer that grows with speed or load.' },
  { id: 'tight_loose', label: 'Tight/loose balance', tooltip: 'Car alternates between understeer and oversteer.' },
  { id: 'twitchy_steering', label: 'Twitchy steering', tooltip: 'Small inputs cause big reactions.' },
  { id: 'nervous_front', label: 'Nervous front end', tooltip: 'Front feels darty or unsettled.' },
  { id: 'wandering', label: 'Wandering', tooltip: 'Car drifts off line without clear input.' },
  { id: 'tramlining', label: 'Tramlining', tooltip: 'Car follows ruts or grooves on the track.' },
  { id: 'floatiness', label: 'Floatiness', tooltip: 'Car feels light or disconnected from the road.' },
  { id: 'excessive_body_roll', label: 'Excessive body roll', tooltip: 'Chassis leans heavily in corners.' },
  { id: 'sway_weave', label: 'Sway / weave', tooltip: 'Oscillating motion side-to-side.' },
  { id: 'brake_dive', label: 'Brake dive', tooltip: 'Nose drops significantly under braking.' },
  { id: 'rear_lift_braking', label: 'Rear lift under braking', tooltip: 'Rear feels light or lifts when braking.' },
  { id: 'instability_braking', label: 'Instability under braking', tooltip: 'Car wiggles or feels unstable while braking.' },
  { id: 'pulling_braking', label: 'Pulling under braking', tooltip: 'Car veers left/right when braking.' },
  { id: 'torque_steer', label: 'Torque steer', tooltip: 'Car pulls under power due to drivetrain forces.' },
  { id: 'wheel_hop', label: 'Wheel hop', tooltip: 'Tyres hop or chatter under load.' },
  { id: 'poor_traction', label: 'Poor traction', tooltip: 'Struggles to put power down.' },
  { id: 'tire_overheating', label: 'Tire overheating', tooltip: 'Tyre temps rise quickly and grip falls off.' },
  { id: 'uneven_tire_wear', label: 'Uneven tire wear handling issues', tooltip: 'One part of the tyre wears faster, affecting balance.' },
  { id: 'pulling_alignment', label: 'Pulling to one side (alignment)', tooltip: 'Car tracks to one side even on throttle.' },
  { id: 'off_center_steering', label: 'Off-center steering', tooltip: 'Wheel not centered when driving straight.' },
  { id: 'bump_steer', label: 'Bump steer', tooltip: 'Steering angle changes as suspension moves.' },
  { id: 'bottoming_out', label: 'Bottoming out', tooltip: 'Chassis contacts track or bump stops.' },
  { id: 'chassis_flex', label: 'Chassis flex', tooltip: 'Shell/tub flex affects consistency and feel.' },
  { id: 'loose_rear', label: 'Loose rear end', tooltip: 'Rear lacks lateral stability.' },
  { id: 'steering_slop', label: 'Steering slop', tooltip: 'Play in steering before wheels react.' },
  { id: 'heavy_steering', label: 'Heavy steering', tooltip: 'High effort required to steer.' },
  { id: 'light_steering', label: 'Light / over-assisted steering', tooltip: 'Very light steering with little weight.' }
];

export const HANDLING_LABELS = HANDLING_ISSUES_LIST.reduce((acc, issue) => {
  acc[issue.id] = issue.label;
  return acc;
}, {});