// Goal presets on the campaign form (spec §1.4, R9 D6). A chip only fills
// the goal line, which stays editable; briefs get the goal text as before.
// Steering angles by preset was cut from v1.

export const GOAL_PRESETS = ["launch", "sale", "seasonal", "evergreen"] as const;
export type GoalPreset = (typeof GOAL_PRESETS)[number];

export const GOAL_PRESET_INFO: Record<GoalPreset, { label: string; goal: string }> = {
  launch: { label: "Launch", goal: "Launch: introduce these products to people who haven't seen them yet" },
  sale: { label: "Sale", goal: "Sale: get people to buy while the offer runs" },
  seasonal: { label: "Seasonal", goal: "Seasonal: show why these products fit this time of year" },
  evergreen: { label: "Evergreen", goal: "Evergreen: always-on ads on why people love these products" },
};

/** The goal line is still a preset's text, unedited: a new chip may replace it. */
export function isPresetGoal(goal: string): boolean {
  const g = goal.trim();
  return g === "" || GOAL_PRESETS.some((p) => GOAL_PRESET_INFO[p].goal === g);
}
